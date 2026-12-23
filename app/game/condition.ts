import type { City, Game } from "./engine";
import type { Book } from "./rules";
import cfg from "../../public/rules/damage.json";
export type Damage = { hp: number; mode: "pillaged" | "damaged" | "repairing" };
export const keyOf = (at: number, id: string) => at + ":" + id;
export const broken = (g: Game, at: number, id: string) =>
  !!id && !!g.damage?.[keyOf(at, id)];
export const roadAt = (g: Game, j: number) =>
  broken(g, j, g.roads[j]) ? undefined : g.roads[j];
export const improvementAt = (g: Game, j: number) =>
  broken(g, j, g.tiles[j]) ? "" : g.tiles[j];
export const walls = ["B18", "B19", "B20"];
export function districtOf(b: Book, c: City, id: string) {
  const name = b.by[id]?.district;
  return name
    ? Object.keys(c.sites).find((k) => b.by[k]?.name === name)
    : undefined;
}
export function location(b: Book, c: City, id: string) {
  return c.sites[id] ?? c.sites[districtOf(b, c, id) ?? ""] ?? c.at;
}
export function online(g: Game, b: Book, c: City, id: string) {
  if (!id || walls.includes(id) || !g.damage) return true;
  const parent = districtOf(b, c, id),
    at = c.sites[id] ?? c.sites[parent ?? ""] ?? c.at;
  return !broken(g, at, id) && (!parent || !broken(g, at, parent));
}
export const cityEffect = (hp: number, combat = false) =>
  combat || hp < cfg.fireBelow
    ? "fire"
    : hp < cfg.smokeBelow
      ? "smoke"
      : "clear";
export const speed = (g: Game, b: Book) => b.balance.speeds[g.speed]?.[0] || 1;
export const healing = (g: Game, b: Book) =>
  Math.max(1, Math.round(cfg.recovery / speed(g, b)));
export function siegeDamage(g: Game, b: Book, c: City, previous: number) {
  c.hitTurn = g.turn;
  if (previous >= cfg.collateralBelow && c.hp < cfg.collateralBelow) {
    const id = c.built.find(
      (id) =>
        b.by[id].kind === "Building" &&
        !walls.includes(id) &&
        id !== "B13" &&
        online(g, b, c, id),
    );
    if (id)
      g.damage[keyOf(location(b, c, id), id)] = {
        hp: cfg.collateralIntegrity,
        mode: "damaged",
      };
  }
}
