import type { Unit } from "./engine";
import type { Def } from "./rules";
import { forest, water, type Tile } from "../engine/model";
import cfg from "../../public/rules/cavalry.json";
export const cavalry = cfg;
export const branch = (id: string) =>
  cfg.heavy.includes(id)
    ? "heavy"
    : cfg.light.includes(id)
      ? "light"
      : cfg.mobile.includes(id)
        ? "mobile"
        : undefined;
export const profileFor = (id: string) => {
  const type = branch(id);
  return type ? cfg.profiles[id === "U83" ? "chariot" : type] : undefined;
};
export const difficult = (t: Tile) =>
  forest(t) || t.relief === "Hills" || t.features.includes("Marsh");
export function cavalryGround(id: string, t: Tile) {
  const p = profileFor(id);
  if (!p || water(t)) return 0;
  return t.features.includes("Rainforest") || t.features.includes("Marsh")
    ? p.dense
    : forest(t)
      ? p.woods
      : t.relief === "Hills"
        ? p.hills
        : p.open;
}
export function mountedGuide(d: Def) {
  const k = branch(d.id),
    p = profileFor(d.id);
  if (!k || !p) return "";
  const role =
    k === "heavy"
      ? "Heavy cavalry / Shock +" +
        cfg.shock +
        "% with " +
        cfg.minimumMP +
        " MP against exposed troops on clear ground. Rivers, guards, forts and counters stop shock."
      : k === "light"
        ? "Light cavalry / Pursue convoys and raid for " +
          cfg.raidCost +
          " MP, then withdraw."
        : "Mobile ranged / Fire once for " +
          cfg.shotCost +
          " MP and retain up to " +
          cfg.withdraw +
          " MP for withdrawal.";
  return (
    role +
    " Open +" +
    p.open +
    "%, hills " +
    p.hills +
    "%, woods " +
    p.woods +
    "% (" +
    p.cost +
    " MP), supported flank +" +
    p.flank +
    "%, cities " +
    cfg.city +
    "%. " +
    (d.role === "mounted" ? "Beware pikes. " : "Mechanized successor. ") +
    "Field training offsets " +
    cfg.training +
    "% on rough approaches" +
    " / " +
    d.maintenance +
    " upkeep."
  );
}
export function mountedAttack(
  d: Def,
  u: Unit,
  from: Tile,
  to: Tile,
  city: boolean,
  crossing: boolean,
  protectedSite: boolean,
  supported: boolean,
  target?: Unit,
  enemy?: Def,
) {
  const k = branch(d.id),
    p = profileFor(d.id),
    mods: { name: string; value: number }[] = [];
  if (!k || !p) return mods;
  const rough = difficult(from) || difficult(to);

  if (rough && u.promotions.includes("field"))
    mods.push({ name: "Rough ground training", value: cfg.training });
  if (city) mods.push({ name: "City assault", value: cfg.city });
  if (k === "mobile" && enemy?.role === "armor")
    mods.push({ name: "Armored target", value: cfg.armorResistance });
  if (k === "light" && target?.caravan)
    mods.push({ name: "Caravan interception", value: cfg.intercept });
  if (
    !target ||
    city ||
    protectedSite ||
    rough ||
    water(from) ||
    water(to) ||
    target.stance === "fortified" ||
    u.stance !== "ready" ||
    (!d.ranged && crossing)
  )
    return mods;
  const counter =
    d.role === "mounted" ? enemy?.role === "pike" : enemy?.id === "U80";
  if (counter || target.promotions.includes("guard")) return mods;
  if (k === "heavy" && u.mp >= cfg.minimumMP && enemy?.str)
    mods.push({ name: "Shock attack", value: cfg.shock });
  if (supported && u.mp >= 1)
    mods.push({ name: "Coordinated flank", value: p.flank });
  return mods;
}
export function withdrawal(u: Unit) {
  return branch(u.id) === "mobile"
    ? Math.max(0, Math.min(cfg.withdraw, u.mp - cfg.shotCost))
    : 0;
}
