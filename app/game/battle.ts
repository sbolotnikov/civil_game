import { World, water, peak, forest } from "../engine/model";
import { getHexDistance, getNeighbors } from "../engine/hex";
import type { Game, Nation, Unit } from "./engine";
import type { Book, Def } from "./rules";
import config from "../../public/rules/combat.json";
import { say } from "./text";
export const military = (d: Def) =>
  !!d.str && ["Land", "Sea", "Air"].includes(d.domain || "");
export function passable(w: World, n: Nation, d: Def, j: number) {
  const t = w.tiles[j];
  return (
    !!t &&
    (d.domain === "Air" ||
      (!peak(t) &&
        (d.domain === "Sea" ? water(t) : !water(t) || n.known.includes("T13"))))
  );
}
export function openStep(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  return (
    u.mp > 0 &&
    getHexDistance(w, w.tiles[u.at], w.tiles[j]) === 1 &&
    passable(w, n, b.by[u.id], j) &&
    !g.nations.some(
      (o) =>
        o !== n &&
        (o.units.some((x) => x.at === j) || o.cities.some((c) => c.at === j)),
    )
  );
}
export function preview(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  const d = b.by[u.id],
    tile = w.tiles[j];
  if (!tile || !military(d) || u.mp <= 0 || g.winner || !n.seen.includes(j))
    return;
  const distance = getHexDistance(w, w.tiles[u.at], tile);
  if (distance < 1 || distance > (d.range || 1)) return;
  const enemy = g.nations.find(
    (o, i) =>
      o.cities.length &&
      n.war.includes(i) &&
      (o.units.some((x) => x.at === j) || o.cities.some((x) => x.at === j)),
  );
  if (!enemy) return;
  const stack = enemy.units.filter((x) => x.at === j);
  const city = enemy.cities.find((x) => x.at === j);
  const defender =
    stack
      .filter((x) => military(b.by[x.id]))
      .sort((a, c) => (b.by[c.id].str || 0) - (b.by[a.id].str || 0))[0] ??
    (city ? undefined : stack[0]);
  const fort =
    city?.built.reduce(
      (s, id) => s + (config.walls[id as keyof typeof config.walls] || 0),
      0,
    ) || 0;
  const target = defender || city;
  if (!target) return;
  const hp = target.hp ?? 100;
  const holding = forest(tile) || tile.relief === "Hills";
  const power =
    (d.ranged || d.str || 1) *
    (1 + Math.min(100, u.xp) / config.training) *
    (0.5 + u.hp / 200);
  const armed = defender && military(b.by[defender.id]);
  const resistance =
    (defender
      ? armed
        ? b.by[defender.id].str!
        : config.civil
      : config.city + fort + (city?.pop || 1)) * (holding ? config.cover : 1);
  const damage = Math.min(
    hp,
    Math.max(1, Math.round(config.hit * Math.sqrt(power / resistance))),
  );
  const counter =
    distance > 1 || (defender && !armed)
      ? 0
      : Math.min(
          u.hp,
          Math.max(
            1,
            Math.round(config.counter * Math.sqrt(resistance / power)),
          ),
        );
  const capture =
    !defender && distance === 1 && d.domain === "Land" && u.hp > counter;
  return {
    enemy,
    defender,
    city,
    hp,
    holding,
    counter,
    damage: !defender && !capture ? Math.min(damage, hp - 1) : damage,
    name: defender ? b.by[defender.id].name : city!.name,
    capture,
  };
}
export function fight(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  const p = preview(w, g, b, n, u, j);
  if (!p) return false;
  const { enemy, defender, city, damage, counter, hp } = p;
  u.mp = 0;
  u.hp -= counter;
  u.xp += n.cards.includes("P16") ? 6 : 5;
  let outcome = "";
  if (defender) {
    defender.hp -= damage;
    if (defender.hp <= 0) {
      enemy.units.splice(enemy.units.indexOf(defender), 1);
      outcome = say("defeated", { name: p.name });
    }
  } else if (city) {
    city.hp = hp - damage;
    if (city.hp <= 0) {
      city.hp = config.occupation;
      city.queue = [];
      city.work = 0;
      enemy.cities.splice(enemy.cities.indexOf(city), 1);
      n.cities.push(city);
      u.at = j;
      enemy.units = enemy.units.filter(
        (x) => x.at !== j && enemy.cities.length,
      );
      outcome = say("captured", { name: city.name });
    }
  }
  if (u.hp <= 0) {
    n.units.splice(n.units.indexOf(u), 1);
    outcome += " " + say("defeated", { name: b.by[u.id].name });
  }
  g.log.push(
    say("result", {
      turn: g.turn,
      side: n.name,
      unit: b.by[u.id].name,
      target: p.name,
      damage,
      counter,
    }) +
      " " +
      outcome,
  );
  return true;
}
// Find the first accessible step toward a hostile settlement or visible army.
export function pursuit(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  const enemies = g.nations.filter(
    (o, i) => o.cities.length && n.war.includes(i),
  );
  const goals = new Set(
    enemies.flatMap((o) =>
      [...o.cities, ...o.units.filter((x) => n.seen.includes(x.at))].map(
        (x) => x.at,
      ),
    ),
  );
  const d = b.by[u.id],
    seen = new Set([u.at]),
    queue = [{ at: u.at, first: -1 }];
  for (let i = 0; i < queue.length; i++) {
    const { at, first } = queue[i];
    for (const j of getNeighbors(w, w.tiles[at])) {
      if (goals.has(j)) return first < 0 ? j : first;
      if (seen.has(j) || !passable(w, n, d, j)) continue;
      seen.add(j);
      queue.push({ at: j, first: first < 0 ? j : first });
    }
  }
  return -1;
}
