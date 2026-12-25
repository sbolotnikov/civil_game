import { ministry } from "./worship";
import { roadAt, online } from "./condition";
import { workforce } from "./staff";
import { opportunity, prophet } from "./spirit";
import config from "../../public/rules/heritage.json";
import { pool } from "../engine/heritage";
import { forest, water, peak, type World } from "../engine/model";
import { getHexDistance, getTilesInRadius } from "../engine/hex";
import {
  choices,
  era,
  territory,
  type Game,
  type City,
  type Nation,
} from "./engine";
import type { Book } from "./rules";
import { sharedAccess } from "./contacts";
import { agreements, known, record } from "./diplomacy";
export const { roles, people } = config;
type H = Game["heritage"];
type Work = H["works"][string];
type Person = (typeof people)[number];
export const profile = (g: Game, i: number) => g.heritage.pools[i] ?? pool();
function track(g: Game, i: number) {
  return (g.heritage.pools[i] ??= pool());
}
function metric(h: H, key: string, v = 1) {
  h.metrics[key] = (h.metrics[key] || 0) + v;
}
const speed = (g: Game, b: Book) => b.balance.speeds[g.speed][0];
function notify(g: Game, i: number, msg: string) {
  if (!i) g.log.push(g.turn + " / " + msg);
}
export function candidate(g: Game, b: Book, i: number, role: string) {
  const h = g.heritage,
    p = profile(g, i),
    n = g.nations[i],
    age = era(b, n);
  const available = people
    .filter(
      (x) =>
        x.role === role &&
        !h.hall[x.id] &&
        !h.exclude.includes(x.id) &&
        x.era <= (h.rules.pool === "Future" ? 9 : 8) &&
        !(h.rules.pool === "Limited" && x.id.endsWith("2")) &&
        !p.passed.includes(x.id),
    )
    .sort((x, y) => x.era - y.era);
  const person = available[0],
    count = people.filter((x) => x.role === role && h.hall[x.id]).length;
  const cost = Math.ceil(
    (config.base + config.step * count + (person?.era || 0) * config.eraCost) *
      speed(g, b) *
      { Relaxed: 0.75, Standard: 1, Competitive: 1.25 }[h.rules.competition],
  );
  const points = p.points[role] || 0,
    missing = Math.max(0, cost - points - n.renown);
  return {
    person,
    cost,
    points,
    missing,
    eligible:
      !!person &&
      (role !== "Prophet" || (opportunity(g, i) && !prophet(g, i))) &&
      person.era <=
        age + Number(h.rules.pool === "Extended" && person.era > 1) &&
      !!n.cities.length &&
      !n.minor,
    price: Math.ceil(missing * 4),
    patron: h.rules.patronage && points + n.renown >= cost / 2,
  };
}
function commission(g: Game, i: number, x: Person) {
  const h = g.heritage;
  h.hall[x.id] = {
    owner: i,
    turn: g.turn,
    left: x.works.length || 1,
    history: [],
  };
  notify(g, i, x.name + " joined your civilization");
}
export function recruit(
  g: Game,
  b: Book,
  i: number,
  id: string,
  method = "points",
) {
  const x = people.find((x) => x.id === id);
  if (!x || g.winner) return false;
  const { person, cost, points, missing, eligible, price, patron } = candidate(
    g,
    b,
    i,
    x.role,
  );
  if (!eligible || person !== x) return false;
  const p = track(g, i),
    n = g.nations[i];
  if (method === "pass") {
    p.passed.push(id);
    return true;
  }
  if (missing) {
    if (!patron) return false;
    if (method === "gold" && n.gold >= price) n.gold -= price;
    else if (method === "faith" && n.points.Faith >= price)
      n.points.Faith -= price;
    else return false;
  }
  n.renown = Math.max(0, n.renown - Math.max(0, cost - points));
  p.points[x.role] = Math.max(0, points - cost);
  commission(g, i, x);
  return true;
}
export function activate(
  w: World,
  g: Game,
  b: Book,
  i: number,
  id: string,
  at: number,
) {
  const h = g.heritage,
    a = h.hall[id],
    x = people.find((x) => x.id === id),
    n = g.nations[i],
    c = n.cities.find((c) => c.at === at);
  if (g.winner || !x || !a?.left || a.owner !== i || !c) return false;
  const key = id + "-" + a.left,
    role = x.role;
  if (h.works[key] || role === "Prophet") return false;
  switch (role) {
    case "General":
    case "Admiral": {
      const forces = n.units.filter(
        (u) =>
          b.by[u.id].domain === (role === "General" ? "Land" : "Sea") &&
          u.xp < 100,
      );
      if (!forces.length) return false;
      for (const u of forces)
        u.xp = Math.min(100, u.xp + (role === "General" ? 15 : 20));
      for (const f of Object.values(n.armies))
        if (f.sea === (role === "Admiral") && !f.lost)
          f.morale = Math.min(100, f.morale + 5);
      break;
    }
    case "Engineer":
      c.work += 100;
      break;
    case "Merchant":
      n.gold += 200;
      break;
    case "Explorer": {
      const area = getTilesInRadius(w, w.tiles[at], 7);
      n.seen = [...new Set([...n.seen, ...area])];
      const j = area.find(
        (j) =>
          !water(w.tiles[j]) && !peak(w.tiles[j]) && !h.sites[j] && j !== at,
      );
      if (j !== undefined && h.rules.archaeology !== "Disabled")
        h.sites[j] = { era: x.era, dug: false };
      break;
    }
    case "Diplomat":
      n.influence += 20;
      for (const o of g.nations)
        if (
          o !== n &&
          known(g, n.factionId, o.factionId) &&
          sharedAccess(g, n.factionId, o.factionId)?.peace
        )
          record(g, n.factionId, o.factionId, "adjustment", {
            source: id,
            context: { action: x.name },
            delta: { trust: 5 },
          });
      break;
    default: {
      if (role === "Scientist")
        n.points.Science = (n.points.Science || 0) + 120;

      const title =
        x.works[x.works.length - a.left] || x.name + " / " + "Research archive";
      h.works[key] = {
        title,
        role,
        origin: i,
        owner: i,
        era: x.era,
        creator: id,
        turn: g.turn,
        history: [c.name + " / " + g.turn],
      };
      notify(g, i, title + " entered storage");
    }
  }
  a.left--;
  a.history.push(g.turn + " / " + c.name + " / " + x.effect);
  metric(h, "activated");
  return true;
}
export function venues(n: Nation, c: City) {
  return c.built.flatMap((id) => {
    const slot =
      config.slots[id as keyof typeof config.slots] ??
      (id.startsWith("W") ? ["Any", 1] : undefined);
    return slot && !n.ledger.off[c.at]?.includes(id)
      ? [{ id, type: String(slot[0]), capacity: Number(slot[1]) }]
      : [];
  });
}
export function collection(g: Game, c: City, id: string) {
  return Object.values(g.heritage.works).filter(
    (x) => x.city === c.at && x.building === id,
  );
}
export function theme(items: Work[], capacity: number) {
  if (capacity < 2 || items.length !== capacity) return "";
  if (new Set(items.map((x) => x.origin)).size === capacity)
    return "International";
  if (items.every((x) => x.creator === items[0].creator))
    return "Retrospective";
  if (items.every((x) => x.era === items[0].era)) return "Period";
  if (
    items.every((x) => x.role === "Artifact") &&
    new Set(items.map((x) => x.era)).size === capacity
  )
    return "Across the ages";
  if (items.every((x) => x.origin === items[0].origin)) return "National";
  return "";
}
function store(x: Work) {
  delete x.city;
  delete x.building;
}
export function place(
  g: Game,
  i: number,
  key: string,
  at?: number,
  id?: string,
) {
  const x = g.heritage.works[key];
  if (!x || (x.guest ?? x.owner) !== i || g.winner) return false;
  if (at === undefined) {
    store(x);
    return true;
  }
  const n = g.nations[i],
    c = n.cities.find((c) => c.at === at),
    v = c && venues(n, c).find((v) => v.id === id);
  if (
    !c ||
    !v ||
    (v.type !== "Any" && v.type !== x.role) ||
    collection(g, c, v.id).length >= v.capacity
  )
    return false;
  x.city = at;
  x.building = v.id;
  return true;
}
export function curate(g: Game, i: number) {
  const n = g.nations[i],
    list = n.cities
      .flatMap((c) => venues(n, c).map((v) => ({ ...v, c })))
      .sort(
        (a, b) =>
          Number(a.type === "Any") - Number(b.type === "Any") ||
          b.capacity - a.capacity,
      );
  const works = Object.entries(g.heritage.works).filter(
    ([, x]) => (x.guest ?? x.owner) === i,
  );
  for (const [, x] of works) store(x);
  for (const v of list) {
    let first: Work | undefined;
    for (let k = 0; k < v.capacity; k++) {
      const row = works
        .filter(
          ([, x]) =>
            x.city === undefined && (v.type === "Any" || v.type === x.role),
        )
        .sort(
          ([, x], [, y]) =>
            Number(y.creator === first?.creator) -
              Number(x.creator === first?.creator) ||
            Number(y.guest !== undefined) - Number(x.guest !== undefined),
        )[0];
      if (!row) break;
      first ??= row[1];
      place(g, i, row[0], v.c.at, v.id);
    }
  }
}

function access(g: Game, i: number, j: number) {
  const a = g.nations[i].factionId,
    b = g.nations[j].factionId;
  if (
    i === j ||
    !known(g, a, b) ||
    !g.nations[j].cities.length ||
    g.nations[i].war.includes(j)
  )
    return;
  const terms = sharedAccess(g, a, b);
  if (terms?.peace && !agreements(g, a, b).some((t) => t.kind === "embargo"))
    return terms;
}
export function exchange(
  g: Game,
  i: number,
  j: number,
  key: string,
  other: string,
) {
  const h = g.heritage,
    x = h.works[key],
    y = h.works[other],
    terms = access(g, i, j);
  if (g.winner || !terms || !x || x.owner !== i || x.guest !== undefined)
    return false;
  const loan = other === "loan",
    gift = other === "return";
  if (loan) {
    if (
      !terms.culturalExchange ||
      !h.rules.exhibitions ||
      !g.nations[j].cities.some((c) =>
        venues(g.nations[j], c).some(
          (v) =>
            (v.type === "Any" || v.type === x.role) &&
            collection(g, c, v.id).length < v.capacity,
        ),
      )
    )
      return false;
    x.guest = j;
    x.until = g.turn + 10;
    metric(h, "loans");
  } else {
    if (!h.rules.trading || !g.commerce.rules.international) return false;
    if (gift) {
      if (x.origin !== j) return false;
    } else {
      if (
        !y ||
        y.owner !== j ||
        y.guest !== undefined ||
        (!terms.culturalExchange && !terms.commerce.some((l) => l.connected))
      )
        return false;
      const value = (z: Work) =>
        config.yields[z.role as keyof typeof config.yields][1] +
        Number(z.city !== undefined && z.owner === j);
      if (value(x) < value(y) && !terms.culturalExchange) return false;
      store(y);
      y.owner = i;
      y.history.push(g.turn + " / " + g.nations[i].name);
    }
    x.owner = j;
    metric(h, gift ? "returns" : "swaps");
  }
  store(x);
  x.history.push(g.turn + " / " + (loan ? "Loan to " : "") + g.nations[j].name);
  record(g, g.nations[i].factionId, g.nations[j].factionId, "adjustment", {
    source: key + "-" + other + "-" + g.turn,
    context: { action: "Museum exchange" },
    delta: { trust: gift ? 6 : 2 },
  });
  notify(g, j, x.title + (loan ? " on exhibition" : " acquired"));
  if (j) curate(g, j);
  return true;
}
export function fieldTargets(w: World, g: Game, n: Nation, park: boolean) {
  return park
    ? n.cities.flatMap((c) => territory(w, g, c))
    : Object.keys(g.heritage.sites).map(Number);
}
export function field(
  w: World,
  g: Game,
  n: Nation,
  j: number,
  park = false,
  commit = false,
) {
  const h = g.heritage,
    t = w.tiles[j],
    i = g.nations.indexOf(n),
    site = h.sites[j];
  if (!t || g.winner) return false;
  if (
    park
      ? !h.rules.parks ||
        h.parks.includes(j) ||
        !!g.tiles[j] ||
        (!t.wonder && !forest(t))
      : h.rules.archaeology === "Disabled" ||
        !site ||
        site.dug ||
        !!h.works["site" + j]
  )
    return false;
  if (!n.seen.includes(j)) return false;
  if (park && !n.cities.some((c) => getHexDistance(w, w.tiles[c.at], t) <= 3))
    return false;
  const owner = g.nations.findIndex((o) =>
    o.cities.some(
      (c) =>
        getHexDistance(w, w.tiles[c.at], t) <= 3 &&
        territory(w, g, c).includes(j),
    ),
  );
  if (
    park &&
    (owner !== i ||
      n.cities.some(
        (c) =>
          c.at === j ||
          Object.values(c.sites).includes(j) ||
          Object.values(c.plans).includes(j),
      ))
  )
    return false;
  if (owner >= 0 && owner !== i) {
    const a = access(g, i, owner);
    if (!a?.openBorders || !a.culturalExchange) return false;
  }
  if (!commit) return true;
  if (park) h.parks.push(j);
  else {
    site.dug = true;
    h.works["site" + j] = {
      role: "Artifact",
      title: (t.resource || t.terrain) + " relic #" + j,
      origin: site.origin ?? (owner < 0 ? i : owner),
      owner: i,
      era: site.era,
      creator: "Site #" + j,
      turn: g.turn,
      history: ["Excavated / " + g.turn],
    };
    notify(g, i, "Artifact recovered at #" + j);
  }
  return true;
}
export function project(g: Game, i: number, at: number, festival: boolean) {
  const h = g.heritage,
    n = g.nations[i],
    p = track(g, i);
  if (g.winner || !n.cities.some((c) => c.at === at) || n.gold < 80)
    return false;
  if (festival) {
    if (p.festival >= g.turn) return false;
    p.festival = g.turn + 7;
  } else {
    if (!h.rules.preservation || h.protected.includes(at)) return false;
    h.protected.push(at);
  }
  n.gold -= 80;
  return true;
}
export function heritageIncome(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  land: number[],
  add: (name: string, k: string, v: number) => void,
) {
  const h = g.heritage,
    i = g.nations.indexOf(n),
    p = h.pools[i];
  for (const v of venues(n, c)) {
    if (!online(g, b, c, v.id)) continue;
    const works = collection(g, c, v.id),
      label = theme(works, v.capacity);
    for (const x of works) {
      const [culture, tourism] =
        config.yields[x.role as keyof typeof config.yields];
      add(x.title, "Culture", culture);
      add(x.title, "Tourism", tourism + (x.guest !== undefined ? 4 : 0));
    }
    if (label) {
      add(label, "Culture", 4);
      add(label, "Tourism", 6);
    }
  }
  for (const id of c.built)
    if (b.by[id]?.kind === "Wonder")
      add(b.by[id].name, "Tourism", 4 + Math.max(0, era(b, n) - b.by[id].era));
  for (const j of land) {
    if (w.tiles[j].wonder) add("Natural wonder", "Tourism", 5);
    if (h.parks.includes(j)) {
      add("National park", "Tourism", 8);
      add("National park", "Culture", 3);
    }
  }
  if (h.protected.includes(c.at)) {
    add("Preservation", "Culture", 2);
    add("Preservation", "Tourism", 3);
  }
  if (c.built.includes("D6") && online(g, b, c, "D6"))
    add("Cultural district", "Tourism", 2);
  if (n.minor?.school === "Cultural") add("Local heritage", "Culture", 2);
  if (p?.festival >= g.turn) {
    add("Festival", "Tourism", 6);
    add("Festival", "Culture", 3);
  }
  if (p?.defense || (!i && h.policy === "Education"))
    add("Education", "Culture", 3);
  if (!i && h.policy === "Travel") add("Travel", "Tourism", 2);
}
export function connection(g: Game, land: number[], c: City, b?: Book) {
  if (g.heritage.rules.tourism === "Simplified") return 1;
  return Math.min(
    1.6,
    (g.heritage.rules.tourism === "Advanced" ? 0.45 : 0.7) +
      Number(land.some((j) => roadAt(g, j))) * 0.25 +
      c.built.filter(
        (id) =>
          ["D8", "D14", "D17", "B24", "B85", "B70"].includes(id) &&
          (!b || online(g, b, c, id)),
      ).length *
        0.25,
  );
}
export function earn(
  g: Game,
  b: Book,
  i: number,
  c: City,
  y: Record<string, number>,
  land: number[],
) {
  const h = g.heritage,
    n = g.nations[i],
    p = track(g, i);
  p.domestic += Math.max(0, y.Culture);
  const visitors =
    Math.max(0, y.Tourism) *
    connection(g, land, c, b) *
    (0.5 + era(b, n) * 0.12);
  p.visitors += visitors;
  n.tourism += visitors;
  if (n.minor) return;
  const traits = [
    "military",
    "military",
    "science",
    "industry",
    "commerce",
    "religion",
    "culture",
    "culture",
    "culture",
    "expansion",
    "diplomacy",
  ];
  const buildings = [
    "D10",
    "D8",
    "D4",
    "D7",
    "D3",
    "D5",
    "D6",
    "B62",
    "B64",
    "D19",
    "D12",
  ];
  const base = [
    n.units.filter((u) => b.by[u.id].domain === "Land").length * 0.22,
    n.units.filter((u) => b.by[u.id].domain === "Sea").length * 0.5,
    y.Science / 9,
    y.Production / 16,
    y.Gold / 13,
    y.Faith / 9 +
      Number(ministry(g, b, n, c).shrine) +
      Number(ministry(g, b, n, c).temple) +
      Number(g.spirit.cities[c.at]?.festival >= g.turn),
    y.Culture / 10,
    y.Culture / 12,
    y.Culture / 14,
    0.25,
    y.Influence / 5,
  ];
  const specialists = workforce(c, b, g).jobs;
  roles.forEach((role, k) => {
    const rate =
      role === "Prophet" && g.spirit.rules.mode === "Disabled"
        ? 0
        : (Math.min(6, Math.max(0, base[k])) +
            specialists
              .filter((x) => x.person === role)
              .reduce((s, x) => s + x.points * x.count, 0) +
            Number(
              c.built.includes(buildings[k]) &&
                (buildings[k] === "D5"
                  ? ministry(g, b, n, c).district
                  : online(g, b, c, buildings[k])),
            ) *
              2 +
            0.1) *
          (n.profile.primary === traits[k]
            ? 1.5
            : n.profile.secondary === traits[k]
              ? 1.25
              : 1) *
          (!i && h.policy === "Patronage" ? 1.1 : 1);
    p.rates[role] = (p.rates[role] || 0) + rate;
    p.points[role] = (p.points[role] || 0) + rate;
    metric(h, "generated", rate);
  });
}
export function bilateral(g: Game, b: Book, i: number, j: number) {
  const o = g.nations[j],
    a = access(g, i, j),
    p = profile(g, i),
    q = profile(g, j);
  const route = !!a?.commerce.some((l) => l.connected),
    border = !!a?.openBorders,
    treaty = !!a?.culturalExchange;
  const mult = a
    ? 1 +
      Number(route) * 0.25 +
      Number(border) * 0.25 +
      Number(treaty) * 0.5 +
      Number(a.tourism) * 0.15
    : 0;
  const resistance =
    b.balance.thresholds.tourism * speed(g, b) +
    q.domestic * 0.55 +
    o.cities.reduce((v, c) => v + c.pop * 4, 0);
  const total = p.reach[j] || 0;
  return {
    route,
    border,
    treaty,
    mult,
    resistance,
    total,
    percent: Math.floor((100 * total) / resistance),
    rate: p.visitors * mult,
    visible: known(g, g.nations[i].factionId, o.factionId),
  };
}
export function progress(g: Game, b: Book, i: number) {
  const n = g.nations[i],
    rules = g.heritage.rules,
    turns = Math.max(1, Math.round(rules.stability * speed(g, b)));
  const rows = g.nations.flatMap((o, j) =>
    i === j || o.minor || !o.cities.length
      ? []
      : [{ j, ...bilateral(g, b, i, j) }],
  );
  const infrastructure = n.cities.some((c) =>
    c.built.some((id) =>
      ["D6", "D8", "D14", "D17", "D19", "B24", "B70"].includes(id),
    ),
  );
  const ready =
    rules.victory &&
    era(b, n) >= 4 &&
    infrastructure &&
    !!rows.length &&
    rows.every((r) => r.visible && r.percent >= 100);
  return { rows, infrastructure, turns, ready, streak: profile(g, i).streak };
}

export function prepareCulture(g: Game) {
  for (const p of Object.values(g.heritage.pools)) {
    p.rates = {};
    p.visitors = 0;
  }
}
export function reconcile(g: Game) {
  for (const x of Object.values(g.heritage.works)) {
    if (
      x.guest !== undefined &&
      (g.turn >= (x.until || 0) ||
        !access(g, x.owner, x.guest)?.culturalExchange)
    ) {
      store(x);
      delete x.guest;
      delete x.until;
      x.history.push(g.turn + " / Returned");
    }
    if (
      x.city !== undefined &&
      !g.nations[x.guest ?? x.owner].cities.some((c) => c.at === x.city)
    ) {
      const successor = g.nations.findIndex((n) =>
        n.cities.some((c) => c.at === x.city),
      );
      if (successor >= 0 && x.guest === undefined) {
        x.owner = successor;
        x.history.push(g.turn + " / " + g.nations[successor].name);
      }
      store(x);
    }
  }
}
export function cultureTurn(w: World, g: Game, b: Book, pilot = false) {
  const h = g.heritage;
  if (h.processed >= g.turn) return;
  h.processed = g.turn;
  if (h.rules.archaeology === "Advanced" && g.turn % 15 === 0)
    for (const [i, n] of g.nations.entries()) {
      const j = n.cities
        .flatMap((c) => territory(w, g, c))
        .find(
          (j) =>
            !h.sites[j] &&
            !water(w.tiles[j]) &&
            !g.tiles[j] &&
            !n.cities.some((c) => c.at === j),
        );
      if (j !== undefined)
        h.sites[j] = { origin: i, era: era(b, n), dug: false };
    }
  reconcile(g);
  for (const [i, n] of g.nations.entries()) {
    if (!n.cities.length) continue;
    const p = track(g, i),
      ai = !!i || pilot;
    p.revenue = 0;
    for (const [j, o] of g.nations.entries()) {
      if (i === j || !o.cities.length) continue;
      const r = bilateral(g, b, i, j);
      p.flow[j] = r.rate;
      p.reach[j] = r.total + r.rate;
      if (r.rate && r.percent < 100 && r.total + r.rate >= r.resistance)
        notify(g, i, "Influential in " + o.name);
      p.revenue += Math.min(20, r.rate * 0.05);
    }
    n.gold += p.revenue;
    if (n.minor) continue;
    p.defense =
      ai &&
      g.nations.some(
        (o, j) =>
          i !== j &&
          !o.minor &&
          o.cities.length &&
          bilateral(g, b, j, i).percent >= 70,
      );
    const goal = progress(g, b, i);
    p.streak = goal.ready ? p.streak + 1 : 0;
    if (p.streak === goal.turns && !h.metrics.victory)
      h.metrics.victory = g.turn;
    if (ai && n.gold > 350 && n.profile.primary === "culture")
      project(
        g,
        i,
        n.cities[0].at,
        !h.rules.preservation || h.protected.includes(n.cities[0].at),
      );
  }
  for (const role of roles) {
    const contenders = g.nations
      .map((n, i) => ({ i, n, ...candidate(g, b, i, role) }))
      .filter((r) => r.eligible)
      .sort((a, b) => b.points - a.points || a.i - b.i);
    const taken = new Set<string>();
    for (const r of contenders) {
      const id = r.person.id;
      if (taken.has(id)) continue;
      if (
        !r.i &&
        !pilot &&
        !(h.rules.automation && h.auto.includes("Recruit"))
      ) {
        if (
          !r.missing &&
          r.points - (profile(g, r.i).rates[role] || 0) + r.n.renown < r.cost
        )
          notify(g, 0, "Ready to recruit " + r.person.name);
        continue;
      }
      if (
        !r.missing ||
        (r.i && r.n.gold > 500 + r.price && r.missing < r.cost * 0.15)
      )
        if (recruit(g, b, r.i, id, "gold")) taken.add(id);
    }
  }
  for (const [i, n] of g.nations.entries()) {
    if (n.minor || !n.cities.length) continue;
    const ai = i || pilot;
    if (ai || (h.rules.automation && h.auto.includes("Activate")))
      for (const [id, a] of Object.entries(h.hall))
        if (a.owner === i && a.left)
          activate(
            w,
            g,
            b,
            i,
            id,
            (n.cities.find((c) => c.queue.length) || n.cities[0]).at,
          );
    if (ai || (h.rules.automation && h.auto.includes("Curate"))) curate(g, i);
    if (ai && g.turn % 12 === i) {
      const spare = Object.entries(h.works).find(
        ([, x]) =>
          x.owner === i && x.city === undefined && x.guest === undefined,
      );
      if (spare)
        for (const [j, o] of g.nations.entries()) {
          if ((!j && !pilot) || i === j || !o.cities.length) continue;
          const swap = Object.entries(h.works).find(
            ([, x]) =>
              x.owner === j &&
              x.guest === undefined &&
              x.city === undefined &&
              x.role !== spare[1].role &&
              n.cities.some((c) =>
                venues(n, c).some(
                  (v) =>
                    v.type === x.role &&
                    collection(g, c, v.id).length < v.capacity,
                ),
              ),
          );
          if (exchange(g, i, j, spare[0], swap?.[0] || "loan")) {
            curate(g, i);
            break;
          }
        }
    }
  }
}
export function seedCulture(w: World, g: Game, b: Book) {
  const h = g.heritage,
    s = w.heritageSetup;
  for (const t of w.tiles)
    if (
      /Site|Ruins|Shipwreck|Fossil|Settlement/.test(t.resource) ||
      (!water(t) && !peak(t) && t.id % 137 === 43)
    )
      h.sites[t.id] = { dug: false, era: t.id % 3 };
  if (!s) return;
  h.exclude = s.exclude;
  for (const j of s.sites) {
    if (!w.tiles[j] || peak(w.tiles[j])) throw Error("Invalid site");
    h.sites[j] = { era: 0, dug: false };
  }
  for (const [i, row] of s.players.entries()) {
    const n = g.nations[i];
    if (!n) throw Error("Invalid culture player");
    const c = n.cities[0],
      p = track(g, i);
    for (const id of row.buildings) {
      if (!b.by[id] || !(id in config.slots) || c.built.includes(id))
        throw Error("Invalid institution " + id);
      if (b.by[id].kind === "District") {
        const tile = choices(w, g, c, b.by[id], b)[0];
        if (!tile) throw Error("No valid district site");
        c.sites[id] = tile.j;
      }
      c.built.push(id);
    }
    p.points = { ...row.points };
    p.domestic = row.culture;
    n.points.Culture = row.culture;
    n.tourism = row.tourism;
    p.reach = { ...row.influence };
    for (const j in p.reach)
      if (!g.nations[+j] || +j === i) throw Error("Invalid influence");
    for (const id of row.people) {
      const x = people.find((x) => x.id === id);
      if (!x || h.hall[id] || h.exclude.includes(id))
        throw Error("Invalid person " + id);
      commission(g, i, x);
      if (x.role in config.yields && x.role !== "Prophet")
        for (let charge = 0; charge < (x.works.length || 1); charge++)
          activate(w, g, b, i, id, c.at);
    }
    for (const [key, id] of Object.entries(row.display))
      if (!place(g, i, key, c.at, id)) throw Error("Invalid display " + key);
  }
  for (const j of s.parks)
    if (!g.nations.some((n) => field(w, g, n, j, true, true)))
      throw Error("Invalid park");
}
export function validateCulture(w: World, g: Game) {
  const h = g.heritage;
  for (const [key, a] of Object.entries(h.hall)) {
    const x = people.find((x) => x.id === key);
    if (
      !x ||
      !g.nations[a.owner] ||
      a.left + a.history.length !== (x.works.length || 1)
    )
      throw Error("Invalid recruitment");
  }
  for (const [key, x] of Object.entries(h.works)) {
    const n = g.nations[x.guest ?? x.owner],
      c = n?.cities.find((c) => c.at === x.city);
    const v = c && venues(n, c).find((v) => v.id === x.building);
    const creator = people.find((a) => a.id === x.creator),
      charges = creator?.works.length || 1;
    if (
      !n ||
      !g.nations[x.origin] ||
      !g.nations[x.owner] ||
      !(x.role in config.yields) ||
      (key.startsWith("manuscript")
        ? x.role !== "Prophet" ||
          !/^manuscript[0-9]+$/.test(key) ||
          !w.tiles[+key.slice(10)] ||
          x.creator !== "Academy #" + key.slice(10)
        : x.role === "Artifact"
          ? !/^site[0-9]+$/.test(key) || !h.sites[key.slice(4)]?.dug
          : !h.hall[x.creator] ||
            creator?.role !== x.role ||
            !Array.from(
              { length: h.hall[x.creator].history.length },
              (_, k) => x.creator + "-" + (charges - k),
            ).includes(key)) ||
      (x.city !== undefined &&
        (!c ||
          !v ||
          (v.type !== "Any" && v.type !== x.role) ||
          collection(g, c, v.id).length > v.capacity))
    )
      throw Error("Invalid collection");
  }
  if (
    [...h.parks, ...Object.keys(h.sites).map(Number)].some(
      (j) => !w.tiles[j],
    ) ||
    h.processed > g.turn
  )
    throw Error("Invalid heritage map");
}
