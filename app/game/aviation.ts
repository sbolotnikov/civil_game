import cfg from "../../public/rules/aviation.json";
import { getHexDistance, getTilesInRadius } from "../engine/hex";
import type { World } from "../engine/model";
import {
  jurisdiction,
  territory,
  type Nation,
  type Game,
  type City,
  type Unit,
} from "./engine";
import { broken } from "./condition";
import type { Book } from "./rules";
import { agreements } from "./diplomacy";
import { reachable, itinerary, march } from "./reach";
import { restricted } from "./classes";

export type Flight = { base: number; left: number; mission: string };
export const range = (id: string) =>
  cfg.range[id as keyof typeof cfg.range] || 0;
export const wing = (id: string) => cfg.combat.includes(id);
const distance = (w: World, a: number, b: number) =>
  getHexDistance(w, w.tiles[a], w.tiles[b]);
export type Base = {
  at: number;
  city?: City;
  owner: Nation;
  slots: number;
  online: boolean;
  units: Unit[];
  name: string;
};
export function allied(g: Game, n: Nation, o: Nation) {
  return (
    n === o ||
    (!n.war.includes(g.nations.indexOf(o)) &&
      agreements(g, n.factionId, o.factionId).some(
        (t) => t.kind === "alliance",
      ))
  );
}
export function bases(w: World, g: Game, n: Nation) {
  const result: Base[] = [],
    holder = jurisdiction(w, g);
  const assigned = new Map<number, Unit[]>();
  for (const o of g.nations)
    for (const u of o.units)
      if (range(u.id)) {
        const j = u.flight?.base ?? u.at;
        if (!assigned.has(j)) assigned.set(j, []);
        assigned.get(j)!.push(u);
      }
  function add(at: number, owner: Nation, city?: City) {
    if (!allied(g, n, owner) || (owner !== n && !n.seen.includes(at))) return;
    const id = city ? "D17" : "I26";
    result.push({
      at,
      owner,
      city,
      units: assigned.get(at) ?? [],
      slots: city
        ? cfg.airport + Number(owner.known.includes(cfg.engineering))
        : cfg.strip,
      name: (city ? city.name + " Airport" : "Airstrip") + " #" + at,
      online:
        !broken(g, at, id) &&
        !g.nations.some(
          (o) =>
            o !== owner &&
            !allied(g, owner, o) &&
            o.units.some((v) => v.at === at && !range(v.id)),
        ),
    });
  }
  for (const o of g.nations)
    for (const c of o.cities)
      if (c.built.includes("D17") && c.sites.D17 != null)
        add(c.sites.D17, o, c);
  for (const [k, id] of Object.entries(g.tiles))
    if (id === "I26") {
      const owner = holder(+k)?.n;
      if (owner) add(+k, owner);
    }
  return result;
}
export function room(x: Base, u?: Unit) {
  return x.online && (x.units.length < x.slots || (!!u && x.units.includes(u)));
}
export function deployAir(w: World, g: Game, n: Nation, c: City) {
  const land = territory(w, g, c);
  return bases(w, g, n)
    .filter(
      (x) =>
        x.owner === n &&
        room(x) &&
        (x.city === c || (!x.city && land.includes(x.at))),
    )
    .sort((a, b) => Number(!!b.city) - Number(!!a.city))[0]?.at;
}
export function parked(j: number): Flight {
  return { base: j, left: 2, mission: "Based" };
}
export function migrateAir(w: World, g: Game, b: Book) {
  for (const n of g.nations) {
    const old = n.units.filter((u) => range(u.id) && !u.flight);
    for (const u of old) u.flight = { base: -1, left: 2, mission: "Reserve" };
    for (const u of old) {
      const x = bases(w, g, n)
        .filter((x) => x.owner === n && room(x))
        .sort((a, b) => distance(w, u.at, a.at) - distance(w, u.at, b.at))[0];
      u.journey = undefined;
      u.mp = Math.min(range(u.id), u.mp);
      if (x) {
        u.at = x.at;
        u.flight = parked(x.at);
      } else u.mp = 0;
      g.log.push(
        n.name +
          " / " +
          b.by[u.id].name +
          (x
            ? " assigned to " + x.name
            : " grounded in reserve. Build or repair an aviation base."),
      );
    }
  }
}
export function landed(w: World, g: Game, n: Nation, u: Unit) {
  if (!range(u.id)) return;
  const runway =
    g.tiles[u.at] === "I26" ||
    g.nations.some((o) => o.cities.some((c) => c.sites.D17 === u.at));
  const x = runway && bases(w, g, n).find((x) => x.at === u.at && room(x, u));
  if (x) u.flight = parked(x.at);
  else if (u.flight) u.flight.mission = "Airborne";
}
export function patrol(w: World, g: Game, n: Nation, j: number) {
  return n.war.some((i) =>
    g.nations[i]?.units.some(
      (v) =>
        wing(v.id) &&
        v.hp > 0 &&
        v.flight?.mission === "Intercept" &&
        distance(w, v.at, j) <= cfg.interceptRadius &&
        v.at === v.flight.base &&
        onStation(w, g, g.nations[i], v),
    ),
  );
}
export function onStation(w: World, g: Game, n: Nation, u: Unit) {
  return (
    !!u.flight &&
    u.at === u.flight.base &&
    bases(w, g, n).some((x) => x.online && x.at === u.at)
  );
}
export function mission(w: World, g: Game, n: Nation, u: Unit, mode: string) {
  if (
    g.winner ||
    !n.units.includes(u) ||
    !u.flight ||
    !u.mp ||
    u.struck ||
    !onStation(w, g, n, u)
  )
    return false;
  if (mode === "Recon") {
    const cells = getTilesInRadius(
      w,
      w.tiles[u.at],
      Math.ceil(range(u.id) / 2),
    );
    n.seen = [...new Set([...n.seen, ...cells])];
  } else if (!wing(u.id) || !["Intercept", "Ground support"].includes(mode))
    return false;
  u.flight.mission = mode;
  u.mp = 0;
  u.journey = undefined;
  return true;
}
export function landings(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  knownSteps?: ReturnType<typeof reachable>,
) {
  if (!u.flight || u.flight.mission === "Reserve" || !u.mp) return [];
  const list = bases(w, g, n).filter(
    (x) => x.at !== u.at && room(x, u) && distance(w, u.at, x.at) <= u.mp,
  );
  if (!list.length) return [];
  const steps = knownSteps ?? reachable(w, g, b, u, n);
  return list
    .filter((x) => steps.has(x.at))
    .map((x) => ({ ...x, path: itinerary(steps, x.at) }))
    .sort((a, b) => a.path.length - b.path.length);
}
export function returnBase(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  to?: number,
) {
  if (!n.units.includes(u) || g.winner) return false;
  const x = landings(w, g, b, n, u).find((x) => to == null || x.at === to);
  return !!x && march(w, g, b, u, x.path, n);
}
export function endFlights(w: World, g: Game, b: Book, n: Nation) {
  for (const u of [...n.units]) {
    if (!range(u.id) || !u.flight) continue;
    const f = u.flight;
    if (f.mission === "Reserve") {
      const x = bases(w, g, n).find((x) => x.owner === n && room(x));
      if (x) {
        u.at = x.at;
        u.flight = parked(x.at);
        g.log.push(n.name + " deployed reserve aircraft to " + x.name);
      }
      continue;
    }
    if (onStation(w, g, n, u)) {
      if (f.mission === "Air attack" || f.mission === "Recon")
        f.mission = "Based";
      continue;
    }
    const diverted = !bases(w, g, n).some((x) => x.online && x.at === f.base);
    const label = n.name + " / " + b.by[u.id].name;
    if ((diverted || f.left <= 1) && returnBase(w, g, b, n, u)) {
      g.log.push(
        label +
          " automatically landed at #" +
          u.at +
          (diverted ? " after loss of base." : " before endurance expired."),
      );
      continue;
    }
    if (diverted) f.base = -1;
    f.mission = "Return required";
    if (--f.left <= 0) {
      n.units.splice(n.units.indexOf(u), 1);
      g.log.push(
        label +
          " lost at #" +
          u.at +
          ". Endurance expired without a reachable operational base.",
      );
    } else
      g.log.push(
        label +
          " must land next turn." +
          (diverted ? " Original base unavailable." : ""),
      );
  }
}
export function liftRange(n: Nation) {
  return n.known.includes(cfg.global)
    ? Infinity
    : n.known.includes(cfg.engineering)
      ? cfg.extended
      : cfg.rangeLift;
}
export function lifts(g: Game, x: Base) {
  const used = g.airlifts[x.at];
  return x.online && x.city
    ? Math.max(
        0,
        cfg.lifts +
          Number(x.owner.known.includes(cfg.global)) -
          (used?.turn === g.turn ? used.count : 0),
      )
    : 0;
}
export function liftReason(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  x: Base,
  y: Base,
) {
  const d = b.by[u.id];
  if (
    g.winner ||
    !n.units.includes(u) ||
    !u.hp ||
    !u.mp ||
    u.caravan ||
    u.liftTurn === g.turn ||
    u.struck
  )
    return "No airlift action left";
  if (
    !x.city ||
    !y.city ||
    x.at === y.at ||
    ![x.at, x.city.at].includes(u.at) ||
    !x.online ||
    !y.online ||
    x.owner !== n ||
    !allied(g, n, y.owner)
  )
    return "Requires two accessible operational Airports";
  if (!lifts(g, x)) return "Departure capacity exhausted";
  if (d.domain !== "Civil" && d.domain !== "Land") return "Land units only";
  if (d.domain === "Land" && !cfg.light.includes(d.role || "")) {
    if (!cfg.heavy.includes(d.role || "")) return "Incompatible equipment";
    if (!n.known.includes(cfg.global))
      return "Heavy equipment requires Global Positioning";
  }
  if (distance(w, x.at, y.at) > liftRange(n)) return "Outside airlift range";
  if (
    restricted(d, w.tiles[y.at]) ||
    g.nations
      .flatMap((o) => o.units)
      .filter((v) => v.at === y.at && !range(v.id)).length >= cfg.stack
  )
    return "Destination unavailable or full";
  return "";
}
export function airlift(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  const list = bases(w, g, n),
    x = list.find(
      (x) => x.owner === n && x.city && (x.at === u.at || x.city.at === u.at),
    ),
    y = list.find((y) => y.at === j && y.city);
  if (!x || !y || liftReason(w, g, b, n, u, x, y)) return false;
  const old = g.airlifts[x.at];
  g.airlifts[x.at] = {
    turn: g.turn,
    count: (old?.turn === g.turn ? old.count : 0) + 1,
  };
  u.at = y.at;
  u.liftTurn = g.turn;
  u.mp = 0;
  u.journey = undefined;
  u.stance = "ready";
  g.log.push(n.name + " airlifted " + b.by[u.id].name + " to " + y.name);
  return true;
}

export function liftOptions(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  if (
    !n.cities.some(
      (c) => c.sites.D17 != null && (c.at === u.at || c.sites.D17 === u.at),
    )
  )
    return;
  const list = bases(w, g, n),
    x = list.find(
      (a) => a.owner === n && a.city && (a.at === u.at || a.city.at === u.at),
    );
  if (!x) return;
  return {
    x,
    options: list
      .filter((y) => y !== x && y.city)
      .map((y) => ({ y, reason: liftReason(w, g, b, n, u, x, y) })),
  };
}
export function aiLift(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  if (!n.war.length || b.by[u.id].domain !== "Land" || !u.mp) return false;
  const options = liftOptions(w, g, b, n, u);
  if (!options) return false;
  const threat = (x: Base) =>
    n.war
      .flatMap((i) => g.nations[i].units)
      .filter((v) => n.seen.includes(v.at) && distance(w, v.at, x.at) <= 5)
      .length;
  const here = threat(options.x);
  const target = options.options
    .filter((o) => !o.reason && o.y.owner === n && threat(o.y) > here)
    .sort((a, b) => threat(b.y) - threat(a.y))[0];
  return !!target && airlift(w, g, b, n, u, target.y.at);
}
