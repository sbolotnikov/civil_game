import { getNeighbors, getHexDistance, getTilesInRadius } from "./hex";
import { getMovementCost, water, peak, type World, type Tile } from "./model";
import { definitions, meets, type Definition } from "./catalog";
import { canonical, commodity } from "./commodities";
import cfg from "../../public/rules/distribution.json";

export const modes = cfg.modes;
export const late = cfg.late;
export const groups = cfg.essentials;
export function access(w: World, at: number, budget = cfg.search) {
  // Integer-cost frontier. A wooded hill costs three, open ground costs one.
  const buckets: number[][] = Array.from({ length: budget + 1 }, () => []);
  const result = new Map<number, number>([[at, 0]]);
  buckets[0].push(at);
  for (let cost = 0; cost <= budget; cost++)
    for (const i of buckets[cost]) {
      if (result.get(i) !== cost) continue;
      for (const j of getNeighbors(w, w.tiles[i])) {
        const t = w.tiles[j],
          next = cost + getMovementCost(t);
        if (next > budget || next >= (result.get(j) ?? Infinity)) continue;
        result.set(j, next);
        buckets[next].push(j);
      }
    }
  return result;
}
export function landNetwork(w: World, starts: Tile[]) {
  const connected = new Set(starts.map((t) => t.id));
  for (const j of connected)
    for (const k of getNeighbors(w, w.tiles[j]))
      if (!connected.has(k) && isFinite(getMovementCost(w.tiles[k])))
        connected.add(k);
  return connected;
}
export function accessScore(w: World, t: Tile) {
  const distances = access(w, t.id),
    goods = new Set<string>();
  let open = 0;
  for (const [j, cost] of distances) {
    if (cost <= cfg.local) open++;
    if (j !== t.id && w.tiles[j].resource)
      goods.add(canonical(w.tiles[j].resource));
  }
  return (
    Math.min(10, open / 2) +
    Math.min(8, distances.size / 8) +
    Object.values(groups).filter((names) =>
      names.some((name) => goods.has(name)),
    ).length *
      4
  );
}
export function enrich(w: World, starts: Tile[], rand: () => number) {
  if (!w.abundance || w.template === 19 || !starts.length) return;
  const pool = new Map(
    definitions(w)
      .filter(
        (d) =>
          d.kind === "Resource" &&
          d.enabled &&
          d.weight &&
          commodity(d.name) &&
          (d.category === "Bonus" ? w.bonus : w.strategic),
      )
      .map((d) => [d.name, d]),
  );
  const free = (t: Tile) =>
    !t.resource &&
    !t.wonder &&
    !t.start &&
    !t.outpost &&
    !t.locks.includes("Resources") &&
    !water(t) &&
    !peak(t);
  const fits = (t: Tile, d: Definition) =>
    free(t) &&
    meets(t, d) &&
    !getTilesInRadius(w, t, Math.min(10, d.spacing)).some(
      (i) => canonical(w.tiles[i].resource) === d.name,
    );
  if (w.essential || w.template === 17 || w.balance === "Competitive") {
    for (const t of starts) {
      const reach = access(w, t.id);
      for (const [key, names] of Object.entries(groups)) {
        const basic = key === "food" || key === "construction";
        const radius = basic ? cfg.local : cfg.search;
        const options = names.flatMap((name) => pool.get(name) ?? []);
        const nearby = [...reach].filter(
          ([i, c]) => i !== t.id && c <= radius && !w.tiles[i].start,
        );
        if (
          nearby.some(([i]) => names.includes(canonical(w.tiles[i].resource)))
        )
          continue;
        const available = nearby.flatMap(([i, c]) =>
          options
            .filter((d) => fits(w.tiles[i], d))
            .map((d) => ({
              i,
              d,
              v:
                Math.abs(
                  c -
                    (basic
                      ? 2
                      : w.abundance >= 70
                        ? 4
                        : w.regional >= 80
                          ? 8
                          : 6),
                ) +
                rand() * 2,
            })),
        );
        available.sort((x, y) => x.v - y.v);
        const best = available[0];
        if (best) w.tiles[best.i].resource = best.d.name;
      }
    }
  }
  if (!w.strategic) return;
  const network = landNetwork(w, starts);
  const separation = Math.max(
    4,
    Math.floor(Math.min(w.width, w.height) * cfg.separation),
  );
  for (const name of late) {
    const d = pool.get(name);
    if (!d) continue;
    const placed: Tile[] = [];
    const distant = (t: Tile) =>
      placed.every((o) => getHexDistance(w, t, o) >= separation);
    for (const j of network) {
      const t = w.tiles[j];
      if (!t.start && !t.wonder && t.resource === name && distant(t))
        placed.push(t);
      if (placed.length >= cfg.regions) break;
    }
    while (placed.length < cfg.regions) {
      let best: Tile | undefined,
        score = -1;
      for (const j of network) {
        const t = w.tiles[j];
        if (
          !free(t) ||
          !distant(t) ||
          !meets(t, d) ||
          starts.some((s) => getHexDistance(w, s, t) < 3)
        )
          continue;
        const value = rand() + Number(!placed.some((p) => p.plate === t.plate));
        if (value > score && fits(t, d)) {
          best = t;
          score = value;
        }
      }
      if (!best) break;
      best.resource = name;
      placed.push(best);
    }
  }
}
