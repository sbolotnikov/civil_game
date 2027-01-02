import air from "../../public/rules/aviation.json";
import { mountainEngineer, climbCost } from "./mountainAccess";
import { roadAt } from "./condition";
import { peak } from "../engine/model";
import abilities from "../../public/rules/wonderAbilities.json";
import rules from "../../public/rules/classes.json";
import { profileFor, difficult } from "./cavalry";
import { travelCost } from "./routes";
import { dirs, index } from "../engine/hex";
import { edgeAt, water, forest, type World, type Tile } from "../engine/model";
import type { Game, Unit } from "./engine";
import type { Book, Def } from "./rules";
import config from "../../public/rules/combat.json";
import { say } from "./text";
export type Stance = "ready" | "fortified" | "resting";
export function riverRoute(w: World, from: number, to: number) {
  const a = w.tiles[from],
    z = w.tiles[to];
  if (water(a) || water(z)) return;
  const d = dirs.findIndex(
    ([q, r]) => index(w, { q: a.q + q, r: a.r + r }) === to,
  );
  if (d < 0) return;
  if (edgeAt(w, a, d)?.flow) return "crossing";
  // A continuous bank has two river segments meeting at one end of the shared side.
  for (const side of [-1, 1]) {
    if (
      edgeAt(w, a, (d + side + 6) % 6)?.flow &&
      edgeAt(w, z, (d + 3 - side) % 6)?.flow
    )
      return "bank";
  }
}
export function allowance(
  d: Def,
  n?: { cities: { built: string[] }[] },
): number {
  return (
    (air.range[d.id as keyof typeof air.range] ?? d.move ?? 2) +
    abilities.navalMovement *
      Number(
        d.domain === "Sea" && !!n?.cities.some((c) => c.built.includes("W7")),
      )
  );
}
export function movement(
  w: World,
  g: Game,
  b: Book,
  u: Unit,
  j: number,
): { cost: number; route: ReturnType<typeof riverRoute> } {
  const t = w.tiles[j],
    domain = b.by[u.id].domain;
  if (domain === "Air") return { cost: 1, route: undefined };
  const route = riverRoute(w, u.at, j);
  if (peak(t) && mountainEngineer(u.id) && roadAt(g, j) !== "A5")
    return { cost: climbCost, route };
  const cost = Math.min(
    travelCost(g, b, u.at, j),
    baseEntry(t, b.by[u.id]),
    route === "bank" ? config.riverMove : Infinity,
  );
  return { cost, route };
}
export function baseEntry(t: Tile, d: Def) {
  if (d.domain === "Air" || !difficult(t)) return 1;
  return (
    profileFor(d.id)?.cost ??
    (d.role === "recon" || d.id === "U8"
      ? 1
      : (rules.roughCost[d.role as keyof typeof rules.roughCost] ??
        rules.roughCost.default))
  );
}
export function terrain(t: Tile) {
  const cover = Math.round((config.cover - 1) * 100);
  return [
    ...(forest(t) ? [{ name: say("woodland"), value: cover }] : []),
    ...(t.relief === "Hills" ? [{ name: say("hills"), value: cover }] : []),
    ...(t.features.includes("Marsh")
      ? [{ name: say("marsh"), value: config.marsh }]
      : []),
  ];
}
export function percent(n: number) {
  return (n > 0 ? "+" : "") + n + "%";
}
export function describe(mods: ReturnType<typeof terrain>) {
  return (
    mods.map((m) => m.name + " " + percent(m.value)).join(" / ") ||
    say("noCover") + " 0%"
  );
}
export function replenish(u: Unit) {
  u.hp = Math.min(
    100,
    u.hp + (u.stance === "resting" ? config.rest : config.heal),
  );
  if (u.stance === "resting") u.stance = "ready";
}

export const skills = ["field", "assault", "guard"] as const;
export type Skill = (typeof skills)[number];
export const ranks = [
  "recruit",
  "trained",
  "veteran",
  "elite",
  "legend",
] as const;
export const level = (u: Unit) =>
  Math.max(
    0,
    Math.min(
      ranks.length - 1,
      config.ranks.filter((x) => x <= u.xp).length - 1,
    ),
  );
export const rank = (u: Unit) => say(ranks[level(u)]);
export const bonus = (u: Unit, s: Skill) =>
  u.promotions.filter((k) => k === s).length * config.specialty;
export function promote(u: Unit, s: Skill) {
  if (u.id === "U91" || u.promotions.length + Number(!!u.training) >= level(u))
    return false;
  u.promotions.push(s);
  return true;
}
export function walls(built: string[]) {
  return built.reduce(
    (total, id) => total + (config.walls[id as keyof typeof config.walls] || 0),
    0,
  );
}
