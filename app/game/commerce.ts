import { cargoLimit } from "./freight";
import { getNeighbors } from "../engine/hex";
import {
  order,
  type Order,
  type Contract,
  type Shipment,
  type Lane,
  type TradeRules,
} from "../engine/commerce";
import { commodity, commodities } from "../engine/commodities";
import type { World } from "../engine/model";
import type { Game, Nation } from "./engine";
import type { Book } from "./rules";
import { agreements, interaction, record, relation } from "./diplomacy";
import { capacityFor, change } from "./ledger";
import { quote, demand, held, reservations } from "./market";
import { discovered } from "./progression";
import { authorized, corridor, refreshLanes, makeLane } from "./freight";
export function setupCommerce(w: World, g: Game, settings?: TradeRules) {
  if (settings) g.commerce.rules = settings;
  for (const row of w.cargoSetup ?? []) {
    const n = g.nations[row.slot];
    if (
      !n ||
      row.stock > capacityFor(g, row.key) ||
      row.reserve > capacityFor(g, row.key)
    )
      throw Error("Check starting inventory slot and storage for " + row.key);
    n.stock[row.key] = row.stock;
    (g.commerce.reserves[row.slot] ??= {})[row.key] = row.reserve;
  }
  return g;
}
export function stats(g: Game, i: number) {
  return (g.commerce.stats[i] ??= {
    sold: 0,
    bought: 0,
    volume: 0,
    deliveries: 0,
    freight: 0,
    tax: 0,
    streak: 0,
  });
}
function note(g: Game, d: Contract, msg: string) {
  d.history.push(g.turn + " / " + msg);
  if (!d.terms.from || !d.terms.to)
    g.log.push("Trade #" + d.id + " / " + d.terms.key + " / " + msg);
}
export function routeFor(w: World, g: Game, b: Book, a: number, c: number) {
  if (!authorized(g, a, c) || a === c) return;
  const existing = g.commerce.routes.find((l) => l.id === corridor(a, c));
  if (
    existing &&
    g.nations[existing.a].cities.some((x) => x.at === existing.start) &&
    g.nations[existing.b].cities.some((x) => x.at === existing.end)
  )
    return makeLane(
      w,
      g,
      b,
      existing.a,
      existing.b,
      existing.start,
      existing.end,
      existing,
    );
  return makeLane(
    w,
    g,
    b,
    a,
    c,
    g.nations[a].cities[0].at,
    g.nations[c].cities[0].at,
  );
}
export function termsCost(g: Game, x: Order, l: Lane) {
  const n = g.nations[x.from],
    o = g.nations[x.to],
    free = agreements(g, n.factionId, o.factionId).some(
      (t) => t.kind === "trade",
    );
  return {
    fee: l.cost,
    tariff:
      !g.commerce.rules.tariffs || free
        ? 0
        : Math.floor(
            (x.gold *
              (x.to === 0
                ? g.commerce.tariff
                : o.profile.primary === "commerce"
                  ? 2
                  : 5)) /
              100,
          ),
  };
}
export function value(g: Game, b: Book, n: Nation, k: string) {
  const d = commodity(k)!;
  return Math.max(
    1,
    Math.round(
      (g.commerce.prices[k] ?? d.value * d.scarcity) *
        demand(n, b, k) *
        (n.ledger.short[k] ? 1.35 : 1),
    ),
  );
}
export function check(g: Game, b: Book, x: Order, l?: Lane, skip = -1) {
  if (
    g.winner ||
    !order.safeParse(x).success ||
    !authorized(g, x.from, x.to) ||
    !l ||
    l.id !== corridor(x.from, x.to)
  )
    return "No open route";
  if (!g.commerce.rules.contracts && x.count > 1) return "Contracts disabled";
  if (l.blocked) return l.blocked;
  if (x.qty + x.units + l.used > l.capacity) return "Freight capacity exceeded";
  const n = g.nations[x.from],
    o = g.nations[x.to];
  for (const k of [x.key, x.swap].filter(Boolean))
    if (!discovered(b, n, k) || !discovered(b, o, k))
      return "Discovery required by both parties";
  if ((n.stock[x.key] ?? 0) < x.qty + held(g, b, n, x.key, skip))
    return "Insufficient export stock";
  if (x.swap && (o.stock[x.swap] ?? 0) < x.units + held(g, b, o, x.swap, skip))
    return "Insufficient barter stock";
  if (
    (o.stock[x.key] ?? 0) + x.qty > capacityFor(g, x.key) ||
    (x.swap && (n.stock[x.swap] ?? 0) + x.units > capacityFor(g, x.swap))
  )
    return "Storage full";
  const { fee } = termsCost(g, x, l);
  if (o.gold < x.gold + fee) return "Insufficient funds";
  return "";
}
export function proposeTrade(
  w: World,
  g: Game,
  b: Book,
  author: number,
  x: Order,
) {
  if (
    !order.safeParse(x).success ||
    ![x.from, x.to].includes(author) ||
    g.commerce.deals.some(
      (d) =>
        d.state === "Offered" &&
        d.deadline > g.turn &&
        corridor(d.terms.from, d.terms.to) === corridor(x.from, x.to),
    )
  )
    return;
  const l = routeFor(w, g, b, x.from, x.to);
  if (check(g, b, x, l)) return;
  const d: Contract = {
    id: ++g.commerce.serial,
    author,
    terms: { ...x },
    created: g.turn,
    deadline: g.turn + 6,
    next: g.turn,
    delivered: 0,
    failures: 0,
    counters: 0,
    state: "Offered",
    history: [],
    reason: "",
  };
  g.commerce.deals.push(d);
  note(g, d, "Proposed by " + g.nations[author].name);
  return d;
}
export function respondTrade(
  w: World,
  g: Game,
  b: Book,
  id: number,
  i: number,
  action: "Accept" | "Reject" | "Counter" | "Cancel",
  gold = 0,
) {
  const d = g.commerce.deals.find((x) => x.id === id);
  if (!d || g.winner || ![d.terms.from, d.terms.to].includes(i)) return false;
  const x = d.terms;
  if (action === "Cancel") {
    if (
      !["Offered", "Active", "Delayed"].includes(d.state) ||
      g.commerce.cargo.some((s) => s.contract === id && s.state === "Moving")
    )
      return false;
    if (d.state !== "Offered")
      record(
        g,
        g.nations[i].factionId,
        g.nations[x.from === i ? x.to : x.from].factionId,
        "adjustment",
        {
          source: "cancel-" + id,
          context: { action: "Trade cancelled" },
          delta: { trust: -4 },
        },
      );
    d.state = "Cancelled";
    note(g, d, "Cancelled");
    return true;
  }
  if (d.state !== "Offered" || d.author === i || d.deadline <= g.turn)
    return false;
  if (action === "Reject") {
    d.state = "Rejected";
    note(g, d, "Declined");
    return true;
  }
  const l = routeFor(w, g, b, x.from, x.to);
  if (action === "Counter") {
    if (d.counters >= 2 || check(g, b, { ...x, gold }, l)) return false;
    x.gold = gold;
    d.author = i;
    d.counters++;
    d.deadline = g.turn + 5;
    note(g, d, "Counter / " + gold + " gold");
    return true;
  }
  if (action !== "Accept" || !l || check(g, b, x, l)) return false;
  d.state = "Active";
  d.next = g.turn;
  note(g, d, "Accepted");
  const existing = g.commerce.routes.find((t) => t.id === l.id);
  if (existing) Object.assign(existing, l);
  else g.commerce.routes.push(l);
  // AI carriers can collect accepted purchases on their next visit.
  if (
    !x.swap &&
    !carrier(g, d.id) &&
    g.diplomacy.factions[g.nations[x.to].factionId].controller === "ai"
  ) {
    const r = g.commerce.journeys.find(
      (t) =>
        t.owner === x.to &&
        t.partner === x.from &&
        !t.contract &&
        !t.recall &&
        ["Assigned", "Outbound"].includes(t.status) &&
        g.nations[x.to].units.some(
          (u) => u.caravan === t.id && x.qty <= cargoLimit(u),
        ),
    );
    if (r) r.contract = d.id;
  }
  if (!carrier(g, d.id)) dispatch(g, d, l);
  return true;
}
// A one-unit posted quote follows the same dispatch and settlement path.
export function takeQuote(g: Game, b: Book, l: Lane, x: Order) {
  const offer = quote(g, b, x.from || x.to, x.key, !!x.from);
  if (!offer?.ready || offer.gold !== x.gold || (x.from && x.to)) return false;
  if (
    g.winner ||
    !order.safeParse(x).success ||
    !authorized(g, x.from, x.to) ||
    !g.commerce.routes.includes(l) ||
    l.id !== corridor(x.from, x.to) ||
    l.blocked ||
    l.delay ||
    l.used >= l.capacity ||
    x.qty !== 1 ||
    x.count !== 1 ||
    x.swap ||
    g.nations[x.to].gold < x.gold + l.cost ||
    !(g.nations[x.from].stock[x.key] >= 1) ||
    (g.nations[x.to].stock[x.key] ?? 0) + 1 > capacityFor(g, x.key)
  )
    return false;
  const d: Contract = {
    id: ++g.commerce.serial,
    author: 0,
    terms: { ...x },
    created: g.turn,
    deadline: g.turn,
    next: g.turn,
    delivered: 0,
    failures: 0,
    counters: 0,
    state: "Active",
    history: [g.turn + " / Posted price"],
    reason: "",
  };
  g.commerce.deals.push(d);
  dispatch(g, d, l);
  return true;
}
export const carrier = (g: Game, id: number) =>
  g.commerce.journeys.find(
    (r) =>
      r.contract === id &&
      !["Cancelled", "Completed", "Intercepted"].includes(r.status),
  );
export function dispatch(g: Game, d: Contract, l: Lane, physical = false) {
  const x = d.terms,
    n = g.nations[x.from],
    o = g.nations[x.to],
    { fee, tariff } = termsCost(g, x, l);
  change(n, x.key, "exports", x.qty);
  if (x.swap) change(o, x.swap, "exports", x.units);
  o.gold -= x.gold + fee;
  l.used += x.qty + x.units;
  const s: Shipment = {
    id: ++g.commerce.serial,
    contract: d.id,
    sent: g.turn,
    eta: g.turn + l.delay,
    fee,
    tariff,
    route: l.id,
    state: "Moving",
    closed: 0,
  };
  g.commerce.cargo.push(s);
  d.next = g.turn + x.interval;
  d.failures = 0;
  d.reason = "";
  d.state = "Active";
  if (!physical && !l.delay) settle(g, d, s, true);
  return s;
}
export function settle(g: Game, d: Contract, s: Shipment, deliver: boolean) {
  if (s.state !== "Moving") return;
  const x = d.terms,
    n = g.nations[x.from],
    o = g.nations[x.to];
  s.closed = g.turn;
  if (!deliver) {
    s.state = "Returned";
    for (const [party, k, q] of [
      [n, x.key, x.qty],
      [o, x.swap, x.units],
    ] as const) {
      if (!k) continue;
      const returned = party.cities.length
        ? Math.min(q, Math.max(0, capacityFor(g, k) - (party.stock[k] ?? 0)))
        : 0;
      if (returned) change(party, k, "imports", returned);
      if (returned < q) s.state = "Lost";
    }
    o.gold += x.gold + s.fee;
    d.state = "Cancelled";
    note(g, d, s.state + " / payment refunded");
    return;
  }
  s.state = "Delivered";
  change(o, x.key, "imports", x.qty);
  if (x.swap) change(n, x.swap, "imports", x.units);
  n.gold += x.gold - s.tariff;
  o.gold += s.tariff;
  const a = stats(g, x.from),
    c = stats(g, x.to);
  a.sold += x.gold - s.tariff;
  c.bought += x.gold;
  c.tax += s.tariff;
  c.freight += s.fee;
  for (const line of [a, c]) {
    line.deliveries++;
    line.volume += x.qty + x.units;
  }
  interaction(g, n, o, "trade", undefined, {
    resource: x.key,
    gold: x.gold,
    quantity: x.qty,
    shipment: s.id,
  });
  d.delivered++;
  d.reason = "";
  d.state = d.delivered >= x.count ? "Completed" : "Active";
  d.history.push(g.turn + " / Shipment #" + s.id + " received");
  if (d.state === "Completed") note(g, d, "Completed");
}
function failed(g: Game, d: Contract, reason: string) {
  d.reason = reason;
  d.failures++;
  d.state = "Delayed";
  d.next = g.turn + 1;
  if (d.failures === 1) note(g, d, reason);
  if (d.failures < 3) return;
  const x = d.terms;
  d.state = "Defaulted";
  if (reason.startsWith("Insufficient")) {
    const supplier = reason === "Insufficient export stock";
    record(
      g,
      g.nations[supplier ? x.from : x.to].factionId,
      g.nations[supplier ? x.to : x.from].factionId,
      "adjustment",
      {
        source: "default-" + d.id,
        context: { action: "Contract default" },
        delta: { trust: -12, grievances: 8 },
      },
    );
  }
  note(g, d, "Defaulted / " + reason);
}
export function dispatchTurn(w: World, g: Game, b: Book) {
  const state = g.commerce;
  if (state.processed >= g.turn || g.winner) return;
  state.processed = g.turn;
  refreshLanes(w, g, b);
  for (const d of state.deals) {
    if (!["Offered", "Active", "Delayed"].includes(d.state)) continue;
    const x = d.terms,
      l = state.routes.find((r) => r.id === corridor(x.from, x.to)),
      s = state.cargo.find((t) => t.contract === d.id && t.state === "Moving");
    if (!l || !authorized(g, x.from, x.to)) {
      if (s) {
        settle(g, d, s, false);
        const r = carrier(g, d.id);
        if (r) r.shipment = 0;
      } else {
        d.state = "Cancelled";
        note(g, d, "Route closed");
      }
      continue;
    }
    if (d.state === "Offered") {
      if (d.deadline <= g.turn) d.state = "Expired";
      continue;
    }
    if (carrier(g, d.id)) continue;
    if (s) {
      if (s.eta > g.turn) continue;
      if (
        l.blocked ||
        (g.nations[x.to].stock[x.key] ?? 0) + x.qty > capacityFor(g, x.key) ||
        (x.swap &&
          (g.nations[x.from].stock[x.swap] ?? 0) + x.units >
            capacityFor(g, x.swap))
      ) {
        if (++d.failures >= 3) settle(g, d, s, false);
        else {
          d.state = "Delayed";
          d.reason = l.blocked || "Storage full";
          s.eta++;
        }
      } else settle(g, d, s, true);
      continue;
    }
    if (d.next > g.turn) continue;
    const why = check(g, b, x, l, d.id);
    if (why) failed(g, d, why);
    else dispatch(g, d, l);
  }
  updateMarket(g, b);
  traders(w, g, b);
  for (const [i, n] of g.nations.entries()) {
    const line = stats(g, i);
    line.streak =
      !n.minor &&
      line.deliveries >= 8 &&
      line.sold > line.freight &&
      state.routes.filter(
        (l) => !l.blocked && l.a !== l.b && (l.a === i || l.b === i),
      ).length >=
        Math.min(
          2,
          g.nations.filter((o) => o !== n && o.cities.length).length,
        ) &&
      !n.war.length
        ? line.streak + 1
        : 0;
  }
}
function updateMarket(g: Game, b: Book) {
  const m = g.commerce;
  if (m.rules.reserves)
    for (const [slot, n] of g.nations.entries())
      if (
        g.diplomacy.factions[n.factionId].controller === "ai" &&
        n.cities.length
      ) {
        const reserve = (m.reserves[slot] ??= {});
        for (const k of Object.keys(n.stock)) {
          const type = commodity(k)?.category;
          if (type === "Strategic" || type === "Energy")
            reserve[k] = Math.min(
              capacityFor(g, k),
              1 +
                Number(!!n.war.length) +
                Number(n.profile.primary === "military") +
                Math.ceil(n.ledger.last[k]?.consumption ?? 0),
            );
        }
      }
  const pressure = new Map<string, number>();
  for (const n of g.nations) {
    if (!n.cities.length) continue;
    const planned = reservations(n, b);
    for (const k of new Set([
      ...Object.keys(planned),
      ...Object.keys(n.ledger.short),
      ...Object.keys(n.stock),
    ])) {
      if (!commodity(k) || !discovered(b, n, k)) continue;
      const gap =
        (planned[k] ?? 0) +
        (n.ledger.short[k] ? 3 : 0) +
        (n.ledger.pending[k]?.consumption ?? 0) +
        demand(n, b, k) -
        (n.stock[k] ?? 0);
      pressure.set(k, (pressure.get(k) ?? 0) + Math.max(-5, Math.min(5, gap)));
    }
  }
  for (const [k, d] of commodities) {
    const base = d.value * d.scarcity,
      old = m.prices[k] ?? base;
    const factor = { Low: 0.08, Balanced: 0.2, High: 0.4 }[m.rules.volatility];
    const target =
      base * Math.max(0.55, Math.min(2.5, 1 + (pressure.get(k) ?? 0) * 0.065));
    m.prices[k] = Math.max(
      1,
      Math.round((old + (target - old) * factor) * 100) / 100,
    );
  }
}
export function reviseTrade(
  w: World,
  g: Game,
  b: Book,
  id: number,
  who: number,
  gold: number,
  interval: number,
) {
  const d = g.commerce.deals.find((t) => t.id === id);
  if (
    !d ||
    !["Active", "Delayed"].includes(d.state) ||
    ![d.terms.from, d.terms.to].includes(who) ||
    g.commerce.cargo.some((s) => s.contract === id && s.state === "Moving")
  )
    return false;
  const x = { ...d.terms, gold, interval },
    i = who === x.from ? x.to : x.from,
    l = routeFor(w, g, b, x.from, x.to);
  if (
    !l ||
    check(g, b, x, l, id) ||
    g.diplomacy.factions[g.nations[i].factionId].controller !== "ai"
  )
    return false;
  const target = valuation(g, b, x, i, who, l);
  if (i === x.from ? gold < target : gold > target) {
    note(g, d, "Revision declined");
    return false;
  }
  note(
    g,
    d,
    "Revised from " +
      d.terms.gold +
      " to " +
      gold +
      " gold / every " +
      interval +
      " turns",
  );
  d.terms = x;
  return true;
}
function valuation(
  g: Game,
  b: Book,
  x: Order,
  i: number,
  author: number,
  l: Lane,
) {
  const n = g.nations[i],
    seller = i === x.from;
  const worth =
    value(g, b, n, x.key) * x.qty -
    (x.swap ? value(g, b, n, x.swap) * x.units : 0);
  const v = relation(g, n.factionId, g.nations[author].factionId)!.views[
    n.factionId
  ];
  const margin =
    (v.trust - 40) / 400 + (n.ledger.short[x.key] && !seller ? 0.22 : 0);
  return Math.round(
    worth +
      Math.abs(worth) * (seller ? -0.12 - margin : 0.12 + margin) +
      (seller ? termsCost(g, x, l).tariff : -l.cost),
  );
}
export function assessOffer(w: World, g: Game, b: Book, d: Contract) {
  const x = d.terms,
    i = d.author === x.from ? x.to : x.from,
    n = g.nations[i],
    seller = i === x.from;
  if (g.diplomacy.factions[n.factionId].controller !== "ai") return;
  const l = routeFor(w, g, b, x.from, x.to);
  if (!l || check(g, b, x, l)) return respondTrade(w, g, b, d.id, i, "Reject");
  const worth =
    value(g, b, n, x.key) * x.qty -
    (x.swap ? value(g, b, n, x.swap) * x.units : 0);
  const target = valuation(g, b, x, i, d.author, l);
  if (seller ? x.gold >= target : x.gold <= target)
    return respondTrade(w, g, b, d.id, i, "Accept");
  if (
    target >= 0 &&
    d.counters < 2 &&
    Math.abs(x.gold - target) < Math.max(20, worth * 0.6) &&
    respondTrade(w, g, b, d.id, i, "Counter", target)
  )
    return true;
  return respondTrade(w, g, b, d.id, i, "Reject");
}
function traders(w: World, g: Game, b: Book) {
  const m = g.commerce;
  for (const d of m.deals.slice())
    if (d.state === "Offered") assessOffer(w, g, b, d);
  const pace = { Low: 12, Balanced: 6, Active: 4, "Very active": 2 }[
    m.rules.activity
  ];
  for (const l of m.routes) {
    if (l.blocked || l.a === l.b || (m.cooldowns[l.id] ?? 0) > g.turn) continue;
    m.cooldowns[l.id] = g.turn + pace;
    for (const [i, j] of [
      [l.a, l.b],
      [l.b, l.a],
    ]) {
      const n = g.nations[i],
        o = g.nations[j],
        human = g.diplomacy.factions[n.factionId].controller === "human";
      if (human && !m.auto) continue;
      const need = reservations(n, b),
        source = reservations(o, b);
      const goods = Object.keys(o.stock).filter(
        (k) =>
          commodity(k)?.name === k &&
          discovered(b, n, k) &&
          discovered(b, o, k) &&
          o.stock[k] > held(g, b, o, k) &&
          o.stock[k] > (source[k] ?? 0) + 1,
      );
      const score = (k: string) =>
        (need[k] ?? 0) +
        (m.rules.reserves ? (m.reserves[i]?.[k] ?? 0) : 0) +
        (n.ledger.short[k] ? 6 : 0) +
        Number(commodity(k)?.category === "Luxury" && !n.stock[k]) * 2 +
        Number(
          commodity(k)?.category === "Strategic" &&
            n.profile.primary === "industry",
        ) *
          2 +
        (n.ledger.last[k]?.consumption ?? 0) +
        (n.profile.primary === "commerce" || n.minor?.type === "Merchant"
          ? 3
          : 1) -
        (n.stock[k] ?? 0);
      const k = goods
        .filter((k) => score(k) > 0)
        .sort((a, c) => score(c) - score(a))[0];
      if (!k) continue;
      const gold = value(g, b, n, k);
      if (
        (human && (!n.ledger.short[k] || gold + l.cost > m.budget)) ||
        n.gold < gold + l.cost + 10
      )
        continue;
      const count =
        !human &&
        m.rules.contracts &&
        o.stock[k] >= 5 &&
        (n.ledger.short[k] || score(k) >= 3)
          ? 3
          : 1;
      const d = proposeTrade(w, g, b, i, {
        from: j,
        to: i,
        key: k,
        qty: 1,
        swap: "",
        units: 0,
        gold,
        interval: 4,
        count,
      });
      if (d) {
        assessOffer(w, g, b, d);
        break;
      }
    }
  }
}
export function validateCommerce(w: World, g: Game) {
  const m = g.commerce,
    ids = new Set<number>(),
    moving = new Set<number>();
  function unique(id: number) {
    if (!id || id > m.serial || ids.has(id))
      throw Error("Invalid trade transaction");
    ids.add(id);
  }
  if (m.processed > g.turn) throw Error("Invalid commerce turn");
  const bound = new Set<number>();
  for (const r of m.journeys) {
    unique(r.id);
    const n = g.nations[r.owner],
      o = g.nations[r.partner],
      d = m.deals.find((x) => x.id === r.contract);
    if (
      !n ||
      !o ||
      !w.tiles[r.origin] ||
      !w.tiles[r.end] ||
      (r.origin === r.end && !r.recall) ||
      r.path.some((j) => !w.tiles[j]) ||
      r.processed > g.turn ||
      r.last > g.turn
    )
      throw Error("Invalid caravan path");
    if (["Completed", "Cancelled", "Intercepted"].includes(r.status)) continue;
    const crew = n.units.filter((u) => u.caravan === r.id);
    if (
      crew.length !== 1 ||
      !["U5", "U6"].includes(crew[0].id) ||
      (r.contract &&
        (!d ||
          !!d.terms.swap ||
          d.terms.qty > cargoLimit(crew[0]) ||
          bound.has(r.contract) ||
          corridor(d.terms.from, d.terms.to) !==
            corridor(r.owner, r.partner))) ||
      (r.contract &&
        m.cargo.some(
          (s) =>
            s.state === "Moving" &&
            s.contract === r.contract &&
            s.id !== r.shipment,
        )) ||
      (r.shipment &&
        !m.cargo.some(
          (s) =>
            s.id === r.shipment &&
            s.contract === r.contract &&
            s.state === "Moving",
        ))
    )
      throw Error("Invalid carrier");
    bound.add(r.contract);
  }
  for (const [i, n] of g.nations.entries())
    for (const u of n.units)
      if (
        u.caravan &&
        !m.journeys.some(
          (r) =>
            r.owner === i &&
            u.caravan === r.id &&
            !["Completed", "Cancelled", "Intercepted"].includes(r.status),
        )
      )
        throw Error("Orphan carrier");
  for (const d of m.deals) {
    unique(d.id);
    if (
      !g.nations[d.terms.from] ||
      !g.nations[d.terms.to] ||
      ![d.terms.from, d.terms.to].includes(d.author) ||
      d.delivered > d.terms.count ||
      (d.state === "Completed") !== (d.delivered === d.terms.count) ||
      d.created > g.turn
    )
      throw Error("Invalid trading party");
  }
  for (const s of m.cargo) {
    unique(s.id);
    const d = m.deals.find((d) => d.id === s.contract);
    if (
      !d ||
      s.route !== corridor(d.terms.from, d.terms.to) ||
      s.tariff > d.terms.gold ||
      s.eta < s.sent ||
      s.sent > g.turn ||
      s.closed > g.turn
    )
      throw Error("Invalid shipment");
    if (s.state === "Moving") {
      if (
        moving.has(d.id) ||
        !["Active", "Delayed"].includes(d.state) ||
        s.closed
      )
        throw Error("Duplicate shipment");
      moving.add(d.id);
    }
  }
  for (const d of m.deals)
    if (
      d.delivered !==
      m.cargo.filter((s) => s.contract === d.id && s.state === "Delivered")
        .length
    )
      throw Error("Invalid shipment count");
  if (new Set(m.routes.map((l) => l.id)).size !== m.routes.length)
    throw Error("Duplicate freight lane");
  for (const l of m.routes)
    if (
      !g.nations[l.a] ||
      !g.nations[l.b] ||
      l.id !== corridor(l.a, l.b) ||
      !g.nations[l.a].cities.some((c) => c.at === l.start) ||
      !g.nations[l.b].cities.some((c) => c.at === l.end) ||
      l.start === l.end ||
      l.updated > g.turn ||
      (!l.path.length && !l.blocked) ||
      (l.path.length > 0 &&
        (l.path[0] !== l.start || l.path.at(-1) !== l.end)) ||
      l.path.some(
        (j, i) =>
          !w.tiles[j] ||
          (i > 0 && !getNeighbors(w, w.tiles[l.path[i - 1]]).includes(j)),
      )
    )
      throw Error("Invalid freight lane");
}
