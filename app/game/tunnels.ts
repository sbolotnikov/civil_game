import { issue, territory, terraceFood } from "./engine";
import { spendCharge } from "./progression";
import { roadAt } from "./condition";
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
    !u.hp ||
    water(w.tiles[u.at]) ||
    (peak(w.tiles[u.at]) && roadAt(g, u.at) !== "A5") ||
    !rail.requires.every((k) => n.known.includes(k))
  )
    return [];
  const seen = new Set(n.seen);
  const foreign = new Set(
    g.nations
      .filter((o) => o !== n)
      .flatMap((o) => o.cities.flatMap((c) => territory(w, g, c, true))),
  );
  // Follow possible segments through the surveyed ridge to a distinct land exit.
  function hasExit(start: number) {
    const visited = new Set([u.at, start]),
      queue = [start];
    for (const at of queue)
      for (const k of getNeighbors(w, w.tiles[at])) {
        const tile = w.tiles[k];
        if (visited.has(k) || water(tile) || !seen.has(k)) continue;
        visited.add(k);
        if (!peak(tile) || roadAt(g, k) === "A5") return true;
        if (
          !foreign.has(k) &&
          !g.tiles[k] &&
          !g.roads[k] &&
          !tile.wonder &&
          !tile.resource &&
          !g.heritage.parks.includes(k)
        )
          queue.push(k);
      }
    return false;
  }
  return getNeighbors(w, w.tiles[u.at]).flatMap((j) => {
    const t = w.tiles[j],
      repair = g.roads[j] === "A5" && broken(g, j, "A5");
    if (
      !peak(t) ||
      foreign.has(j) ||
      water(t) ||
      g.tiles[j] ||
      (!repair && (t.resource || !hasExit(j))) ||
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

export function alpineSites(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  if (
    g.winner ||
    !u.hp ||
    !n.units.includes(u) ||
    water(w.tiles[u.at]) ||
    !(u.id === "U7" || (["U2", "U3"].includes(u.id) && u.charges > 0))
  )
    return [];
  const options = ["I11", "I19"]
    .map((id) => b.by[id])
    .filter(
      (d) => d && !d.disabled && d.requires.every((k) => n.known.includes(k)),
    );
  if (!options.length) return [];
  const near = getNeighbors(w, w.tiles[u.at]);
  return n.cities.flatMap((c) => {
    const land = territory(w, g, c, true);
    return near.flatMap((j) => {
      if (
        !land.includes(j) ||
        !n.seen.includes(j) ||
        (!peak(w.tiles[j]) && w.tiles[j].relief !== "Hills") ||
        g.nations.some((o) => o !== n && o.units.some((v) => v.at === j))
      )
        return [];
      return options
        .filter((d) => !issue(w, g, c, d, j, land, b))
        .map((d) => ({
          j,
          d,
          bonus: d.id === "I11" ? terraceFood(w, j) : 0,
          locked: !u.mp || n.gold < d.cost || !!missing(n, d).length,
        }));
    });
  });
}
export function alpineBuild(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
  id: string,
) {
  const site = alpineSites(w, g, b, n, u).find(
    (x) => x.j === j && x.d.id === id,
  );
  if (!site || site.locked || !consume(n, site.d)) return false;
  n.gold -= site.d.cost;
  g.tiles[j] = id;
  u.mp = 0;
  u.journey = undefined;
  if (u.id !== "U7") spendCharge(n, u);
  return true;
}
export function alpineAI(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  if (!["U2", "U3", "U7"].includes(u.id)) return false;
  const routes = tunnelSites(w, g, b, n, u).filter((s) => !s.locked);
  const urgent = routes.find(
    (s) =>
      s.repair ||
      getNeighbors(w, w.tiles[s.j]).some((k) => k !== u.at && roadAt(g, k)),
  );
  if (urgent) return tunnel(w, g, b, n, u, urgent.j);
  const best = alpineSites(w, g, b, n, u)
    .filter((x) => !x.locked)
    .sort((x, y) => y.bonus - x.bonus)[0];
  if (best) return alpineBuild(w, g, b, n, u, best.j, best.d.id);
  return (
    !!routes.length &&
    n.gold > 2 * routes[0].cost &&
    tunnel(w, g, b, n, u, routes[0].j)
  );
}
