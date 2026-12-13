export type Point = { q: number; r: number };
export type Grid = { width: number; height: number; wrapX: boolean };
export const mod = (x: number, n: number) => ((x % n) + n) % n;
export const offset = ({ q, r }: Point) => q + Math.floor(r / 2);
export const axial = (x: number, r: number) => ({
  q: x - Math.floor(r / 2),
  r,
});
export const cube = ({ q, r }: Point) => ({ q, r, s: -q - r });
export function index(g: Grid, p: Point) {
  const x = g.wrapX ? mod(offset(p), g.width) : offset(p);
  return x < 0 || x >= g.width || p.r < 0 || p.r >= g.height
    ? -1
    : p.r * g.width + x;
}
export const pixel = ({ q, r }: Point) => ({
  x: (q + r / 2) * Math.sqrt(3),
  y: r * 1.5,
});
export function round(q: number, r: number) {
  let a = Math.round(q),
    b = Math.round(r),
    c = Math.round(-q - r);
  const x = Math.abs(a - q),
    y = Math.abs(b - r),
    z = Math.abs(c + q + r);
  if (x > y && x > z) a = -b - c;
  else if (y > z) b = -a - c;
  return { q: a, r: b };
}
export const fromPixel = (x: number, y: number) =>
  round(x / Math.sqrt(3) - y / 3, y / 1.5);
export const dirs = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
];
export const getNeighbors = (g: Grid, p: Point) =>
  dirs
    .map(([q, r]) => index(g, { q: p.q + q, r: p.r + r }))
    .filter((i) => i >= 0);
export function nearest(g: Grid, a: Point, b: Point) {
  return {
    ...b,
    q:
      b.q +
      (g.wrapX
        ? Math.round((a.q - b.q + (a.r - b.r) / 2) / g.width) * g.width
        : 0),
  };
}
export function getHexDistance(g: Grid, a: Point, b: Point) {
  const x = nearest(g, a, b).q - a.q,
    y = b.r - a.r;
  return Math.max(Math.abs(x), Math.abs(y), Math.abs(x + y));
}
export function line(g: Grid, a: Point, b: Point) {
  const n = getHexDistance(g, a, b),
    end = nearest(g, a, b);
  return Array.from({ length: n + 1 }, (_, i) =>
    index(
      g,
      round(
        a.q + ((end.q - a.q) * i) / (n || 1),
        a.r + ((end.r - a.r) * i) / (n || 1),
      ),
    ),
  );
}
export function getTilesInRadius(g: Grid, p: Point, n: number, ring = false) {
  const ids = new Set<number>();
  for (let q = -n; q <= n; q++)
    for (let r = Math.max(-n, -q - n); r <= Math.min(n, -q + n); r++) {
      if (!ring || Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) === n)
        ids.add(index(g, { q: p.q + q, r: p.r + r }));
    }
  ids.delete(-1);
  return [...ids];
}
export function getConnectedRegion<T extends Grid & { tiles: Point[] }>(
  g: T,
  id: number,
  ok: (i: number) => boolean,
) {
  const seen = new Set<number>();
  if (ok(id)) seen.add(id);
  for (const i of seen)
    for (const j of getNeighbors(g, g.tiles[i]))
      if (!seen.has(j) && ok(j)) seen.add(j);
  return [...seen];
}
export function findPath(
  g: Grid & { tiles: Point[] },
  a: number,
  b: number,
  cost: (i: number) => number = () => 1,
) {
  const open = new Set([a]),
    d = new Map([[a, 0]]),
    prev = new Map<number, number>();
  const score = (i: number) =>
    d.get(i)! + getHexDistance(g, g.tiles[i], g.tiles[b]);
  while (open.size) {
    let i = [...open].reduce((x, y) => (score(x) < score(y) ? x : y));
    if (i === b) {
      const path = [i];
      while (i !== a) {
        i = prev.get(i)!;
        path.unshift(i);
      }
      return path;
    }
    open.delete(i);
    for (const j of getNeighbors(g, g.tiles[i])) {
      const v = d.get(i)! + cost(j);
      if (v < (d.get(j) ?? Infinity)) {
        d.set(j, v);
        prev.set(j, i);
        open.add(j);
      }
    }
  }
  return [];
}
