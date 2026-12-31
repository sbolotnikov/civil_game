import { getNeighbors } from "../engine/hex";
import { peak, water, type World } from "../engine/model";
import type { Game, Nation, Unit } from "./engine";
import type { Book } from "./rules";
import { broken, keyOf } from "./condition";
import { consume, missing } from "./market";

// A railway on a mountain represents a tunnel. Engineers work from the approach.
export function tunnelSites(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  const rail = b.by.A5;
  if (
    g.winner ||
    !rail ||
    rail.disabled ||
    u.id !== "U7" ||
    !n.units.includes(u) ||
    water(w.tiles[u.at]) ||
    !rail.requires.every((k) => n.known.includes(k))
  )
    return [];
  return getNeighbors(w, w.tiles[u.at]).flatMap((j) => {
    const t = w.tiles[j],
      repair = g.roads[j] === "A5" && broken(g, j, "A5");
    if (
      !peak(t) ||
      t.wonder ||
      g.heritage.parks.includes(j) ||
      !n.seen.includes(j) ||
      (g.roads[j] && !repair) ||
      g.nations.some((o) => o !== n && o.units.some((v) => v.at === j))
    )
      return [];
    const cost = repair ? Math.ceil(rail.cost / 2) : rail.cost;
    return [
      {
        j,
        cost,
        repair,
        locked:
          !u.mp || n.gold < cost || (!repair && !!missing(n, rail).length),
      },
    ];
  });
}
export function tunnel(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  const site = tunnelSites(w, g, b, n, u).find((x) => x.j === j);
  if (!site || site.locked || (!site.repair && !consume(n, b.by.A5)))
    return false;
  n.gold -= site.cost;
  g.roads[j] = "A5";
  delete g.damage[keyOf(j, "A5")];
  u.mp = 0;
  u.journey = undefined;
  return true;
}
