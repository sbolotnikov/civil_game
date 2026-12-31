import type { Journey } from "../engine/commerce";
import { online, roadAt } from "./condition";
import { water, peak, type World } from "../engine/model";
import { getNeighbors, findPath } from "../engine/hex";
import type { Lane } from "../engine/commerce";
import { domain, type Game, type Nation } from "./engine";
import type { Book } from "./rules";
import { travelCost } from "./routes";
import { agreements, relation, active } from "./diplomacy";
export const corridor = (a: number, b: number) =>
  Math.min(a, b) + "-" + Math.max(a, b);
export function authorized(g: Game, a: number, b: number) {
  const n = g.nations[a],
    o = g.nations[b];
  if (
    !n?.cities.length ||
    !o?.cities.length ||
    !active(g.diplomacy.factions[n.factionId]) ||
    !active(g.diplomacy.factions[o.factionId])
  )
    return false;
  if (a === b) return true;
  const r = relation(g, n.factionId, o.factionId);
  return (
    g.commerce.rules.international &&
    r?.state === "peace" &&
    r.route &&
    n.routes.includes(b) &&
    o.routes.includes(a) &&
    !agreements(g, r.a, r.b).some((t) => t.kind === "embargo")
  );
}
import cfg from "../../public/rules/caravans.json";
export function sources(n: Nation, g: Game, b: Book) {
  const entries = [{ name: "Base", at: -1, count: cfg.baseSlots }];
  if (
    (n.profile.primary === "commerce" && !n.minor) ||
    n.minor?.school === "Commercial"
  )
    entries.push({ name: "Commerce", at: -1, count: cfg.specialist });
  if (n.gov === "G8")
    entries.push({ name: b.by.G8.name, at: -1, count: cfg.government });
  for (const c of n.cities)
    for (const [id, count] of Object.entries(cfg.slots))
      if (c.built.includes(id) && online(g, b, c, id))
        entries.push({ name: b.by[id].name, at: c.at, count });
  return entries;
}
export function facilities(n: Nation, g: Game, b: Book) {
  return sources(n, g, b).reduce((s, x) => s + x.count, 0) - cfg.baseSlots;
}
export function slotsFor(n: Nation, g: Game, b: Book) {
  return facilities(n, g, b) + cfg.baseSlots;
}
import { riverRoute } from "./tactics";
function freightCost(w: World, g: Game, b: Book, from: number, to: number) {
  const t = w.tiles[to],
    wet = water(t),
    road = travelCost(g, b, from, to),
    cross = Number(water(w.tiles[from]) !== wet) * 2;
  if (wet) return 0.8 + cross;
  const river = riverRoute(w, from, to);
  return (
    cross +
    Math.min(
      road,
      river === "bank"
        ? 0.85
        : (t.relief === "Hills" ? 2 : 1.5) + Number(river === "crossing"),
    )
  );
}
export function makeLane(
  w: World,
  g: Game,
  b: Book,
  a: number,
  c: number,
  start: number,
  end: number,
  old?: Lane,
  force = false,
): Lane {
  const n = g.nations[a],
    o = g.nations[c],
    cfg = g.commerce.rules;
  const forbidden = new Set<number>(),
    threat = new Set<number>(),
    naval = new Set<number>();
  for (const [i, f] of g.nations.entries()) {
    if (f === n || f === o || !f.cities.length) continue;
    const war = n.war.includes(i) || o.war.includes(i);
    if (
      war ||
      (cfg.logistics === "Advanced" &&
        [n, o].some(
          (v) =>
            !agreements(g, v.factionId, f.factionId).some((t) =>
              ["access", "openBorders", "trade", "alliance"].includes(t.kind),
            ),
        ))
    )
      for (const city of f.cities)
        for (const j of domain(w, g, city)) forbidden.add(j);
    if (war)
      for (const u of f.units) {
        const d = b.by[u.id];
        if (!d.str) continue;
        if (cfg.disruption) threat.add(u.at);
        if (cfg.blockades && d.domain === "Sea")
          for (const j of [u.at, ...getNeighbors(w, w.tiles[u.at])])
            if (water(w.tiles[j])) naval.add(j);
      }
  }
  const sail = [n, o].some(
    (m) =>
      m.known.includes("T13") ||
      m.cities.some((t) => t.built.includes("D8") && online(g, b, t, "D8")) ||
      m.minor?.school === "Maritime",
  );
  const refresh =
    force ||
    !old ||
    old.start !== start ||
    old.end !== end ||
    (!old.path.length && old.updated !== g.turn) ||
    (old.blocked && g.turn - old.updated >= 4) ||
    g.turn - old.updated >= 12 ||
    old.path.some(
      (j) =>
        forbidden.has(j) ||
        (peak(w.tiles[j]) && roadAt(g, j) !== "A5") ||
        (!sail && water(w.tiles[j])),
    );
  const path = refresh
    ? findPath(
        w,
        start,
        end,
        (j, i) =>
          forbidden.has(j) ||
          (peak(w.tiles[j]) && roadAt(g, j) !== "A5") ||
          (!sail && water(w.tiles[j]))
            ? Infinity
            : freightCost(w, g, b, i, j),
        0.05,
      )
    : old.path;
  let sea = 0,
    rail = 0,
    effort = 0;
  for (let i = 1; i < path.length; i++) {
    const j = path[i],
      wet = water(w.tiles[j]),
      speed = travelCost(g, b, path[i - 1], j);
    if (wet) sea++;
    else if (speed <= 0.3) rail++;
    effort += freightCost(w, g, b, path[i - 1], j);
  }
  const infra = facilities(n, g, b) + (n === o ? 0 : facilities(o, g, b));
  const mode = sea
    ? sea >= path.length - 2
      ? "Sea"
      : "Mixed"
    : rail && rail >= (path.length - 1) / 2
      ? "Rail"
      : "Land";
  const blocked = !path.length
    ? "No accessible path"
    : path.some((j) => naval.has(j))
      ? "Naval blockade"
      : path.some((j) => threat.has(j))
        ? "Hostile forces"
        : "";
  return {
    a,
    b: c,
    id: corridor(a, c),
    start,
    end,
    path,
    mode,
    blocked,
    capacity: Math.min(
      50,
      4 + infra + Math.floor(rail / 2) + Number(!!sea) * 3,
    ),
    cost:
      cfg.logistics === "Simplified"
        ? 0
        : Math.max(0, Math.ceil(effort / 12) - Math.floor(infra / 2)),
    delay:
      cfg.logistics === "Advanced"
        ? Math.max(1, Math.ceil(effort / (10 + infra)))
        : 0,
    used: old?.used ?? 0,
    updated: refresh ? g.turn : old.updated,
    assigned: old?.assigned ?? false,
  };
}
export function assignLane(
  w: World,
  g: Game,
  b: Book,
  a: number,
  c: number,
  start: number,
  end: number,
) {
  if (
    g.winner ||
    !authorized(g, a, c) ||
    start === end ||
    !g.nations[a].cities.some((x) => x.at === start) ||
    !g.nations[c].cities.some((x) => x.at === end)
  )
    return false;
  const lane = makeLane(w, g, b, a, c, start, end),
    old = g.commerce.routes.find((r) => r.id === lane.id);
  if (
    old &&
    g.commerce.cargo.some((s) => s.route === old.id && s.state === "Moving")
  )
    return false;
  lane.assigned = true;
  lane.used = old?.used ?? 0;
  if (old) Object.assign(old, lane);
  else g.commerce.routes.push(lane);
  return true;
}
export function refreshLanes(w: World, g: Game, b: Book, force = false) {
  const routes: Lane[] = [];
  for (const [a, n] of g.nations.entries())
    for (const c of [
      ...new Set([...n.routes, ...(n.cities.length > 1 ? [a] : [])]),
    ]) {
      if (c < a || !authorized(g, a, c)) continue;
      const o = g.nations[c],
        id = corridor(a, c),
        existing = g.commerce.routes.find((r) => r.id === id);
      const old =
        existing && existing.a !== a
          ? {
              ...existing,
              a,
              b: c,
              start: existing.end,
              end: existing.start,
              path: [...existing.path].reverse(),
            }
          : existing;
      const start = n.cities.find((t) => t.at === old?.start) ?? n.cities[0],
        end =
          o.cities.find((t) => t.at === old?.end && t !== start) ??
          o.cities.find((t) => t !== start)!;
      if (!end) continue;
      routes.push(makeLane(w, g, b, a, c, start.at, end.at, old, force));
    }
  g.commerce.routes = routes;
}

export function earning(g: Game, b: Book, j: Journey) {
  if (
    !j.processed ||
    j.recall ||
    j.reason ||
    !["Assigned", "Outbound", "Returning"].includes(j.status) ||
    !authorized(g, j.owner, j.partner)
  )
    return false;
  const n = g.nations[j.owner],
    o = g.nations[j.partner];
  if (
    n.war.includes(j.partner) ||
    !n.cities.some((x) => x.at === j.origin) ||
    !o.cities.some((x) => x.at === j.end)
  )
    return false;
  let remaining = slotsFor(n, g, b);
  for (const trip of g.commerce.journeys) {
    if (trip === j) return remaining > 0;
    if (
      trip.owner === j.owner &&
      !["Cancelled", "Completed", "Intercepted"].includes(trip.status)
    )
      remaining--;
  }
  return false;
}

export const cargoLimit = (u: { id: string }) =>
  cfg.cargo + (u.id === "U6" ? cfg.extraCargo : 0);
