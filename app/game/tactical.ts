import air from "../../public/rules/aviation.json";
import { onStation, wing } from "./aviation";
import { getHexDistance, line } from "../engine/hex";
import { forest, peak, water, type World } from "../engine/model";
import type { Book, Def } from "./rules";
import type { Game, Nation, Unit } from "./engine";
import { fires, restricted, keep } from "./classes";
import { branch, difficult } from "./cavalry";
import { riverRoute } from "./tactics";
import cfg from "../../public/rules/tactical.json";

const generations = new Map(
  Object.entries(cfg.generations).flatMap(([name, ids], tier) =>
    ids.map((id) => ["U" + id, { name, tier }] as const),
  ),
);
export const weapons = (d: Def) => generations.get(d.id);
export const battery = (d: Def) =>
  d.domain === "Land" &&
  !!d.ranged &&
  ["ranged", "artillery"].includes(d.role || "");
export function superiority(newer: Def, older: Def) {
  const a = weapons(newer),
    b = weapons(older);
  if (!a || !b || a.tier <= b.tier || newer.domain !== older.domain) return 0;
  // Compare printed armaments, excluding health, terrain, and situational counters.
  const rating = (d: Def) => Math.max(d.str || 0, d.ranged || 0);
  const ratio = rating(newer) / rating(older);
  if (ratio < 1) return 0;
  return Math.min(
    cfg.maxGeneration,
    Math.max(
      0,
      Math.floor((100 + cfg.generationStep * (a.tier - b.tier)) / ratio - 100),
    ),
  );
}
function clearShot(w: World, from: number, to: number) {
  const source = w.tiles[from],
    target = w.tiles[to];
  return line(w, source, target)
    .slice(1, -1)
    .every((i) => {
      const t = w.tiles[i];
      return (
        t &&
        !peak(t) &&
        (source.relief === "Hills" || (!forest(t) && t.relief !== "Hills"))
      );
    });
}
export function tactics(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  enemy: Nation,
  j: number,
  defender: Unit | undefined,
  city: boolean,
) {
  const attacker = b.by[u.id],
    target = defender && b.by[defender.id],
    tile = w.tiles[j];
  const attack: { name: string; value: number }[] = [],
    defense: typeof attack = [],
    support: Unit[] = [];
  const fireContributions: number[] = [];
  const result = { attack, defense, support, fireContributions };
  if (target) {
    const advantage = superiority(attacker, target),
      resistance = superiority(target, attacker);
    if (advantage) attack.push({ name: "Weapon advantage", value: advantage });
    if (resistance)
      defense.push({ name: "Weapon advantage", value: resistance });
  }
  if (water(tile) || peak(tile) || (target && target.domain !== "Land"))
    return result;
  const distance = (v: Unit) => getHexDistance(w, w.tiles[v.at], tile);
  const ground = (v: Unit) =>
    v.hp > 0 &&
    v.stance !== "resting" &&
    b.by[v.id].domain === "Land" &&
    !!b.by[v.id].str &&
    !b.by[v.id].disabled &&
    !water(w.tiles[v.at]) &&
    !peak(w.tiles[v.at]) &&
    !restricted(b.by[v.id], w.tiles[v.at]);
  if (attacker.domain === "Land") {
    const plane = n.units.find(
      (v) =>
        wing(v.id) &&
        v.hp > 0 &&
        v.flight?.mission === "Ground support" &&
        v.supportTurn !== g.turn &&
        distance(v) <= (b.by[v.id].range ?? 0) &&
        onStation(w, g, n, v),
    );
    if (plane) {
      support.push(plane);
      fireContributions.push(air.support);
      attack.push({ name: "Air support", value: air.support });
    }
  }
  const guards = new Set(
    enemy.units
      .filter(
        (v) =>
          ground(v) &&
          distance(v) === 1 &&
          !fires(b.by[v.id]) &&
          !restricted(b.by[v.id], tile),
      )
      .map((v) => v.at),
  );
  if (guards.size)
    defense.push({
      name: "Defensive support",
      value: Math.min(cfg.maxDefense, guards.size * cfg.defense),
    });
  if (attacker.domain !== "Land" || water(w.tiles[u.at])) return result;
  const ready = (v: Unit) =>
    v !== u && ground(v) && v.mp > 0 && !v.struck && v.stance === "ready";
  const open = (v: Unit) =>
    !difficult(w.tiles[v.at]) &&
    !difficult(tile) &&
    riverRoute(w, v.at, j) !== "crossing";
  if (
    target &&
    defender &&
    !city &&
    !keep(enemy, j) &&
    u.stance === "ready" &&
    !fires(attacker) &&
    distance(u) === 1 &&
    defender.stance !== "fortified" &&
    !defender.promotions.includes("guard") &&
    (!branch(u.id) || open(u))
  ) {
    const directions = new Map<number, number>();
    for (const v of n.units) {
      const d = b.by[v.id];
      if (
        !ready(v) ||
        v.at === u.at ||
        distance(v) !== 1 ||
        fires(d) ||
        restricted(d, tile)
      )
        continue;
      const mounted = branch(u.id) ? attacker : branch(v.id) ? d : undefined;
      if (
        mounted &&
        ((mounted.role === "mounted"
          ? target.role === "pike"
          : target.id === "U80") ||
          !open(v))
      )
        continue;
      directions.set(
        v.at,
        Math.max(
          directions.get(v.at) || 0,
          mounted ? cfg.mountedFlank : cfg.flank,
        ),
      );
    }
    const value = Math.min(
      cfg.maxFlank,
      [...directions.values()].reduce((a, z) => a + z, 0),
    );
    if (value) attack.push({ name: "Coordinated flank", value });
  }
  const strength = (v: Unit) =>
    b.by[v.id].role === "artillery" ? cfg.artillery : cfg.ranged;
  const guns = n.units
    .filter(
      (v) =>
        battery(b.by[v.id]) &&
        ready(v) &&
        v.supportTurn !== g.turn &&
        distance(v) > 0 &&
        distance(v) <= (b.by[v.id].range || 1) &&
        clearShot(w, v.at, j),
    )
    .sort((a, z) => strength(z) - strength(a));
  let fire = 0;
  for (const v of guns) {
    if (fire >= cfg.maxFire) break;
    // Save a larger battery when a smaller one can fill the remaining allowance.
    if (
      strength(v) > cfg.maxFire - fire &&
      guns.some(
        (other) =>
          strength(other) === cfg.maxFire - fire && !support.includes(other),
      )
    )
      continue;
    support.push(v);
    fireContributions.push(Math.min(strength(v), cfg.maxFire - fire));
    fire += strength(v);
  }
  if (fire)
    attack.push({
      name: "Supporting fire",
      value: Math.min(cfg.maxFire, fire),
    });
  return result;
}
