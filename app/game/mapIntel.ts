import type { World } from "../engine/model";
import { getHexDistance } from "../engine/hex";
import {
  domain,
  reach,
  influence,
  jurisdiction,
  type Game,
  type Nation,
} from "./engine";
import { colors } from "./Colors";
import type { View } from "../engine/architecture";
export function flag(g: Game, n: Nation) {
  return (
    g.diplomacy.factions[n.factionId]?.color ??
    colors[g.nations.indexOf(n)] ??
    "#b9c7cf"
  );
}
// Equal-distance overlapping claims are contested. The simulation still resolves control by city ID.
export function control(w: World, g: Game, j: number, visible: Set<number>) {
  const row = jurisdiction(w, g)(j);
  const live = visible.has(j) || row?.n === g.nations[0];
  if (!live) return { status: "Last surveyed", row: undefined };
  if (!row) return { status: "Unclaimed", row };
  const { n, c } = row,
    d = getHexDistance(w, w.tiles[j], w.tiles[c.at]);
  const contested =
    d > 0 &&
    d <= row.range &&
    g.nations.some(
      (o, i) =>
        o !== n &&
        o.cities.some(
          (x) =>
            (!i || visible.has(x.at)) &&
            d <= (o.minor ? reach(g, x) : influence(x)) &&
            getHexDistance(w, w.tiles[j], w.tiles[x.at]) === d,
        ),
    );
  return {
    row,
    status: contested
      ? "Contested"
      : n === g.nations[0]
        ? "Friendly"
        : n.minor
          ? "Independent"
          : "Foreign",
  };
}
export function political(
  w: World,
  g: Game,
  visible: Set<number>,
  views: Map<number, View>,
) {
  const land = new Map<
      number,
      { color: string; city: Nation["cities"][number] }
    >(),
    cities = new Map<number, string>();
  const player = g.nations[0],
    home = flag(g, player);
  for (const city of player.cities)
    for (const j of domain(w, g, city)) land.set(j, { color: home, city });
  const holder = jurisdiction(w, g);
  for (const j of visible) {
    const row = holder(j);
    if (row) land.set(j, { color: flag(g, row.n), city: row.c });
  }
  for (const [j, v] of views)
    if (v.type === "city" || v.type === "settlement") cities.set(j, v.flag);
  return { land, cities };
}
