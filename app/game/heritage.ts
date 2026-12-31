import { wonderTourism } from "./wonderEffects";
import { standard } from "./rules";
import { ministry } from "./worship";
import { roadAt, online } from "./condition";
import { workforce } from "./staff";
import { threshold, positionGeneral } from "./formations";
import { location } from "./condition";
import { military, openStep } from "./battle";
import { getNeighbors } from "../engine/hex";
import { unit, move, price, reason, type Unit } from "./engine";
import { enabled, limit, prophet, foundFaith, suggested } from "./spirit";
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
import { agreements, known, record, relation, attitude } from "./diplomacy";
export const { roles, people, relics } = config;
export const personName = (b: Book, u: Unit) =>
  u.person
    ? (people.find((x) => x.id === u.person)?.name ?? "") +
      " / " +
      b.by[u.id].name
    : b.by[u.id].name;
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
export function reservedProphet(g: Game, i: number) {
  return (
    !!prophet(g, i) ||
    g.nations.some((n) =>
      n.captives.some((p) => p.from === i && p.unit.id === "U96"),
    )
  );
}
export function capacity(g: Game) {
  const founded = Object.keys(g.spirit.faiths).length,
    reserved = g.nations.filter(
      (n, i) => !g.spirit.faiths[i] && reservedProphet(g, i),
    ).length;
  return {
    founded,
    reserved,
    remaining: Math.max(0, limit(g) - founded - reserved),
  };
}
const unitId = (x: Person) => config.units[x.role as keyof typeof config.units];
export function candidate(g: Game, b: Book, i: number, role: string) {
  const h = g.heritage,
    p = profile(g, i),
    n = g.nations[i],
    faith = role === "Prophet",
    general = role === "General";
  const available = people
    .filter(
      (x) =>
        x.role === role &&
        !h.hall[x.id] &&
        !h.exclude.includes(x.id) &&
        (h.rules.pool === "Future" || x.era <= 8) &&
        (faith || h.rules.pool !== "Limited" || !x.id.endsWith("2")),
    )
    .sort((a, z) => a.era - z.era);
  const person = available[0],
    count = people.filter((x) => x.role === role && h.hall[x.id]).length;
  const cost = general
    ? threshold(n)
    : Math.ceil(
        speed(g, b) *
          (faith
            ? config.faithCost
            : (config.base +
                config.step * count +
                (person?.era || 0) * config.eraCost) *
              { Relaxed: 0.75, Standard: 1, Competitive: 1.25 }[
                h.rules.competition
              ]),
      );
  const points =
    (faith
      ? n.points.Faith
      : general
        ? n.points.Leadership
        : (p.points[role] || 0) +
          (role === "Admiral" ? n.points.Naval || 0 : 0)) || 0;
  const eligible =
    !!person &&
    roles.includes(role) &&
    !!n.cities.length &&
    !n.minor &&
    !!b.by[unitId(person)] &&
    !b.by[unitId(person)].disabled &&
    (faith
      ? enabled(g) &&
        g.spirit.rules.identities !== "Scenario" &&
        !g.spirit.faiths[i] &&
        !reservedProphet(g, i) &&
        capacity(g).remaining > 0
      : general ||
        person.era <=
          era(b, n) + Number(h.rules.pool === "Extended" && person.era > 1));
  return {
    available,
    person,
    points,
    cost,
    eligible,
    missing: Math.max(0, cost - points),
  };
}
function spawn(g: Game, b: Book, i: number, x: Person, at: number) {
  const u = unit(unitId(x), at, b);
  u.person = x.id;
  u.charges = g.heritage.hall[x.id].left;
  g.nations[i].units.push(u);
}
function commission(g: Game, b: Book, i: number, x: Person, at: number) {
  g.heritage.hall[x.id] = {
    owner: i,
    turn: g.turn,
    left: x.works.length || 1,
    history: [],
  };
  spawn(g, b, i, x, at);
  notify(g, i, x.name + " joined your civilization");
}
export function recruit(
  g: Game,
  b: Book,
  i: number,
  id: string,
  method = "points",
  at = g.nations[i].cities[0]?.at,
) {
  const x = people.find((x) => x.id === id),
    n = g.nations[i];
  if (
    !x ||
    g.winner ||
    method !== "points" ||
    !n.cities.some((c) => c.at === at)
  )
    return false;
  const r = candidate(g, b, i, x.role);
  if (
    !r.eligible ||
    r.missing ||
    !(x.role === "Prophet" ? r.available.includes(x) : r.person === x)
  )
    return false;
  if (x.role === "Prophet") n.points.Faith -= r.cost;
  else if (x.role === "General") {
    n.points.Leadership -= r.cost;
    n.points.Commands = (n.points.Commands || 0) + 1;
  } else {
    track(g, i).points[x.role] = r.points - r.cost;
    if (x.role === "Admiral") n.points.Naval = 0;
  }
  commission(g, b, i, x, at);
  return true;
}

type Piece = Pick<Work, "title" | "role">;
export function genre(x: Piece) {
  return (
    (config.types as Record<string, string>)[x.title] ||
    (
      {
        Writer: "Literature",
        Artist: "Painting",
        Musician: "Music",
        Prophet: "Relic",
      } as Record<string, string>
    )[x.role] ||
    x.role
  );
}
const sacred = (x: Piece) =>
  ["Sacred Music", "Religious Art"].includes(genre(x));
export function accepts(type: string, x: Piece) {
  return (
    type === "Any" ||
    type === x.role ||
    (type === "Sacred" && (sacred(x) || x.role === "Prophet")) ||
    (type === "Stage" && ["Writer", "Musician"].includes(x.role)) ||
    (type === "Library" && ["Writer", "Scientist"].includes(x.role))
  );
}
export function returnsFor(x: Piece) {
  return config.yields[
    sacred(x) ? "Sacred" : (x.role as keyof typeof config.yields)
  ];
}
export function remainingWorks(g: Game, x: Person) {
  const made = new Set(
    Object.values(g.heritage.works)
      .filter((y) => y.creator === x.id)
      .map((y) => y.title),
  );
  return x.works.filter((title) => !made.has(title));
}
export function institutionsFor(role: string) {
  return (
    (config.sites as Record<string, string[]>)[role] ||
    Object.entries(config.slots)
      .filter(
        ([, v]) =>
          accepts(String(v[0]), { role, title: "" }) ||
          (v[0] === "Sacred" && ["Artist", "Musician"].includes(role)),
      )
      .map(([id]) => id)
  );
}
export function operational(g: Game, b: Book, n: Nation, c: City, id: string) {
  return (
    b.by[id] &&
    !b.by[id].disabled &&
    !n.ledger.off[c.at]?.includes(id) &&
    ministry(g, b, n, c).full(id)
  );
}
export function destinations(
  g: Game,
  b: Book,
  i: number,
  id: string,
  w?: World,
) {
  const n = g.nations[i],
    a = g.heritage.hall[id],
    x = people.find((x) => x.id === id),
    u = n.units.find((u) => u.person === id);
  if (
    !x ||
    !a?.left ||
    a.owner !== i ||
    !u ||
    u.id !== unitId(x) ||
    u.charges !== a.left ||
    g.heritage.works[id + "-" + a.left]
  )
    return [];
  if (
    x.role === "Admiral" &&
    !n.units.some(
      (v) => b.by[v.id].domain === "Sea" && military(b.by[v.id]) && v.xp < 100,
    )
  )
    return [];
  const titles = remainingWorks(g, x),
    sites = (config.sites as Record<string, string[]>)[x.role];
  return n.cities.flatMap((c) => {
    if (
      x.role === "Prophet" &&
      Object.values(g.spirit.faiths).some((f) => f.holy === c.at)
    )
      return [];
    const d = b.by[c.queue[0]];
    if (
      x.role === "Engineer" &&
      (!d ||
        !["Building", "District", "Wonder"].includes(d.kind) ||
        (!!w && (!!reason(w, g, b, n, c, d) || c.work >= price(w, g, b, n, d))))
    )
      return [];
    const sitesHere = c.built.flatMap((k) => {
      const venue = sites ? undefined : venues(n, c).find((v) => v.id === k);
      const options = sites
        ? sites.includes(k)
          ? [""]
          : []
        : venue && collection(g, c, k).length < venue.capacity
          ? titles.filter((title) =>
              accepts(venue.type, { title, role: x.role }),
            )
          : [];
      if (!options.length || !operational(g, b, n, c, k)) return [];
      return options.map((title) => ({ c, k, j: location(b, c, k), title }));
    });
    if (x.role === "Engineer" && !sitesHere.some((t) => t.j === c.at))
      sitesHere.unshift({ c, k: "", j: c.at, title: "" });
    return sitesHere;
  });
}
export function activate(
  w: World,
  g: Game,
  b: Book,
  i: number,
  id: string,
  at: number,
  building?: string,
  work?: string,
) {
  const h = g.heritage,
    a = h.hall[id],
    x = people.find((x) => x.id === id),
    n = g.nations[i],
    c = n.cities.find((c) => c.at === at);
  if (g.winner || !x || !a?.left || a.owner !== i || !c) return false;
  const u = n.units.find((u) => u.person === id),
    target = destinations(g, b, i, id, w).find(
      (t) =>
        t.c === c &&
        t.j === u?.at &&
        (building === undefined || building === t.k) &&
        (work === undefined || work === t.title),
    );
  if (!target || !u) return false;
  const key = id + "-" + a.left,
    role = x.role;
  if (h.works[key] || role === "Prophet") return false;
  switch (role) {
    case "General":
      return false;
    case "Admiral": {
      const forces = n.units.filter(
        (u) =>
          b.by[u.id].domain === "Sea" && military(b.by[u.id]) && u.xp < 100,
      );
      if (!forces.length) return false;
      for (const u of forces) u.xp = Math.min(100, u.xp + 20);
      break;
    }
    case "Engineer":
      {
        const d = b.by[c.queue[0]],
          cap = price(w, g, b, n, d);
        if (reason(w, g, b, n, c, d) || c.work >= cap) return false;
        c.work = Math.min(cap, c.work + 100);
      }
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
      if (role === "Scientist") {
        n.points.Science = (n.points.Science || 0) + 120;
        break;
      }

      const title = target.title;
      if (!title) return false;
      h.works[key] = {
        title,
        city: c.at,
        building: target.k,
        role,
        origin: i,
        owner: i,
        era: x.era,
        creator: id,
        turn: g.turn,
        history: [c.name + " / " + g.turn],
      };
      notify(g, i, title + " / " + b.by[target.k].name);
    }
  }
  a.left--;
  u.charges = a.left;
  if (!a.left) n.units.splice(n.units.indexOf(u), 1);
  a.history.push(
    [
      g.turn,
      c.name,
      b.by[target.k]?.name ?? "City Center",
      x.effect,
      target.title || x.works[0],
    ]
      .filter(Boolean)
      .join(" / "),
  );
  metric(h, "activated");
  return true;
}
export function venues(n: Nation, c: City, includeOffline = false) {
  return c.built.flatMap((id) => {
    const slot = config.slots[id as keyof typeof config.slots] ?? undefined;
    return slot && (includeOffline || !n.ledger.off[c.at]?.includes(id))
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
  b: Book = standard,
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
    !operational(g, b, n, c, v.id) ||
    !accepts(v.type, x) ||
    collection(g, c, v.id).length >= v.capacity
  )
    return false;
  x.city = at;
  x.building = v.id;
  return true;
}
export function curate(g: Game, i: number, b: Book = standard) {
  const n = g.nations[i],
    list = n.cities
      .flatMap((c) =>
        venues(n, c)
          .filter((v) => operational(g, b, n, c, v.id))
          .map((v) => ({ ...v, c })),
      )
      .sort(
        (a, b) =>
          Number(a.type === "Any") - Number(b.type === "Any") ||
          b.capacity - a.capacity,
      );
  const works = Object.entries(g.heritage.works).filter(
    ([, x]) =>
      (x.guest ?? x.owner) === i &&
      (x.city === undefined ||
        list.some((v) => v.c.at === x.city && v.id === x.building)),
  );
  for (const [, x] of works) store(x);
  for (const v of list) {
    let first: Work | undefined;
    for (let k = 0; k < v.capacity; k++) {
      const row = works
        .filter(([, x]) => x.city === undefined && accepts(v.type, x))
        .sort(
          ([, x], [, y]) =>
            Number(y.creator === first?.creator) -
              Number(x.creator === first?.creator) ||
            Number(y.guest !== undefined) - Number(x.guest !== undefined),
        )[0];
      if (!row) break;
      first ??= row[1];
      place(g, i, row[0], v.c.at, v.id, b);
    }
  }
}

function access(g: Game, i: number, j: number) {
  if (
    !g.nations[i]?.cities.length ||
    !g.nations[j]?.cities.length ||
    g.nations[j].war.includes(i)
  )
    return;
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
  b: Book = standard,
) {
  const h = g.heritage,
    x = h.works[key],
    terms = access(g, i, j);
  if (g.winner || !terms || !x || x.owner !== i || x.guest !== undefined)
    return false;
  const loan = other === "loan",
    gift = other === "return";
  if (!loan && !gift) {
    if (!terms.culturalExchange && !terms.commerce.some((l) => l.connected))
      return false;
    return completeArt(g, b, i, j, [key], [other], 0);
  }
  if (g.diplomacy.factions[g.nations[j].factionId].controller === "human")
    return false;
  const dest = placements(g, b, j, [key], [])?.[0];
  if (!dest || appraisal(g, i, j, [key], []).reason) return false;
  if (loan) {
    if (!terms.culturalExchange || !h.rules.exhibitions) return false;
    x.guest = j;
    x.until = g.turn + 10;
    metric(h, "loans");
  } else {
    if (!h.rules.trading || !g.commerce.rules.international || x.origin !== j)
      return false;
    x.owner = j;
    metric(h, "returns");
  }
  x.city = dest.city;
  x.building = dest.building;
  x.history.push(g.turn + " / " + (loan ? "Loan to " : "") + g.nations[j].name);
  record(g, g.nations[i].factionId, g.nations[j].factionId, "adjustment", {
    source: key + "-" + other + "-" + g.turn,
    context: { action: "Museum exchange" },
    delta: { trust: gift ? 6 : 2 },
  });
  notify(g, j, x.title + (loan ? " on exhibition" : " acquired"));
  notify(
    g,
    i,
    x.title + (loan ? " loaned to " : " returned to ") + g.nations[j].name,
  );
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
  const home = park
    ? undefined
    : n.cities.flatMap((c) =>
        venues(n, c)
          .filter(
            (v) =>
              operational(g, standard, n, c, v.id) &&
              accepts(v.type, { role: "Artifact", title: "" }) &&
              collection(g, c, v.id).length < v.capacity,
          )
          .map((v) => ({ city: c.at, building: v.id })),
      )[0];
  if (!park && !home) return false;
  if (!commit) return true;
  if (park) h.parks.push(j);
  else {
    site.dug = true;
    h.works["site" + j] = {
      ...home,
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
    if (!operational(g, b, n, c, v.id)) continue;
    const works = collection(g, c, v.id),
      label = theme(works, v.capacity);
    for (const x of works) {
      const [culture, tourism, faith] = returnsFor(x);
      if (faith) add(x.title, "Faith", faith);
      add(x.title, "Culture", culture);
      add(x.title, "Tourism", tourism + (x.guest !== undefined ? 4 : 0));
    }
    if (label) {
      add(label, "Culture", config.collection[0]);
      add(label, "Tourism", config.collection[1]);
    }
  }
  for (const id of c.built)
    if (b.by[id]?.kind === "Wonder" && operational(g, b, n, c, id))
      add(b.by[id].name, "Tourism", wonderTourism(era(b, n), b.by[id]));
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
export function visitorsFrom(
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  land: number[],
  tourism: number,
) {
  return (
    Math.max(0, tourism) * connection(g, land, c, b) * (0.5 + era(b, n) * 0.12)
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
  const visitors = visitorsFrom(g, b, n, c, land, y.Tourism);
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
    0,
    0,
    y.Science / 9,
    y.Production / 16,
    y.Gold / 13,
    0,
    y.Culture / 10,
    y.Culture / 12,
    y.Culture / 14,
    0.25,
    y.Influence / 5,
  ];
  const specialists = workforce(c, b, g).jobs;
  roles.forEach((role, k) => {
    const rate =
      role === "General" || role === "Prophet"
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
    if (
      role === "Admiral" &&
      (!c.built.includes("D8") || !operational(g, b, n, c, "D8"))
    )
      return;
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
  if (g.heritage.mapped)
    for (const [id, a] of Object.entries(g.heritage.hall)) {
      if (
        a.left &&
        !g.nations[a.owner]?.units.some((u) => u.person === id) &&
        !g.nations.some((n) => n.captives.some((p) => p.unit.person === id))
      ) {
        if (a.left > 3) throw Error("Invalid charges");
        while (a.left) {
          a.left--;
          a.history.push(g.turn + " / Lost");
        }
      }
    }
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
        continue;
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
      .filter((r) => r.eligible && !r.missing)
      .sort(
        (a, z) =>
          z.points - a.points ||
          ((a.i + g.turn) % g.nations.length) -
            ((z.i + g.turn) % g.nations.length),
      );
    for (const r of contenders) {
      const x =
        role === "Prophet" ? candidate(g, b, r.i, role).person : r.person;
      if (x) recruit(g, b, r.i, x.id);
    }
  }
  for (const [i, n] of g.nations.entries()) {
    if (n.minor || !n.cities.length) continue;
    const ai = i || pilot;
    if (ai || (h.rules.automation && h.auto.includes("Activate")))
      for (const u of [...n.units])
        if (u.journey) continue;
        else if (u.id === "U91") {
          if (ai) positionGeneral(w, g, b, n, u);
        } else if (u.person) guide(w, g, b, i, u, !!ai);
    if (ai || (h.rules.automation && h.auto.includes("Curate")))
      curate(g, i, b);
    if (ai && g.turn % 12 === i) {
      const spare = Object.entries(h.works).find(
        ([, x]) =>
          x.owner === i && x.city === undefined && x.guest === undefined,
      );
      if (spare)
        for (const [j, o] of g.nations.entries()) {
          if (i === j || !o.cities.length || o.minor) continue;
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
          if (!j && !pilot) {
            if (
              swap &&
              access(g, i, j)?.culturalExchange &&
              !appraisal(g, j, i, [swap[0]], [spare[0]]).reason &&
              offerArt(g, b, i, j, [spare[0]], [swap[0]], 0)
            )
              break;
            continue;
          }
          if (exchange(g, i, j, spare[0], swap?.[0] || "loan", b)) {
            curate(g, i, b);
            break;
          }
        }
    }
  }
}
export function seedCulture(w: World, g: Game, b: Book) {
  const h = g.heritage,
    s = w.heritageSetup;
  h.mapped = true;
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
      commission(g, b, i, x, c.at);
      if (
        x.role === "Prophet" &&
        (!capacity(g).reserved ||
          capacity(g).reserved > limit(g) ||
          n.units.filter((u) => u.id === "U96").length > 1)
      )
        throw Error("Invalid reservation");
    }
    for (const [key, id] of Object.entries(row.display)) {
      const [person] = key.split("-");
      const u = n.units.find((u) => u.person === person);
      if (
        !u ||
        !person.match(/^(Artist|Writer|Musician)/) ||
        key !== person + "-" + u.charges
      )
        throw Error("Invalid display " + key);
      u.at = location(b, c, id);
      if (!activate(w, g, b, i, person, c.at, id))
        throw Error("Invalid display " + key);
    }
  }
  for (const j of s.parks)
    if (!g.nations.some((n) => field(w, g, n, j, true, true)))
      throw Error("Invalid park");
}
export function validateCulture(w: World, g: Game, b: Book) {
  const seen = new Set<string>();
  for (const [i, n] of g.nations.entries())
    for (const p of n.captives) {
      const u = p.unit,
        d = b.by[u.id];
      if (
        !g.nations[p.from] ||
        p.from === i ||
        p.turn > g.turn ||
        u.hp <= 0 ||
        u.caravan ||
        u.mp ||
        d.kind !== "Unit" ||
        military(d) ||
        d.domain === "Faith"
      )
        throw Error("Invalid prisoner");
    }
  for (const [i, n] of g.nations.entries())
    for (const u of [
      ...n.units,
      ...g.nations.flatMap((o) =>
        o.captives.filter((p) => p.from === i).map((p) => p.unit),
      ),
    ])
      if (u.person) {
        const a = g.heritage.hall[u.person],
          x = people.find((x) => x.id === u.person);
        if (
          !x ||
          !a?.left ||
          a.owner !== i ||
          seen.has(u.person) ||
          unitId(x) !== u.id ||
          u.charges !== a.left
        )
          throw Error("Invalid historical unit");
        seen.add(u.person);
      }
  const h = g.heritage;
  for (const [key, a] of Object.entries(h.hall)) {
    const x = people.find((x) => x.id === key);
    if (
      !x ||
      !g.nations[a.owner] ||
      a.left + a.history.length !== (x.works.length || 1)
    )
      throw Error("Invalid recruitment");
    if (!h.mapped && a.left && !seen.has(key)) {
      const c = g.nations[a.owner].cities[0];
      if (c) spawn(g, b, a.owner, x, c.at);
      else
        while (a.left) {
          a.left--;
          a.history.push("Lost before migration");
        }
    }
  }
  const legacy = !h.mapped;
  h.mapped = true;
  for (const [key, x] of Object.entries(h.works)) {
    const n = g.nations[x.guest ?? x.owner],
      c = n?.cities.find((c) => c.at === x.city);
    const v = c && venues(n, c, true).find((v) => v.id === x.building);
    if (legacy && c && (!v || !accepts(v.type, x))) store(x);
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
          !accepts(v.type, x) ||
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

export function travel(
  w: World,
  g: Game,
  b: Book,
  i: number,
  u: Unit,
  targets: number[],
) {
  const n = g.nations[i];
  if (
    !n.units.includes(u) ||
    !u.mp ||
    !targets.length ||
    targets.includes(u.at)
  )
    return false;
  const previous = new Map([[u.at, -1]]),
    queue = [u.at],
    seen = new Set(n.seen);
  for (const at of queue) {
    for (const j of getNeighbors(w, w.tiles[at])) {
      if (
        previous.has(j) ||
        !seen.has(j) ||
        !openStep(w, g, b, n, { ...u, at }, j)
      )
        continue;
      previous.set(j, at);
      if (targets.includes(j)) {
        const path: number[] = [];
        for (let k = j; k !== u.at; k = previous.get(k)!) path.push(k);
        for (const step of path.reverse())
          if (!u.mp || !move(w, g, b, n, u, step)) break;
        return u.at !== queue[0];
      }
      queue.push(j);
    }
  }
  return false;
}
function guide(w: World, g: Game, b: Book, i: number, u: Unit, ai: boolean) {
  const sites = destinations(g, b, i, u.person, w);
  travel(
    w,
    g,
    b,
    i,
    u,
    sites.map((t) => t.j),
  );
  const target = sites.find((t) => t.j === u.at);
  if (!target) return;
  if (u.id === "U96") {
    if (ai) foundFaith(w, g, b, i, target.c.at, suggested(g, b, i));
  } else activate(w, g, b, i, u.person, target.c.at, target.k, target.title);
}

// Each candidate changes at most two venues. Score both, including lost themes.
export function gallery(w: World, g: Game, b: Book) {
  const n = g.nations[0],
    works = g.heritage.works;
  const mine = Object.keys(works).filter(
    (k) => (works[k].guest ?? works[k].owner) === 0,
  );
  const rooms = n.cities.flatMap((c) => {
    const factor =
      connection(g, territory(w, g, c), c, b) * (0.5 + era(b, n) * 0.12);
    return venues(n, c)
      .filter((v) => operational(g, b, n, c, v.id))
      .map((v) => ({
        ...v,
        at: c.at,
        name: c.name + " / " + b.by[v.id].name,
        factor,
        keys: mine.filter(
          (k) => works[k].city === c.at && works[k].building === v.id,
        ),
      }));
  });
  type Room = (typeof rooms)[number];
  function score(r: Room, keys: string[]) {
    const items = keys.map((k) => works[k]),
      label = theme(items, r.capacity);
    let culture = label ? config.collection[0] : 0,
      tourism = label ? config.collection[1] : 0;
    for (const x of items) {
      const [c, t] = returnsFor(x);
      culture += c;
      tourism += t + (x.guest !== undefined ? 4 : 0);
    }
    return { culture, tourism, visitors: tourism * r.factor, label };
  }
  const totals = { culture: 0, tourism: 0, visitors: 0 };
  const current = rooms.map((r) => {
    const s = score(r, r.keys);
    totals.culture += s.culture;
    totals.tourism += s.tourism;
    totals.visitors += s.visitors;
    return s;
  });
  function options(key: string) {
    const x = works[key],
      source = rooms.findIndex((r) => r.keys.includes(key)),
      from = rooms[source];
    function option(dest: number, swap?: string) {
      const to = rooms[dest];
      let culture = 0,
        tourism = 0,
        visitors = 0,
        label = "";
      for (const index of [source, dest]) {
        const r = rooms[index];
        if (!r) continue;
        const keys = r.keys.filter((k) => k !== key && k !== swap);
        if (index === dest) keys.push(key);
        else if (swap) keys.push(swap);
        const next = score(r, keys),
          prev = current[index];
        if (index === dest) label = next.label;
        culture += next.culture - prev.culture;
        tourism += next.tourism - prev.tourism;
        visitors += next.visitors - prev.visitors;
      }
      return {
        key,
        swap,
        at: to?.at,
        id: to?.id,
        culture,
        tourism,
        visitors: +visitors.toFixed(3),
        name:
          (to
            ? to.name + " (" + to.keys.length + "/" + to.capacity + ")"
            : "Storage") +
          (swap ? " / Swap with " + works[swap].title : "") +
          (label ? " / " + label : ""),
      };
    }
    const moves = x.city === undefined ? [] : [option(-1)];
    rooms.forEach((r, i) => {
      if (i === source || !accepts(r.type, x)) return;
      if (r.keys.length < r.capacity) moves.push(option(i));
      for (const k of r.keys)
        if (x.city === undefined || (from && accepts(from.type, works[k])))
          moves.push(option(i, k));
    });
    return moves.sort(
      (a, b) =>
        b.culture - a.culture ||
        b.visitors - a.visitors ||
        b.tourism - a.tourism,
    );
  }
  return { mine, totals, options };
}
type MoveWork = ReturnType<ReturnType<typeof gallery>["options"]>[number];
export function moveWork(g: Game, b: Book, { key, swap, at, id }: MoveWork) {
  const works = g.heritage.works,
    x = works[key],
    y = swap ? works[swap] : undefined;
  if (
    !x ||
    g.winner ||
    (x.guest ?? x.owner) !== 0 ||
    (swap &&
      (!y ||
        x === y ||
        at === undefined ||
        y.city !== at ||
        y.building !== id ||
        (y.guest ?? y.owner) !== 0))
  )
    return false;
  const old = x.city,
    building = x.building;
  if (y) store(y);
  if (!place(g, 0, key, at, id, b)) {
    if (y) {
      y.city = at;
      y.building = id;
    }
    return false;
  }
  if (y && !place(g, 0, swap!, old, building, b)) {
    store(x);
    if (old !== undefined) {
      x.city = old;
      x.building = building;
    }
    y.city = at;
    y.building = id;
    return false;
  }
  g.heritage.auto = g.heritage.auto.filter((k) => k !== "Curate");
  return true;
}
export function artPartners(g: Game) {
  return g.nations.flatMap((n, j) =>
    j && !n.minor && access(g, 0, j) ? [j] : [],
  );
}
export function artPrice(x: Work) {
  return 10 * returnsFor(x).reduce((sum, k) => sum + k, 0);
}
// Match restricted slots before flexible ones, reassigning earlier matches if needed.
// Both parties release their outgoing slots in the same hypothetical transaction.
function placements(
  g: Game,
  b: Book,
  i: number,
  incoming: string[],
  outgoing: string[],
) {
  const n = g.nations[i],
    works = g.heritage.works,
    leaving = new Set(outgoing.map((k) => works[k]));
  const slots = n.cities
    .flatMap((c) =>
      venues(n, c).flatMap((v) => {
        if (!operational(g, b, n, c, v.id) || !online(g, b, c, v.id)) return [];
        const used = collection(g, c, v.id).filter(
          (x) => !leaving.has(x),
        ).length;
        return Array.from({ length: Math.max(0, v.capacity - used) }, () => ({
          at: c.at,
          id: v.id,
          type: v.type,
        }));
      }),
    )
    .sort((a, z) => Number(a.type === "Any") - Number(z.type === "Any"));
  const assigned = new Map<number, string>();
  function match(k: string, visited: Set<number>): boolean {
    for (const [s, slot] of slots.entries()) {
      if (visited.has(s) || !accepts(slot.type, works[k])) continue;
      visited.add(s);
      const previous = assigned.get(s);
      if (previous === undefined || match(previous, visited)) {
        assigned.set(s, k);
        return true;
      }
    }
    return false;
  }
  if (incoming.some((k) => !match(k, new Set()))) return;
  return [...assigned].map(([s, k]) => ({
    k,
    owner: i,
    city: slots[s].at,
    building: slots[s].id,
  }));
}
function appraisal(
  g: Game,
  i: number,
  j: number,
  give: string[],
  take: string[],
) {
  const n = g.nations[j],
    a = n.factionId,
    z = g.nations[i].factionId,
    r = relation(g, a, z)!,
    v = r.views[a],
    p = n.profile;
  const works = g.heritage.works;
  const friend = agreements(g, a, z).some((t) =>
    ["culture", "alliance", "friendship"].includes(t.kind),
  );
  const trust =
    v.trust +
    v.opinion -
    v.grievances +
    (p.behavior.trust - p.behavior.caution) * 0.2 +
    (friend ? 22 : 0);
  const cultural = p.primary === "culture" || p.objective === "culture";
  const value = (k: string) => artPrice(works[k]);
  const sum = (keys: string[]) => keys.reduce((s, k) => s + value(k), 0);
  let limit = sum(give) - sum(take);
  if (["extreme", "hostile"].includes(attitude(r, a)) || trust < 10)
    return { limit, reason: "Relations are too hostile for cultural trade." };
  const reasons = new Set<string>();
  for (const k of take) {
    const x = works[k],
      native = x.origin === j;
    const rare =
      Object.values(works).filter((y) => genre(y) === genre(x)).length <= 2;
    const religious = sacred(x) || x.role === "Prophet";
    const city = n.cities.find((c) => c.at === x.city);
    const venue = city && venues(n, city).find((s) => s.id === x.building);
    const themed =
      venue && theme(collection(g, city!, venue.id), venue.capacity);
    if (native && religious)
      return {
        limit,
        reason: x.title + " is sacred national heritage and is not for sale.",
      };
    if (native && x.role === "Artifact" && rare)
      return {
        limit,
        reason: x.title + " is a protected historical artifact.",
      };
    if (themed && (cultural || trust < 55))
      return {
        limit,
        reason:
          "We will not break up our " +
          themed +
          " collection for " +
          x.title +
          ".",
      };
    if (
      cultural &&
      rare &&
      native &&
      !give.some((id) => works[id].role === x.role)
    )
      return {
        limit,
        reason:
          "Our cultural institutions will not release a rare national work without a comparable exchange.",
      };
    const premium = (label: string, amount: number) => {
      limit -= amount;
      reasons.add(label);
    };
    if (themed) premium("collection bonus", 40);
    if (rare) premium("rarity", 15);
    if (native) premium("historical origin", 10);
    if (religious) premium("religious importance", 30);
    if (cultural || x.city !== undefined)
      premium("tourism", returnsFor(x)[1] * (cultural ? 8 : 3));
  }
  if (!friend && trust < 55) {
    limit -= Math.ceil((sum(give) + sum(take)) * (0.05 + (55 - trust) / 300));
    reasons.add("limited trust");
  }
  // A useful reciprocal exchange has more value than the cash price alone.
  if (
    friend &&
    give.length &&
    take.length &&
    give.some(
      (k) =>
        !Object.values(works).some(
          (x) => x.owner === j && x.role === works[k].role,
        ),
    )
  )
    limit += 35;
  if (give.length && limit > 0) limit = Math.min(limit, Math.floor(n.gold));
  return {
    limit,
    reason: "",
    details: [...reasons].join(", ") || "relative value",
  };
}
export function artQuote(
  g: Game,
  j: number,
  give: string[],
  take: string[],
  b: Book = standard,
  offer?: number,
  i = 0,
  consent = false,
) {
  const h = g.heritage,
    n = g.nations[j],
    actor = g.nations[i],
    keys = [...give, ...take];
  const fail = (error: string, gold = 0, counter?: number) => ({
    error,
    gold,
    counter,
    slots: [] as { k: string; owner: number; city: number; building: string }[],
  });
  if (
    g.winner ||
    !actor ||
    !n ||
    actor.minor ||
    n.minor ||
    !h.rules.trading ||
    !g.commerce.rules.international ||
    !access(g, i, j)
  )
    return fail(
      "Requires diplomatic contact, international trade, museum trading and peace without an embargo.",
    );
  const valid = (owner: number) => (k: string) =>
    Object.hasOwn(h.works, k) &&
    h.works[k].owner === owner &&
    h.works[k].guest === undefined;
  if (
    !keys.length ||
    new Set(keys).size !== keys.length ||
    !give.every(valid(i)) ||
    !take.every(valid(j))
  )
    return fail("Choose available works on either side.");
  const fair = (list: string[]) =>
    list.reduce((s, k) => s + artPrice(h.works[k]), 0);
  const gold = offer ?? fair(give) - fair(take);
  if (!Number.isSafeInteger(gold) || Math.abs(gold) > 1000000)
    return fail("Enter a whole Gold amount up to 1,000,000.");
  const incoming = placements(g, b, i, take, give),
    outgoing = placements(g, b, j, give, take);
  if (!incoming || !outgoing)
    return fail(
      (!incoming ? actor : n).name +
        " needs compatible, operating exhibit slots.",
      gold,
    );
  if (g.diplomacy.factions[actor.factionId].controller === "ai") {
    const seller = appraisal(g, j, i, take, give);
    if (seller.reason || -gold > seller.limit)
      return fail(
        seller.reason || "The proposing museum withdrew these terms.",
        gold,
      );
  }
  if (!consent && g.diplomacy.factions[n.factionId].controller === "ai") {
    const verdict = appraisal(g, i, j, give, take);
    if (verdict.reason) return fail(verdict.reason, gold);
    if (gold > verdict.limit)
      return fail(
        "Counteroffer based on " + verdict.details + ".",
        gold,
        verdict.limit,
      );
  }
  if (
    !Number.isFinite(actor.gold) ||
    !Number.isFinite(n.gold) ||
    n.gold - gold < 0 ||
    actor.gold + gold < 0
  )
    return fail(
      (n.gold - gold < 0 ? n : actor).name + " needs more Gold.",
      gold,
    );
  return {
    gold,
    error: "",
    counter: undefined,
    slots: [...incoming, ...outgoing],
  };
}
function completeArt(
  g: Game,
  b: Book,
  i: number,
  j: number,
  give: string[],
  take: string[],
  offer?: number,
  accepted = false,
) {
  const human =
    g.diplomacy.factions[g.nations[j]?.factionId]?.controller === "human";
  const { gold, error, slots } = artQuote(
    g,
    j,
    give,
    take,
    b,
    offer,
    i,
    human && accepted,
  );
  if (error || (human && !accepted)) return false;
  const a = g.nations[i],
    n = g.nations[j];
  a.gold += gold;
  n.gold -= gold;
  for (const { k, owner, city, building } of slots) {
    const x = g.heritage.works[k];
    Object.assign(x, { owner, city, building });
    x.history.push(g.turn + " / Acquired by " + g.nations[owner].name);
  }
  metric(g.heritage, "swaps");
  record(g, a.factionId, n.factionId, "adjustment", {
    source: "art-" + g.turn + "-" + g.heritage.metrics.swaps,
    context: { action: "Great Works trade" },
    delta: { trust: 2 },
  });
  if (!i || !j)
    g.log.push(
      g.turn +
        " / Great Works exchanged with " +
        (i ? a : n).name +
        " / " +
        slots.map((s) => g.heritage.works[s.k].title).join(", ") +
        " / " +
        (i ? -gold : gold) +
        " Gold",
    );
  return true;
}
export function tradeArt(
  g: Game,
  b: Book,
  j: number,
  give: string[],
  take: string[],
  offer?: number,
) {
  return completeArt(g, b, 0, j, give, take, offer);
}
export function offerArt(
  g: Game,
  b: Book,
  i: number,
  j: number,
  give: string[],
  take: string[],
  gold: number,
) {
  const q = artQuote(g, j, give, take, b, gold, i);
  if (q.error) return false;
  if (g.diplomacy.factions[g.nations[j].factionId].controller === "ai")
    return completeArt(g, b, i, j, give, take, gold);
  const inbox = g.diplomacy.office.art;
  if (inbox[j] && inbox[j].turn + 6 > g.turn) return false;
  inbox[j] = {
    from: i,
    to: j,
    give: [...give],
    take: [...take],
    gold,
    turn: g.turn,
  };
  notify(
    g,
    j,
    g.nations[i].name + " proposed a Great Works trade. Respond in Diplomacy.",
  );
  return true;
}
export function answerArt(g: Game, b: Book, j: number, yes: boolean) {
  const x = g.diplomacy.office.art[j];
  if (
    !x ||
    x.to !== j ||
    g.diplomacy.factions[g.nations[j]?.factionId]?.controller !== "human"
  )
    return false;
  if (
    yes &&
    (x.turn + 6 <= g.turn ||
      !completeArt(g, b, x.from, j, x.give, x.take, x.gold, true))
  )
    return false;
  delete g.diplomacy.office.art[j];
  if (!yes && (!j || !x.from)) g.log.push("Great Works offer declined.");
  return true;
}
