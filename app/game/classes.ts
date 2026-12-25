import { cavalryGround, profileFor, difficult, mountedGuide } from "./cavalry";
import type { Book, Def } from "./rules";
import type { Nation, Unit } from "./engine";
import { forest, water, type Tile } from "../engine/model";
import { walls } from "./tactics";
import cfg from "../../public/rules/classes.json";
import names from "../../public/locales/en/classes.json";
export const fires = (d: Def) => !!d.ranged || (d.range ?? 1) > 1;
export function blocked(d: Def) {
  return d.role === "coastal"
    ? ["Ocean"]
    : (cfg.blocked[d.role as keyof typeof cfg.blocked] ?? []);
}
export function restricted(d: Def, t: Tile) {
  return blocked(d).some(
    (x) => x === t.terrain || x === t.relief || t.features.includes(x),
  );
}
export function keep(n: Nation, j: number) {
  return n.cities.some(
    (c) => c.sites.D10 === j || (c.at === j && walls(c.built) > 0),
  );
}
export function classGuide(d: Def) {
  if (!d.role) return "";
  const guide = mountedGuide(d);
  if (guide) return guide + " Blocked: " + blocked(d).join(", ");
  const [name, hint] = names[d.role],
    limits = blocked(d);
  return [
    name,
    (hint + (d.id === "U80" ? " " + names.sentinel : "")).replace(
      /\{(\w+)\}/g,
      (_, k: keyof typeof cfg) => String(cfg[k]),
    ),
    fires(d) ? names.rangedNote : "",
    limits.length ? names.blocked + " / " + limits.join(", ") : "",
  ]
    .filter(Boolean)
    .join("  ");
}
export function line(b: Book, d: Def) {
  const result = [d];
  while (d.upgrade && b.by[d.upgrade] && !result.includes(b.by[d.upgrade])) {
    d = b.by[d.upgrade];
    result.push(d);
  }
  return result.map((a) => a.name).join(" → ");
}
export function ground(d: Def, t: Tile) {
  const r = d.role;
  if (r === "coastal" && t.terrain === "Coast")
    return [{ name: names.coastal[0], value: cfg.naval }];
  if (water(t)) return [];
  if (r === "recon" && forest(t))
    return [{ name: names.recon[0], value: cfg.woodland }];
  if (r !== "mounted" && r !== "armor") return [];
  const rough = difficult(t);
  const p = profileFor(d.id);
  if (p)
    return [
      { name: rough ? names.rough : names.open, value: cavalryGround(d.id, t) },
    ];
  return [
    {
      name: rough ? names.rough : names.open,
      value: rough
        ? cfg.roughMounted
        : r === "armor"
          ? cfg.openArmor
          : cfg.openMounted,
    },
  ];
}
export type Encounter = {
  keep: boolean;
  protected?: boolean;
  opponent?: Def;
  target?: Unit;
};
export function attackClass(
  d: Def,
  source: Tile,
  city: boolean,
  ctx?: Encounter,
) {
  const r = d.role,
    other = ctx?.opponent?.role,
    mods = ground(d, source);
  if (r === "artillery")
    mods.push({
      name: city ? names.siege : names.field,
      value: city ? cfg.artilleryCity : cfg.artilleryField,
    });
  if (r === "ranged" && ctx?.keep)
    mods.push({ name: names.keep, value: cfg.keep });
  if (
    r === "ranged" &&
    other === "melee" &&
    ctx?.target?.stance !== "fortified" &&
    !ctx?.protected
  )
    mods.push({ name: names.exposed, value: cfg.exposed });
  const value =
    d.id === "U80" && other === "armor"
      ? cfg.intercept
      : r === "recon" && other === "ranged"
        ? cfg.skirmish
        : r === "armor" && other === "melee" && mods.some((m) => m.value > 0)
          ? cfg.breakthrough
          : r === "pike" && other === "mounted"
            ? cfg.pike
            : r === "mounted" && !profileFor(d.id) && other === "artillery"
              ? cfg.flank
              : r === "melee" && (other === "ranged" || other === "artillery")
                ? cfg.infantry
                : r === "naval" && other === "coastal"
                  ? cfg.naval
                  : r === "air" && other === "armor"
                    ? cfg.air
                    : 0;
  if (value) mods.push({ name: names.match, value });
  return mods;
}
export function defenseClass(d: Def, t: Tile, attacker?: Def) {
  const mods = ground(d, t);
  if (d.id === "U80" && attacker?.role === "armor")
    mods.push({ name: names.match, value: cfg.intercept });
  if (d.role === "pike" && attacker?.role === "mounted")
    mods.push({ name: names.match, value: cfg.pike });
  return mods;
}
