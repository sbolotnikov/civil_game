import { roadAt } from "./condition";
import type { Game } from "./engine";
import type { Def, Book } from "./rules";
export function junction(g: Game, j: number) {
  return g.nations.some((n) => n.cities.some((c) => c.at === j));
}
export function link(g: Game, i: number, j: number) {
  const a = roadAt(g, i),
    b = roadAt(g, j);
  if (a && b) {
    if (junction(g, i)) return [b, b];
    if (junction(g, j)) return [a, a];
    return [a, b];
  }
  if (a && junction(g, j)) return [a, a];
  if (b && junction(g, i)) return [b, b];
}
export function travelCost(g: Game, b: Book, i: number, j: number) {
  const ends = link(g, i, j);
  return ends
    ? Math.max(...ends.map((id) => b.by[id]?.move || Infinity))
    : Infinity;
}
export function price(g: Game, b: Book, j: number, d: Def) {
  return d.kind === "Road"
    ? Math.max(0, d.cost - (b.by[g.roads[j]]?.cost ?? 0))
    : d.cost;
}
