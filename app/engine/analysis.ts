import {
  World,
  Tile,
  forest,
  peak,
  water,
  fresh,
  getMovementCost,
} from "./model";
import { score } from "./generate";
import { vertex } from "./drain";
import { index, dirs, getHexDistance, getConnectedRegion } from "./hex";
export function network(w: World) {
  const next = new Map<number, number>(),
    owner = new Map<number, number>(),
    sea = new Set<number>(),
    issues: { id: number; message: string }[] = [];
  const starts: Tile[] = [];
  for (const t of w.tiles) {
    if (t.start) starts.push(t);
    if (water(t)) for (let i = 0; i < 6; i++) sea.add(vertex(w, t, i));
    for (const [d, e] of Object.entries(t.edges)) {
      const [q, r] = dirs[+d];
      if (index(w, { q: t.q + q, r: t.r + r }) < 0)
        issues.push({ id: t.id, message: "Edge outside world" });
      if (!e.flow) continue;
      const a = vertex(w, t, +d + +e.reverse),
        b = vertex(w, t, +d + 1 - +e.reverse);
      if (next.has(a)) issues.push({ id: t.id, message: "River splits" });
      next.set(a, b);
      owner.set(a, t.id);
    }
  }
  const visited = new Map<number, number>(),
    active = new Set<number>();
  let longest = 0,
    count = 0;
  for (const v of next.keys()) {
    let a = v;
    active.clear();
    while (next.has(a) && !visited.has(a)) {
      if (active.has(a)) {
        issues.push({ id: owner.get(a)!, message: "River loop" });
        break;
      }
      active.add(a);
      a = next.get(a)!;
    }
    if (!next.has(a) && active.size) {
      count++;
      if (!sea.has(a))
        issues.push({
          id: owner.get([...active].at(-1)!)!,
          message: "River ends inland",
        });
    }
    let distance = visited.get(a) ?? 0;
    for (const i of [...active].reverse()) visited.set(i, ++distance);
    longest = Math.max(longest, distance);
  }
  for (const t of starts)
    if (starts.some((b) => b.id < t.id && getHexDistance(w, t, b) < 3))
      issues.push({ id: t.id, message: "Starts too close" });
  return { issues, count, longest, starts };
}
export function statistics(w: World) {
  const tiles = w.tiles,
    n = tiles.length,
    land = tiles.filter((t) => !water(t)).length;
  const { longest, count, starts } = network(w);
  const seen = new Set<number>();
  let lakes = 0,
    islands = 0,
    continents = 0,
    largest = 0;
  for (const t of tiles)
    if (!seen.has(t.id)) {
      const wet = water(t),
        area = getConnectedRegion(w, t.id, (i) => water(tiles[i]) === wet);
      for (const i of area) seen.add(i);
      if (wet) {
        if (t.terrain === "Lake") lakes++;
      } else {
        largest = Math.max(largest, area.length);
        if (area.length >= n * 0.03) continents++;
        else islands++;
      }
    }
  const mean = (k: "elevation" | "temperature" | "rainfall") =>
    (tiles.reduce((a, b) => a + b[k], 0) / n).toFixed(2);
  const pct = (f: (t: Tile) => boolean) =>
    Math.round((100 * tiles.filter(f).length) / n) + "%";
  return [
    n + " tiles",
    land + " land",
    n - land + " water",
    continents + " continents",
    islands + " islands",
    largest + " largest landmass",
    lakes + " lakes",
    count + " river outlets",
    longest + " longest river (edges)",
    pct(peak) + " mountains",
    pct(forest) + " forest",
    mean("temperature") + " °C average",
    mean("rainfall") + " mm average",
    mean("elevation") + " mean elevation",
    pct((t) => isFinite(getMovementCost(t))) + " passable",
    pct((t) => fresh(w, t)) + " freshwater",
    ...starts.map((t) => t.start + " · " + score(w, t) + "/100"),
  ];
}
