import { World, water, Tile } from "./model";
import { dirs, index, mod } from "./hex";
// Integer corner lattice, in half hex widths and half radii
const X = [1, 1, 0, -1, -1, 0],
  Y = [-1, 1, 2, 1, -1, -2];
export function vertex(w: World, t: Tile, d: number) {
  const x = t.q * 2 + t.r + X[d % 6] + 1;
  return (
    (3 * t.r + 2 + Y[d % 6]) * (2 * w.width + 4) +
    (w.wrapX ? mod(x, 2 * w.width) : x)
  );
}
type Link = { to: number; t: Tile; d: number; reverse: boolean };
export function drainage(w: World, target?: number) {
  const adj = new Map<number, Link[]>(),
    height = new Map<number, number>(),
    sea = new Set<number>();
  for (const t of w.tiles)
    for (let d = 0; d < 3; d++) {
      const n = w.tiles[index(w, { q: t.q + dirs[d][0], r: t.r + dirs[d][1] })];
      if (!n) continue;
      const a = vertex(w, t, d),
        b = vertex(w, t, d + 1);
      for (const v of [a, b]) {
        if (!adj.has(v)) adj.set(v, []);
        height.set(v, Math.max(height.get(v) ?? 0, t.elevation, n.elevation));
        if (water(t) || water(n)) sea.add(v);
      }
      adj.get(a)!.push({ to: b, t, d, reverse: true });
      adj.get(b)!.push({ to: a, t, d, reverse: false });
    }
  const queue: [number, number][] = [];
  function push(v: number, h: number) {
    let i = queue.length;
    while (i && queue[(i - 1) >> 1][1] > h) {
      queue[i] = queue[(i - 1) >> 1];
      i = (i - 1) >> 1;
    }
    queue[i] = [v, h];
  }
  const seen = target === undefined ? sea : new Set([target]),
    down = new Map<number, Link>();
  for (const v of seen) push(v, 0);
  while (queue.length) {
    const [v, h] = queue[0],
      last = queue.pop()!;
    if (queue.length) {
      let i = 0;
      while (i * 2 + 1 < queue.length) {
        let j = i * 2 + 1;
        if (queue[j + 1]?.[1] < queue[j][1]) j++;
        if (queue[j][1] >= last[1]) break;
        queue[i] = queue[j];
        i = j;
      }
      queue[i] = last;
    }
    for (const e of adj.get(v) ?? [])
      if (!seen.has(e.to)) {
        seen.add(e.to);
        down.set(e.to, { ...e, to: v });
        push(e.to, Math.max(h + 0.0001, height.get(e.to)!));
      }
  }
  return (start: number) => {
    const route: Link[] = [];
    while (down.has(start)) {
      const e = down.get(start)!;
      route.push(e);
      start = e.to;
    }
    return route;
  };
}
export function calculateRiverRoute(w: World, t: Tile, end?: Tile) {
  return drainage(w, end && vertex(w, end, 0))(vertex(w, t, 0));
}
