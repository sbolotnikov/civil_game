import { findPath, getNeighbors } from "../engine/hex";
import type { World } from "../engine/model";
import { openStep, stepRules } from "./battle";
import { walk, type Game, type Unit, type Nation } from "./engine";
import type { Book } from "./rules";
import { movement, allowance } from "./tactics";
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
  if (!u || g.winner || u.mp <= 0 || u.flight?.mission === "Reserve")
    return result;
  const check = stepRules(w, g, b, n, b.by[u.id]);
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
      if (j === u.at || !seen.has(j) || !openStep(w, g, b, n, walker, j, check))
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
    if (!walk(w, g, b, n, u, j)) return false;
    u.journey = undefined;
  }
  return path.length > 0;
}

export type PlannedRoute = {
  path: number[];
  turns: number;
  reason: string;
  stops: number[];
};
function blocked(reason: string): PlannedRoute {
  return { path: [], turns: 0, reason, stops: [] };
}
export function planRoute(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  to: number,
): PlannedRoute {
  if (g.winner || u.hp <= 0 || u.caravan)
    return blocked("Unit unavailable for movement.");
  if (u.flight?.mission === "Reserve")
    return blocked("Grounded until an aviation base is available.");
  if (u.at === to) return blocked("Already at the destination.");
  const seen = new Set(n.seen);
  if (!w.tiles[to] || !seen.has(to))
    return blocked("Explore the destination first.");
  const d = b.by[u.id],
    check = stepRules(w, g, b, n, d, true);
  const problem = check(u.at, to);
  if (problem) return blocked(problem);
  // Integer hundredths avoid rounding errors on rail. Pay at most the
  // remaining allowance on a final rough step, matching walk().
  const full = Math.round(allowance(d, n) * 100),
    first = Math.round(u.mp * 100);
  if (full <= 0) return blocked("This unit has no movement allowance.");
  const remaining = (spent: number) =>
    spent < first ? first - spent : full - ((spent - first) % full);
  const edge = (j: number, from: number, spent: number) => {
    if (!seen.has(j) || check(from, j)) return Infinity;
    const cost = Math.max(
      1,
      Math.round(100 * movement(w, g, b, { ...u, at: from }, j).cost),
    );
    const left = remaining(spent);
    if (u.struck && spent < first && cost > left)
      return left + Math.min(full, cost);
    return Math.min(cost, left);
  };
  const path = findPath(w, u.at, to, edge, 0).slice(1);
  if (!path.length)
    return blocked(
      "No safe route through explored tiles. Check borders, occupied passes and transport links.",
    );
  let spent = 0,
    from = u.at;
  const stops: number[] = [];
  for (const j of path) {
    const cost = edge(j, from, spent);
    if (
      spent === first ||
      (spent > first && (spent - first) % full === 0) ||
      cost > remaining(spent)
    )
      stops.push(from);
    spent += cost;
    from = j;
  }
  if (u.flight && 1 + stops.length > u.flight.left)
    return blocked("Flight endurance exceeded. Land at a closer base first.");
  return { path, turns: 1 + stops.length, reason: "", stops };
}

export function issueMarch(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  to: number,
) {
  if (
    !n.units.includes(u) ||
    g.winner ||
    u.caravan ||
    !n.seen.includes(to) ||
    u.at === to
  )
    return false;
  const route = planRoute(w, g, b, n, u, to);
  if (route.reason) return false;
  u.journey = { to, paused: "" };
  u.stance = "ready";
  advanceOrder(w, g, b, n, u, route);
  return true;
}
function advanceOrder(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  route: PlannedRoute,
) {
  const order = u.journey;
  if (!order) return;
  function pause(reason: string) {
    if (!order) return;
    if (order.paused !== reason && n === g.nations[0])
      g.log.push(b.by[u.id].name + " to #" + order.to + " paused. " + reason);
    order.paused = reason;
  }
  if (route.reason) {
    pause(route.reason);
    return;
  }
  order.paused = "";
  for (const j of route.path) {
    if (!u.mp || (u.struck && movement(w, g, b, u, j).cost > u.mp + 1e-8))
      break;
    const reason = stepRules(w, g, b, n, b.by[u.id], true)(u.at, j);
    if (reason || !walk(w, g, b, n, u, j)) {
      pause(reason || "Next step blocked.");
      return;
    }
  }
  if (u.at === order.to) {
    u.journey = undefined;
    if (n === g.nations[0])
      g.log.push(b.by[u.id].name + " arrived at #" + u.at);
  }
}
export function continueOrders(w: World, g: Game, b: Book, n: Nation) {
  if (g.winner || !n.cities.length) return;
  for (const u of n.units) {
    if (!u.journey || u.journey.paused) continue;
    if (u.at === u.journey.to || u.caravan || u.stance !== "ready") {
      u.journey = undefined;
      continue;
    }
    advanceOrder(w, g, b, n, u, planRoute(w, g, b, n, u, u.journey.to));
  }
}
