import { getNeighbors } from "../engine/hex";
import type { World } from "../engine/model";
import { openStep } from "./battle";
import { move, type Game, type Unit } from "./engine";
import type { Book } from "./rules";
import { movement } from "./tactics";
type Step = { from: number; cost: number; bank: boolean };
export type Destinations = Map<number, Step>;
export function reachable(
  w: World,
  g: Game,
  b: Book,
  u?: Unit,
  n = g.nations[0],
) {
  const result: Destinations = new Map();
  if (!u || g.winner || u.mp <= 0) return result;
  const seen = new Set(n.seen),
    frontier = new Set([u.at]);
  // Keep the cheapest arrival at each hex. Like move(), allow a final
  // expensive terrain step while any movement remains.
  while (frontier.size) {
    const at = [...frontier].reduce((a, j) =>
      (result.get(j)?.cost ?? 0) < (result.get(a)?.cost ?? 0) ? j : a,
    );
    frontier.delete(at);
    const spent = result.get(at)?.cost ?? 0,
      walker = { ...u, at, mp: u.mp - spent };
    for (const j of getNeighbors(w, w.tiles[at])) {
      if (j === u.at || !seen.has(j) || !openStep(w, g, b, n, walker, j))
        continue;
      const edge = movement(w, g, b, walker, j);
      const cost = Math.round((spent + edge.cost) * 100) / 100;
      if (cost >= (result.get(j)?.cost ?? Infinity)) continue;
      result.set(j, { from: at, cost, bank: edge.route === "bank" });
      if (cost < u.mp) frontier.add(j);
    }
  }
  return result;
}
export function itinerary(tiles: Destinations, end: number) {
  const path: number[] = [];
  for (let step = tiles.get(end); step; step = tiles.get(end)) {
    path.push(end);
    end = step.from;
  }
  return path.reverse();
}
export function march(
  w: World,
  g: Game,
  b: Book,
  u: Unit,
  path: number[],
  n = g.nations[0],
) {
  for (const j of path) {
    if (!openStep(w, g, b, n, u, j) || !move(w, g, b, n, u, j)) return false;
  }
  return path.length > 0;
}
