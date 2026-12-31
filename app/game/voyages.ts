import type { Game, Nation, Unit } from "./engine";
import type { Book } from "./rules";
import { water, type World } from "../engine/model";
import { dirs, index } from "../engine/hex";
import config from "../../public/rules/exploration.json";

export type Voyage = {
  owner: string;
  at: number;
  sheet: number;
  track: Record<number, number>;
};
const first = "world:circumnavigation",
  space = "world:spaceflight";
export const atlas = (g: Game) => g.heritage.discoveries[space];
// Orbital cartography is separate from nation.seen (exploration and contacts).
export function geography(w: World, g: Game, n: Nation, j: number) {
  const t = w.tiles[j];
  if (!t || (!atlas(g) && !n.seen.includes(j))) return;
  return { terrain: t.terrain, relief: t.relief, biome: t.biome };
}
export const spacecraft = (id: string) => config.spacecraft.includes(id);
export function sailed(g: Game, n: Nation) {
  const ledger = g.heritage.discoveries;
  return (
    ledger[first]?.by === n.factionId || !!ledger[first + ":" + n.factionId]
  );
}
export function milestones(g: Game) {
  return Object.entries(g.heritage.discoveries)
    .filter(([k]) => k === space || k === first || k.startsWith(first + ":"))
    .map(([k, x]) => ({
      ...x,
      title:
        k === space
          ? "First spaceflight"
          : k === first
            ? "First circumnavigation"
            : "Circumnavigation",
    }))
    .sort((a, b) => b.turn - a.turn);
}
function celebrate(
  g: Game,
  n: Nation,
  key: string,
  title: string,
  reward: Record<string, number>,
) {
  const ledger = g.heritage.discoveries;
  if (g.winner || n.minor || ledger[key] || !g.nations.includes(n)) return;
  const text = Object.entries(reward)
    .map(([k, v]) => "+" + v + " " + k)
    .join(" / ");
  ledger[key] = { by: n.factionId, turn: g.turn, reward: text };
  for (const [k, v] of Object.entries(reward)) {
    if (k === "Gold") n.gold += v;
    else n.points[k] = (n.points[k] || 0) + v;
  }
  const me = g.nations[0];
  const known =
    n === me ||
    Object.values(g.diplomacy.pairs).some(
      (r) => r.views[me.factionId] && r.views[n.factionId],
    );
  g.log.push(
    "World history / Turn " +
      g.turn +
      " / " +
      title +
      " / " +
      (known ? n.name : "An unmet civilization") +
      " / " +
      text,
  );
}
export function launched(g: Game, n: Nation, id: string) {
  if (spacecraft(id) && !atlas(g))
    celebrate(
      g,
      n,
      space,
      "First spaceflight. Global terrain charts available to all civilizations",
      config.spaceflight,
    );
}
// Return the next copy of the cylindrical map. Crossing the seam changes
// the copy, but only revisiting a hex in another copy closes a world loop.
function leg(w: World, n: Nation, u: Unit, to: number) {
  const from = w.tiles[u.at],
    end = w.tiles[to];
  if (!w.wrapX || !from || !end || !water(from) || !water(end)) return;
  const dir = dirs.find(
    ([q, r]) => index(w, { q: from.q + q, r: from.r + r }) === to,
  );
  if (!dir) return;
  const prior = u.voyage;
  const voyage =
    prior?.at === u.at && prior.owner === n.factionId
      ? prior
      : { owner: n.factionId, at: u.at, sheet: 0, track: { [u.at]: 0 } };
  const sheet = voyage.sheet + (from.q + dir[0] - end.q) / w.width;
  const old = voyage.track[to];
  return {
    voyage,
    sheet,
    closes: old !== undefined && old !== sheet,
    visited: old !== undefined,
    east: dir[0] + dir[1] / 2,
  };
}
export function sail(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  to: number,
) {
  if (b.by[u.id].domain !== "Sea" || n.minor || u.hp <= 0 || sailed(g, n))
    return;
  const step = leg(w, n, u, to);
  if (!step) {
    u.voyage = undefined;
    return;
  }
  const { voyage, sheet, closes } = step;
  if (closes) {
    const pioneer = !g.heritage.discoveries[first];
    celebrate(
      g,
      n,
      pioneer ? first : first + ":" + n.factionId,
      pioneer ? "First circumnavigation" : "Circumnavigation",
      pioneer ? config.firstVoyage : config.laterVoyage,
    );
    for (const ship of n.units) ship.voyage = undefined;
    return;
  }
  voyage.at = to;
  voyage.sheet = sheet;
  voyage.track[to] = sheet;
  u.voyage = voyage;
}
export function course(w: World, n: Nation, u: Unit, j: number) {
  const s = leg(w, n, u, j);
  return !s ? 0 : s.closes ? 200 : s.east * 12 - (s.visited ? 15 : 0);
}
export function voyageHint(w: World, g: Game, n: Nation, u: Unit) {
  if (!w.wrapX) return "Circumnavigation requires a horizontally wrapping map.";
  if (sailed(g, n)) return "Circumnavigation completed.";
  const track = Object.keys(u.voyage?.track ?? { [u.at]: 0 }).map(Number);
  const span = new Set(track.map((j) => j % w.width)).size;
  return (
    "Longitudes visited " +
    span +
    " / " +
    w.width +
    ". Sail around the world and return to a hex on this ship's route."
  );
}
