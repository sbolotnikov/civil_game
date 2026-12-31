import { canalRange } from "./wonderEffects";
import { findPath, getNeighbors, getTilesInRadius } from "../engine/hex";
import { peak, water, type World } from "../engine/model";
import { domain, type City, type Game, type Unit } from "./engine";
import type { Book } from "./rules";
import { agreements } from "./diplomacy";
import { authorized } from "./freight";
import { online, broken, roadAt } from "./condition";
import { travelCost } from "./routes";
import { movement, allowance } from "./tactics";
import cfg from "../../public/rules/caravans.json";

export const postKey = (i: number, j: number) => i + "-" + j;
export function network(w: World, g: Game, b: Book, i: number) {
  const n = g.nations[i],
    zones = new Map<number, number>(),
    closed = new Set<number>(),
    risk = new Map<number, number>(),
    visible = new Set<number>(),
    block = new Set<number>(),
    guards = new Set<number>();
  for (const x of [...n.units, ...n.cities]) {
    for (const j of getTilesInRadius(
      w,
      w.tiles[x.at],
      "id" in x
        ? (b.by[x.id].vision ?? 2) + Number(n.known.includes("T45"))
        : 3,
    ))
      visible.add(j);
    if ("id" in x && b.by[x.id].str) guards.add(x.at);
  }
  for (const [k, o] of g.nations.entries()) {
    if (k === i) continue;
    const war = n.war.includes(k),
      t = agreements(g, n.factionId, o.factionId);
    if (
      war ||
      t.some((x) => x.kind === "embargo") ||
      (!authorized(g, i, k) &&
        !t.some((x) =>
          ["trade", "access", "openBorders", "alliance"].includes(x.kind),
        ))
    )
      for (const c of o.cities)
        for (const j of domain(w, g, c)) {
          closed.add(j);
          zones.set(j, k);
        }
    if (war)
      for (const u of o.units) {
        const d = b.by[u.id];
        if (!visible.has(u.at) || !d.str) continue;
        for (const j of [u.at, ...getNeighbors(w, w.tiles[u.at])]) {
          risk.set(j, (risk.get(j) || 0) + cfg.threat);
          if (
            j === u.at ||
            (g.commerce.rules.blockades &&
              d.domain === "Sea" &&
              water(w.tiles[j]))
          )
            block.add(j);
        }
      }
  }
  const posts = g.nations.flatMap((o, k) =>
    authorized(g, i, k)
      ? o.cities.filter(
          (c) => (g.commerce.posts[postKey(i, c.at)] || 0) >= cfg.postsAfter,
        )
      : [],
  );
  const range =
    cfg.range +
    canalRange(g, b, n) +
    Object.entries(cfg.rangeTech).reduce(
      (v, [id, x]) => v + (n.known.includes(id) ? x : 0),
      0,
    ) +
    Math.min(cfg.maxPosts, posts.length) * cfg.postRange;
  // This cache belongs to a single planning pass. Never carry it across orders or turns.
  const paths = new Map<string, number[]>();
  return { paths, zones, closed, risk, guards, block, posts, range };
}

export function transport(
  w: World,
  g: Game,
  b: Book,
  i: number,
  u: Unit,
  from: City,
  to: City,
  start: number,
  goal: number,
  safe = false,
  net = network(w, g, b, i),
  retreat = false,
) {
  const n = g.nations[i],
    port = (c: City) => c.built.includes("D8") && online(g, b, c, "D8");
  const sail =
      n.known.includes(cfg.seaTech) &&
      ((retreat && water(w.tiles[start])) || (port(from) && port(to))),
    deep = n.known.includes(cfg.oceanTech);
  const unit = { ...u };
  const danger = (j: number) =>
    Math.max(
      0,
      (net.risk.get(j) || 0) +
        (broken(g, j, g.roads[j]) ? 1 : 0) -
        (net.guards.has(j) ? cfg.escort : 0),
    );
  const cost = (j: number, k: number) => {
    const t = w.tiles[j];
    if (
      (net.closed.has(j) &&
        !(
          retreat &&
          net.zones.has(start) &&
          net.zones.get(j) === net.zones.get(start) &&
          net.closed.has(k)
        )) ||
      net.block.has(j) ||
      (peak(t) && roadAt(g, j) !== "A5")
    )
      return Infinity;
    if (water(t))
      return sail && (t.terrain !== "Ocean" || deep) ? cfg.seaCost : Infinity;
    unit.at = k;
    return movement(w, g, b, unit, j).cost;
  };
  const cacheKey = [u.id, start, goal, safe, sail, deep, retreat].join("/");
  const cached = net.paths.get(cacheKey);
  const path =
    (cached?.length &&
    cached.every((j, i) => !i || Number.isFinite(cost(j, cached[i - 1])))
      ? cached
      : undefined) ??
    (start === goal
      ? [start]
      : findPath(
          w,
          start,
          goal,
          (j, k) => cost(j, k) + (safe ? danger(j) : 0),
          0.05,
        ));
  net.paths.set(cacheKey, path);
  let sea = 0,
    rail = 0,
    roads = 0,
    risk = 0,
    effort = 0,
    eta = 0,
    mp = 0;
  const steps: number[] = [];
  for (let z = 1; z < path.length; z++) {
    const j = path[z],
      k = path[z - 1],
      v = cost(j, k),
      road = travelCost(g, b, k, j);
    if (water(w.tiles[j])) sea++;
    else if (road <= 0.3) rail++;
    else if (isFinite(road)) roads++;
    if (mp + 1e-6 < v) {
      mp = allowance(b.by[u.id], n);
      eta++;
    }
    mp -= v;
    effort += v;
    steps.push(v);
    risk += danger(j);
  }
  const range = net.range + (u.id === "U6" ? cfg.extended : 0);
  const eff = Math.min(
    cfg.maxEfficiency,
    1 +
      (sea * cfg.seaBonus + rail * cfg.railBonus + roads * cfg.roadBonus) /
        Math.max(1, path.length - 1) +
      Math.min(net.posts.length, cfg.maxPosts) * cfg.postBonus,
  );
  const reason = !path.length
    ? !sail
      ? "No open land path. Sea routes need Shipbuilding and two working harbors."
      : !deep
        ? "No coastal path. Ocean Navigation required for deep water."
        : "No accessible path or blockade"
    : !retreat && effort > range
      ? "Beyond range (" + range + ")"
      : "";
  return {
    path,
    steps,
    reason,
    cost: effort,
    sea,
    rail,
    roads,
    risk,
    eta,
    eff,
    range,
  };
}
