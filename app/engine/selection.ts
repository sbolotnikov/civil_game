import { World, Tile } from "./model";
import { Point, pixel, nearest, index } from "./hex";
import { rotate } from "./catalog";
export function enclosure(w: World, path: Point[], rectangle: boolean) {
  if (path.length < 2) return [index(w, path[0])];
  const polygon = path.map((p) => pixel(nearest(w, path[0], p)));
  const a = polygon[0],
    b = polygon.at(-1)!;
  const result: number[] = [];
  for (const t of w.tiles) {
    const { x, y } = pixel(nearest(w, path[0], t));
    let inside = false;
    if (rectangle)
      inside = (x - a.x) * (x - b.x) <= 0 && (y - a.y) * (y - b.y) <= 0;
    else
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const p = polygon[i],
          q = polygon[j];
        if (
          p.y > y !== q.y > y &&
          x < ((q.x - p.x) * (y - p.y)) / (q.y - p.y) + p.x
        )
          inside = !inside;
      }
    if (inside) result.push(t.id);
  }
  return result;
}
export function pastePlan(
  w: World,
  clip: Tile[],
  anchor: Point,
  turn: number,
  mirror: boolean,
) {
  const origin = clip[0];
  return clip.map((t) => {
    const p = nearest(w, origin, t);
    const delta = rotate(
      { q: p.q - origin.q, r: p.r - origin.r },
      turn,
      mirror,
    );
    return {
      source: t,
      target:
        w.tiles[index(w, { q: anchor.q + delta.q, r: anchor.r + delta.r })],
    };
  });
}
