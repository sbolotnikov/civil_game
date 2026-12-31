import { visit } from "./exploration";
import type { Journey, Contract } from "../engine/commerce";
import type { World } from "../engine/model";
import type { Book } from "./rules";
import {
  domain,
  issue,
  reveal,
  type Game,
  type Unit,
  type City,
} from "./engine";
import { network, transport, postKey } from "./transport";
import { authorized, slotsFor, corridor } from "./freight";
import { online } from "./condition";
import { carrier, dispatch, settle, check, routeFor } from "./commerce";
import { capacityFor } from "./ledger";
import { commodity } from "../engine/commodities";
import { interaction } from "./diplomacy";
import cfg from "../../public/rules/caravans.json";
export const merchant = (u: Unit) => u.id === "U5" || u.id === "U6";
export const activeTrip = (r: Journey) =>
  !["Completed", "Cancelled", "Intercepted"].includes(r.status);
export const fleet = (g: Game, i: number) =>
  g.commerce.journeys.filter((r) => r.owner === i && activeTrip(r));
export { cargoLimit } from "./freight";
import { cargoLimit } from "./freight";
export const danger = (v: number) =>
  v >= cfg.highRisk
    ? "High risk"
    : v >= cfg.moderateRisk
      ? "Moderate risk"
      : v
        ? "Low risk"
        : "Secure";
export function compatible(
  g: Game,
  i: number,
  k: number,
  u: Unit,
  d: Contract,
) {
  const x = d.terms;
  return (
    ["Active", "Offered", "Delayed"].includes(d.state) &&
    corridor(i, k) === corridor(x.from, x.to) &&
    !x.swap &&
    x.qty <= cargoLimit(u) &&
    !carrier(g, d.id) &&
    !g.commerce.cargo.some((s) => s.contract === d.id && s.state === "Moving")
  );
}
export function reasonFor(
  g: Game,
  b: Book,
  i: number,
  u: Unit,
  k: number,
  to: City,
) {
  const n = g.nations[i];
  return !merchant(u) ||
    !n.units.includes(u) ||
    u.caravan ||
    g.winner ||
    u.hp <= 0
    ? "Trader unavailable"
    : !n.cities.some((c) => c.at === u.at)
      ? "Move this Trader to a friendly city."
      : u.mp <= 0
        ? "No movement remaining"
        : fleet(g, i).length >= slotsFor(n, g, b)
          ? "No free trade slots"
          : u.at === to.at || !g.nations[k]?.cities.includes(to)
            ? "Select a different city"
            : n.war.includes(k)
              ? "At war"
              : !authorized(g, i, k)
                ? "Commercial access required in World"
                : !(k !== i && !n.seen.includes(to.at))
                  ? ""
                  : "Destination unexplored";
}
function returns(
  g: Game,
  b: Book,
  i: number,
  k: number,
  a: City,
  c: City,
  p: ReturnType<typeof transport>,
) {
  const n = g.nations[i],
    school = g.nations[k].minor?.school,
    has = (x: City, id: string) => x.built.includes(id) && online(g, b, x, id);
  const domestic = i === k,
    young = c.pop <= 3 || c.occupation > 0;
  const factor = Math.min(
    cfg.maxDevelopment,
    p.eff *
      (1 +
        Math.min(cfg.populationCap, (a.pop + c.pop) * cfg.populationRate) +
        Math.min(cfg.distanceCap, p.cost * cfg.distanceRate) +
        Number(n.profile.primary === "commerce") * cfg.commercialBonus +
        Number(has(a, "B50")) * cfg.tradeCenterBonus),
  );
  return {
    gold: Math.min(
      cfg.maxGold,
      Math.round(
        (domestic
          ? cfg.domesticGold
          : cfg.foreignGold +
            Number(
              school === "Commercial" || (school === "Maritime" && p.sea > 0),
            )) * factor,
      ) + Number(has(a, "B43") || has(c, "D3")),
    ),
    partnerGold: domestic ? 0 : cfg.partnerGold,
    food: domestic
      ? 1 + Number(has(a, "D1") || young)
      : Number(school === "Agricultural"),
    production: domestic
      ? 1 + Number(has(a, "D7") || young)
      : Number(school === "Industrial"),
  };
}
export function offer(
  w: World,
  g: Game,
  b: Book,
  i: number,
  u: Unit,
  k: number,
  to: City,
  safe = false,
  net = network(w, g, b, i),
) {
  const from = g.nations[i].cities.find((c) => c.at === u.at)!;
  const p = transport(w, g, b, i, u, from, to, u.at, to.at, safe, net);
  return {
    ...p,
    ...returns(g, b, i, k, from, to, p),
    reason: reasonFor(g, b, i, u, k, to) || p.reason,
  };
}
export function establish(
  w: World,
  g: Game,
  b: Book,
  i: number,
  u: Unit,
  k: number,
  end: number,
  contract = 0,
  safe = false,
  renew = true,
) {
  const to = g.nations[k]?.cities.find((c) => c.at === end);
  if (!to || reasonFor(g, b, i, u, k, to)) return false;
  if (
    contract &&
    !g.commerce.deals.some(
      (d) => d.id === contract && compatible(g, i, k, u, d),
    )
  )
    return false;
  const p = offer(w, g, b, i, u, k, to, safe);
  if (p.reason) return false;
  const id = ++g.commerce.serial;
  const r: Journey = {
    id,
    owner: i,
    partner: k,
    origin: u.at,
    end,
    back: false,
    status: "Assigned",
    since: g.turn,
    last: 0,
    processed: 0,
    trips: 0,
    renew,
    recall: false,
    contract,
    shipment: 0,
    safe,
    path: p.path,
    eta: p.eta,
    cost: p.cost,
    eff: p.eff,
    roads: p.roads,
    rail: p.rail,
    sea: p.sea,
    risk: p.risk,
    reason: "",
    gold: p.gold,
    food: p.food,
    production: p.production,
    partnerGold: p.partnerGold,
  };
  g.commerce.journeys.push(r);
  u.journey = undefined;
  u.caravan = id;
  u.stance = "ready";
  u.assignment = undefined;
  return true;
}
function note(g: Game, r: Journey, msg: string) {
  if (!r.owner || !r.partner) g.log.push("Caravan #" + r.id + " / " + msg);
}
function status(g: Game, r: Journey, state: Journey["status"], reason = "") {
  if (r.status !== state || r.reason !== reason)
    if (reason || !activeTrip({ ...r, status: state }))
      note(g, r, reason || state);
  r.status = state;
  r.reason = reason;
}
function unload(g: Game, r: Journey, lost = false) {
  const s = g.commerce.cargo.find((s) => s.id === r.shipment),
    d = g.commerce.deals.find((d) => d.id === r.contract);
  if (s?.state === "Moving" && d) {
    if (lost) {
      s.state = "Lost";
      s.closed = g.turn;
      d.state = "Cancelled";
      d.reason = "Intercepted";
      g.nations[d.terms.to].gold += d.terms.gold + s.fee;
    } else settle(g, d, s, false);
  }
  r.shipment = 0;
}
export function intercept(g: Game, u: Unit, attacker?: number) {
  const r = g.commerce.journeys.find(
    (r) => r.id === u.caravan && activeTrip(r),
  );
  if (!r) return;
  unload(g, r, true);
  status(g, r, "Intercepted");
  u.caravan = 0;
  if (attacker !== undefined) g.nations[attacker].gold += cfg.plunder;
}
function release(g: Game, u: Unit, r: Journey) {
  unload(g, r);
  status(g, r, r.recall ? "Cancelled" : "Completed");
  u.caravan = 0;
  u.mp = 0;
}
export function manage(
  g: Game,
  i: number,
  id: number,
  action: "Suspend" | "Resume" | "Recall" | "Renew",
) {
  const r = fleet(g, i).find((x) => x.id === id),
    u = g.nations[i].units.find((u) => u.caravan === id);
  if (!r || !u || g.winner || (action === "Resume" && r.status !== "Suspended"))
    return false;
  if (action === "Renew") r.renew = !r.renew;
  else if (action === "Recall") {
    r.recall = r.back = true;
    u.priority = "Manual";
    status(g, r, "Returning");
    if (u.at === r.origin && g.nations[i].cities.some((c) => c.at === u.at))
      release(g, u, r);
  } else
    status(
      g,
      r,
      action === "Suspend" ? "Suspended" : r.back ? "Returning" : "Assigned",
    );
  return true;
}
function loadGoods(
  w: World,
  g: Game,
  b: Book,
  r: Journey,
  d: Contract,
  eta: number,
) {
  if (r.shipment || d.terms.from !== (r.back ? r.partner : r.owner)) return "";
  if (d.state === "Offered") return "Awaiting acceptance";
  if (d.next > g.turn) return "Next shipment on turn " + d.next;
  const l = routeFor(w, g, b, r.owner, r.partner);
  const why = check(g, b, d.terms, l, d.id);
  if (!l || why) return why || "No freight lane";
  const lane = g.commerce.routes.find((a) => a.id === l.id);
  if (lane) Object.assign(lane, l);
  else g.commerce.routes.push(l);
  const s = dispatch(g, d, lane || l, true);
  s.eta = g.turn + eta;
  r.shipment = s.id;
  return "";
}
function deliver(g: Game, r: Journey) {
  const d = g.commerce.deals.find((x) => x.id === r.contract),
    s = g.commerce.cargo.find((x) => x.id === r.shipment);
  if (!d || !s || s.state !== "Moving") return true;
  const x = d.terms;
  if ((g.nations[x.to].stock[x.key] || 0) + x.qty > capacityFor(g, x.key))
    return false;
  settle(g, d, s, true);
  r.shipment = 0;
  return true;
}

export function advance(
  w: World,
  g: Game,
  b: Book,
  r: Journey,
  net?: ReturnType<typeof network>,
) {
  if (!activeTrip(r) || g.winner || r.processed >= g.turn) return;
  r.processed = g.turn;
  const i = r.owner,
    k = r.partner,
    n = g.nations[i],
    o = g.nations[k],
    u = n.units.find((u) => u.caravan === r.id);
  if (!u) {
    unload(g, r, true);
    status(g, r, "Intercepted");
    return;
  }
  let a = n.cities.find((c) => c.at === r.origin);
  const c = o.cities.find((c) => c.at === r.end),
    d = g.commerce.deals.find((d) => d.id === r.contract);
  if (
    !a ||
    !c ||
    !authorized(g, i, k) ||
    n.war.includes(k) ||
    (d && !["Active", "Offered", "Delayed", "Completed"].includes(d.state))
  ) {
    unload(g, r);
    r.back = r.recall = true;
    if (!a) {
      a = n.cities.find((x) => x.at !== r.end) || n.cities[0];
      if (!a) {
        release(g, u, r);
        return;
      }
      r.origin = a.at;
    }
    status(g, r, "Returning", "Route closed. Returning home.");
  }
  if (r.status === "Suspended") return;
  if (!r.recall && d?.state === "Offered") {
    status(g, r, "Delayed", "Awaiting acceptance");
    return;
  }
  if (!r.recall && fleet(g, i).indexOf(r) >= slotsFor(n, g, b)) {
    status(g, r, "Blocked", "Repair commercial capacity");
    return;
  }
  const goal = r.back ? a.at : r.end;
  const p = transport(
    w,
    g,
    b,
    i,
    u,
    a,
    c || a,
    u.at,
    goal,
    r.safe,
    net,
    r.recall,
  );
  if (p.reason) {
    r.eta = 0;
    status(g, r, "Blocked", p.reason);
    return;
  }
  if (!r.recall && d && d.state !== "Completed") {
    const why = loadGoods(w, g, b, r, d, p.eta);
    if (why) {
      status(g, r, "Delayed", why);
      return;
    }
  }
  if (c && !r.recall) {
    const full =
      u.at === a.at || u.at === r.end
        ? p
        : transport(
            w,
            g,
            b,
            i,
            u,
            a,
            c,
            r.back ? c.at : a.at,
            goal,
            r.safe,
            net,
          );
    const summary = full.reason ? p : full;
    Object.assign(r, returns(g, b, i, k, a, c, summary), {
      cost: summary.cost,
      eff: summary.eff,
      rail: summary.rail,
      sea: summary.sea,
      roads: summary.roads,
    });
  }
  const previous = r.path.indexOf(u.at);
  if (
    previous > 0 &&
    r.path.at(-1) === goal &&
    !p.path.slice(1).some((j) => r.path.slice(0, previous).includes(j))
  )
    r.path = [...r.path.slice(0, previous), ...p.path];
  else r.path = p.path;
  r.risk = p.risk;
  r.eta = p.eta;
  status(g, r, r.back ? "Returning" : "Outbound");
  const land =
    cfg.autoRoads &&
    cfg.trailPasses &&
    b.by[cfg.trail].requires.every((x) => n.known.includes(x))
      ? n.cities.map((city) => ({ city, tiles: domain(w, g, city) }))
      : [];
  for (const [z, v] of p.steps.entries()) {
    if (v > u.mp + 1e-6) {
      if (!z) status(g, r, "Delayed", "Waiting for movement");
      break;
    }
    const j = p.path[z + 1];
    if (
      n.war.some((k) =>
        g.nations[k].units.some((x) => x.at === j && b.by[x.id].str),
      )
    ) {
      status(g, r, "Blocked", "Path unsafe");
      break;
    }
    u.at = j;
    visit(g, b, n, w.tiles[j]);
    u.mp = Math.max(0, u.mp - v);
    const home = land.find((x) => x.tiles.includes(j));
    if (
      home &&
      !g.roads[j] &&
      !issue(w, g, home.city, b.by[cfg.trail], j, home.tiles, b)
    ) {
      const key = postKey(i, j);
      if (
        (g.commerce.passes[key] = (g.commerce.passes[key] || 0) + 1) >=
        cfg.trailPasses
      ) {
        g.roads[j] = cfg.trail;
        net?.paths.clear();
      }
    }
  }
  u.mp = 0;
  reveal(w, n, b);
  if (u.at !== goal) {
    r.eta = Math.max(1, r.eta - 1);
    return;
  }
  r.eta = 0;
  if (r.recall) {
    release(g, u, r);
    return;
  }
  if (!deliver(g, r)) {
    status(g, r, "Delayed", "Storage full");
    return;
  }
  if (r.back) {
    if (!r.renew || d?.state === "Completed") {
      release(g, u, r);
      return;
    }
    r.eta = Math.ceil(r.cost / Math.max(1, b.by[u.id].move || 3));
    r.back = false;
    status(g, r, "Assigned");
  } else {
    r.eta = Math.ceil(r.cost / Math.max(1, b.by[u.id].move || 3));
    r.trips++;
    r.last = g.turn;
    r.back = true;
    const key = postKey(i, r.end);
    g.commerce.posts[key] = (g.commerce.posts[key] || 0) + 1;
    n.gold += cfg.deliveryGold;
    if (i !== k) {
      n.influence += cfg.influence;
      interaction(g, n, o, "trade");
    }
    status(g, r, "Returning");
    note(g, r, "Arrival at " + c?.name + " / +" + cfg.deliveryGold + " Gold");
  }
}
export function automate(
  w: World,
  g: Game,
  b: Book,
  i: number,
  u: Unit,
  ai = false,
) {
  const n = g.nations[i],
    pref = ai ? String(n.profile.primary) : u.priority;
  if (
    !merchant(u) ||
    u.caravan ||
    pref === "Manual" ||
    !u.mp ||
    !n.cities.some((c) => c.at === u.at) ||
    fleet(g, i).length >= slotsFor(n, g, b)
  )
    return false;
  const net = network(w, g, b, i),
    weights = cfg.ai,
    options = [];
  for (const k of [i, ...n.routes]) {
    const o = g.nations[k];
    for (const c of o.cities) {
      if (reasonFor(g, b, i, u, k, c)) continue;
      const p = offer(w, g, b, i, u, k, c, true, net);
      if (p.reason) continue;
      const resource = (d: Contract) => {
        const x = d.terms;
        return (
          x.to === i &&
          commodity(x.key)?.category ===
            (pref === "Luxury" ? "Luxury" : "Strategic") &&
          !(n.stock[x.key] || 0)
        );
      };
      const d = g.commerce.deals
        .filter((d) => compatible(g, i, k, u, d) && d.state !== "Offered")
        .sort((a, b) => Number(resource(b)) - Number(resource(a)))[0];
      const score =
        p.gold * (["Gold", "commerce"].includes(pref) ? weights.gold : 1) +
        p.food *
          (["Growth", "expansion", "food"].includes(pref)
            ? weights.growth
            : 1) +
        p.production *
          (["Production", "industry"].includes(pref) ? weights.production : 1) +
        (pref === "Influence" && i !== k ? 5 : 0) +
        (p.sea && n.cities.some((city) => city.built.includes("D8"))
          ? weights.sea
          : 0) +
        (d ? weights.contract + Number(resource(d)) * weights.resource : 0) -
        p.risk *
          (pref === "Safest" || (ai && n.profile.behavior.risk < 40)
            ? weights.safety
            : weights.risk) -
        p.eta * 0.1;
      options.push({ score, k, end: c.at, id: d?.id });
    }
  }
  const best = options.sort((x, y) => y.score - x.score)[0];
  return (
    !!best &&
    best.score > 0 &&
    establish(w, g, b, i, u, best.k, best.end, best.id, true)
  );
}
export function caravans(w: World, g: Game, b: Book, pilot = false) {
  for (const [i, n] of g.nations.entries()) {
    if (n.minor) continue;
    for (const u of n.units)
      if (merchant(u) && !u.caravan) automate(w, g, b, i, u, !!i || pilot);
    const list = fleet(g, i);
    if (!list.length) continue;
    const net = network(w, g, b, i);
    for (const r of list) advance(w, g, b, r, net);
  }
}
