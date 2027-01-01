import { issue, territory, terraceFood } from "./engine";
import { spendCharge } from "./progression";
import { roadAt } from "./condition";
import { getNeighbors } from "../engine/hex";
import { peak, water, type World } from "../engine/model";
import type { Game, Nation, Unit } from "./engine";
import type { Book } from "./rules";
import { broken, keyOf } from "./condition";
import { consume, missing } from "./market";

import { mountainEngineer } from "./mountainAccess";
import { issueMarch } from "./reach";
import { getTilesInRadius, getHexDistance } from "../engine/hex";

// Prospecting never authorizes a transaction. Only tunnelSites checks the occupied cell.
function survey(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  const rail = b.by.A5;
  if (
    g.winner ||
    !rail ||
    rail.disabled ||
    !mountainEngineer(u.id) ||
    !n.units.includes(u) ||
    u.hp <= 0 ||
    (u.id === "U13" && u.charges <= 0)
  )
    return;
  const seen = new Set(n.seen),
    foreign = new Set(
      g.nations
        .filter((o) => o !== n)
        .flatMap((o) => [
          ...o.units.map((v) => v.at),
          ...o.cities.flatMap((c) => territory(w, g, c, true)),
        ]),
    );
  const reserved = new Set(
    g.nations.flatMap((o) =>
      o.cities.flatMap((c) => [
        ...Object.values(c.sites),
        ...Object.values(c.plans),
      ]),
    ),
  );
  const clear = (j: number) =>
    seen.has(j) &&
    !water(w.tiles[j]) &&
    !foreign.has(j) &&
    !reserved.has(j) &&
    !g.tiles[j] &&
    !w.tiles[j].wonder &&
    !g.heritage.parks.includes(j);
  const open = (j: number) => !peak(w.tiles[j]) || roadAt(g, j) === "A5";
  function passage(j: number) {
    // Require two distinct surveyed approaches, possibly through an unfinished ridge.
    const visited = new Set([j]),
      queue = [j],
      exits = new Set<number>();
    for (const k of queue)
      for (const i of getNeighbors(w, w.tiles[k])) {
        if (
          visited.has(i) ||
          !seen.has(i) ||
          water(w.tiles[i]) ||
          foreign.has(i)
        )
          continue;
        visited.add(i);
        if (open(i)) {
          exits.add(i);
          if (exits.size >= 2) return true;
        } else if (clear(i) && !w.tiles[i].resource && !g.roads[i])
          queue.push(i);
      }
    return false;
  }
  return (j: number) => {
    if (!peak(w.tiles[j]) || !clear(j)) return;
    const repair = g.roads[j] === "A5" && broken(g, j, "A5");
    if (!repair && (g.roads[j] || w.tiles[j].resource || !passage(j))) return;
    const cost = repair ? Math.ceil(rail.cost / 2) : rail.cost;
    const reason = !rail.requires.every((k) => n.known.includes(k))
      ? "Requires Railroads."
      : u.mp <= 0
        ? "Wait for movement to refresh."
        : n.gold < cost
          ? "Insufficient gold."
          : !repair && missing(n, rail).length
            ? "Missing railway materials."
            : "";
    return { j, cost, repair, reason, locked: !!reason };
  };
}
export function tunnelSites(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  if (!peak(w.tiles[u.at])) return [];
  const site = survey(w, g, b, n, u)?.(u.at);
  return site ? [site] : [];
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
  if (u.id === "U13") spendCharge(n, u);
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
  if (!u.mp || (!mountainEngineer(u.id) && u.id !== "U2" && u.id !== "U3"))
    return false;
  const inspect =
    mountainEngineer(u.id) &&
    b.by.A5?.requires.every((k) => n.known.includes(k))
      ? survey(w, g, b, n, u)
      : undefined;
  const best = alpineSites(w, g, b, n, u)
    .filter((x) => !x.locked)
    .sort((x, y) => y.bonus - x.bonus)[0];
  if (inspect) {
    const distance = (i: number, j: number) =>
      getHexDistance(w, w.tiles[i], w.tiles[j]);
    const seen = new Set(n.seen);
    const options = getTilesInRadius(w, w.tiles[u.at], 5)
      .flatMap((j) => {
        if (!seen.has(j) || !peak(w.tiles[j])) return [];
        const damaged = g.roads[j] === "A5" && broken(g, j, "A5");
        const approaches = getNeighbors(w, w.tiles[j]).filter(
          (i) =>
            seen.has(i) &&
            !water(w.tiles[i]) &&
            (!peak(w.tiles[i]) || roadAt(g, i) === "A5"),
        );
        if (!damaged && !approaches.length) return [];
        // Seek a shortcut across the ridge, not a branch into a mountain cul-de-sac.
        if (damaged) return [{ j, score: 100 - distance(u.at, j) }];
        if (g.roads[j] || g.tiles[j]) return [];
        let length = Infinity;
        for (const entry of approaches) {
          const queue = [j],
            visited = new Set(queue);
          for (const at of queue) {
            const depth = distance(entry, at);
            if (depth > 5 || depth >= length) continue;
            for (const k of getNeighbors(w, w.tiles[at])) {
              if (
                visited.has(k) ||
                !seen.has(k) ||
                distance(entry, k) !== depth + 1 ||
                water(w.tiles[k])
              )
                continue;
              visited.add(k);
              if (!peak(w.tiles[k]) || roadAt(g, k) === "A5") {
                length = depth;
                break;
              }
              if (
                !g.tiles[k] &&
                !g.roads[k] &&
                !w.tiles[k].resource &&
                !w.tiles[k].wonder &&
                !g.heritage.parks.includes(k)
              )
                queue.push(k);
            }
          }
        }
        if (!Number.isFinite(length)) return [];
        const linked = approaches.some((i) => roadAt(g, i));
        const score = 40 + (linked ? 18 : 0) - length * 3 - distance(u.at, j);
        return [{ j, score }];
      })
      .sort((a, b) => b.score - a.score);
    for (const { j, score } of options) {
      if (best && score < 50) break;
      const site = inspect(j);
      if (!site || site.locked) continue;
      if (j !== u.at && !issueMarch(w, g, b, n, u, j)) continue;
      if (u.at === j && u.mp > 0) return tunnel(w, g, b, n, u, j);
      return true;
    }
  }
  return !!best && alpineBuild(w, g, b, n, u, best.j, best.d.id);
}
