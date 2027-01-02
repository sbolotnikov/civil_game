import { candidate, recruit } from "./heritage";
import { reachable, itinerary, march } from "./reach";
import { forest, water, type World } from "../engine/model";
import { getNeighbors, getHexDistance } from "../engine/hex";
import type { Book } from "./rules";
import type { Game, Nation, Unit } from "./engine";
import { military } from "./battle";
import { level, allowance, replenish } from "./tactics";
import cfg from "../../public/rules/formations.json";
export const commandRules = cfg;
export const terrainSkills = [
  "Hills",
  "Desert",
  "Arctic",
  "Woodland",
  "Coastal",
  "Urban",
] as const;
export const commands = ["Offensive", "Defensive", "Logistics"] as const;
export const threshold = (n: Nation) =>
  cfg.threshold + (n.points.Commands || 0) * cfg.increase;
export function commissionGeneral(g: Game, b: Book, n: Nation, at: number) {
  if (
    g.winner ||
    n.minor ||
    !g.nations.includes(n) ||
    !n.cities.some((c) => c.at === at) ||
    !(n.points.Leadership >= threshold(n)) ||
    !b.by.U91 ||
    b.by.U91.disabled
  )
    return false;
  const i = g.nations.indexOf(n),
    x = candidate(g, b, i, "General").person;
  return !!x && recruit(g, b, i, x.id, "points", at);
}
export function leadership(
  n: Nation,
  u: Unit,
  b: Book,
  victim?: Unit,
  captured = false,
) {
  if (n.minor || !military(b.by[u.id])) return;
  const strength = (x: Unit) =>
    Math.max(b.by[x.id].str || 0, b.by[x.id].ranged || 0);
  const ratio =
    victim && military(b.by[victim.id]) ? strength(victim) / strength(u) : 0;
  const gain = captured
    ? cfg.capture
    : ratio >= cfg.minRatio
      ? Math.round(cfg.victory * Math.min(1.5, ratio)) +
        Math.min(4, level(victim!))
      : 0;
  if (gain) {
    const key = b.by[u.id].domain === "Sea" ? "Naval" : "Leadership";
    n.points[key] = (n.points[key] || 0) + gain;
  }
}
export function train(n: Nation, u: Unit, choice: string, b: Book) {
  if (!n.units.includes(u) || u.training || u.promotions.length >= level(u))
    return false;
  if (
    u.id === "U91"
      ? !commands.some((k) => k === choice)
      : !military(b.by[u.id]) || !terrainSkills.some((k) => k === choice)
  )
    return false;
  u.training = choice;
  return true;
}
export function validateTraining(n: Nation) {
  for (const u of n.units) {
    if (u.training && u.promotions.length >= level(u))
      throw Error("Unavailable training");
    if (
      u.training &&
      !(u.id === "U91" ? commands : terrainSkills).some((k) => k === u.training)
    )
      throw Error("Invalid specialization");
  }
}

export const commandRadius = (general: Unit) =>
  cfg.radius + (general.training === "Logistics" ? cfg.logistics : 0);
export const commandPower = (general: Unit, attack: boolean) =>
  cfg.command +
  (general.training === (attack ? "Offensive" : "Defensive")
    ? cfg.specialty
    : 0);
export const eligibleTroop = (b: Book, u: Unit) =>
  u.hp > 0 && b.by[u.id].domain === "Land" && military(b.by[u.id]);
export function covers(w: World, b: Book, general: Unit, u: Unit) {
  return (
    general.id === "U91" &&
    general.hp > 0 &&
    eligibleTroop(b, u) &&
    getHexDistance(w, w.tiles[general.at], w.tiles[u.at]) <=
      commandRadius(general)
  );
}
export function commander(
  w: World,
  n: Nation,
  u: Unit,
  b: Book,
  attack: boolean,
) {
  let best: Unit | undefined;
  for (const chief of n.units)
    if (
      covers(w, b, chief, u) &&
      (!best || commandPower(chief, attack) > commandPower(best, attack))
    )
      best = chief;
  return best;
}
export function positionGeneral(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
) {
  if (!u.mp || u.id !== "U91" || !n.units.includes(u)) return;
  const seen = new Set(n.seen),
    range = commandRadius(u);
  const enemies = n.war.flatMap((i) =>
    g.nations[i].units.filter((v) => seen.has(v.at) && military(b.by[v.id])),
  );
  const distance = (a: number, j: number) =>
    getHexDistance(w, w.tiles[a], w.tiles[j]);
  const army = n.units
    .filter((v) => eligibleTroop(b, v))
    .map((v) => ({
      at: v.at,
      fighting:
        enemies.some((x) => distance(x.at, v.at) <= 3) ||
        n.war.some((i) =>
          g.nations[i].cities.some(
            (c) => seen.has(c.at) && distance(c.at, v.at) <= 3,
          ),
        ),
      covered: n.units.some((other) => other !== u && covers(w, b, other, v)),
    }));
  const options = reachable(w, g, b, u, n);
  function score(j: number) {
    const protectedSite =
      n.cities.some((c) => c.at === j) || army.some((v) => v.at === j);
    const danger = enemies.some(
      (x) => distance(x.at, j) <= Math.max(2, b.by[x.id].range || 1),
    );
    let s = (protectedSite ? 18 : 0) - (danger ? (protectedSite ? 6 : 200) : 0);
    let nearest = Infinity;
    for (const v of army) {
      const d = distance(j, v.at);
      nearest = Math.min(nearest, d + (v.fighting ? 0 : 9));
      if (d <= range) s += (v.fighting ? 38 : 9) * (v.covered ? 0.2 : 1);
    }
    return s - (army.length ? nearest * 4 : 0);
  }
  let best = u.at,
    value = score(best);
  for (const j of options.keys()) {
    const next = score(j);
    if (next > value) {
      value = next;
      best = j;
    }
  }
  if (best !== u.at) march(w, g, b, u, itinerary(options, best), n);
}
export function commandMods(
  w: World,
  n: Nation,
  u: Unit,
  b: Book,
  j: number,
  offense: boolean,
  city: boolean,
) {
  const mods: { name: string; value: number }[] = [],
    add = (name: string, value: number) => {
      if (value) mods.push({ name, value });
    },
    t = w.tiles[j];
  if (
    (
      {
        Hills: t.relief === "Hills",
        Arctic: ["Tundra", "Snow"].includes(t.terrain),
        Desert: t.terrain === "Desert",
        Woodland: forest(t),
        Coastal:
          t.terrain === "Coast" ||
          getNeighbors(w, t).some((k) => water(w.tiles[k])),
        Urban: city || n.cities.some((c) => Object.values(c.sites).includes(j)),
      } as Record<string, boolean>
    )[u.training]
  )
    add(u.training, cfg.terrain);

  const chief = commander(w, n, u, b, offense);
  if (chief) add("Great General", commandPower(chief, offense));
  return mods;
}
export function refreshUnits(n: Nation, b: Book) {
  for (const u of n.units) {
    u.struck = false;
    u.mp = u.flight?.mission === "Reserve" ? 0 : allowance(b.by[u.id], n);
    replenish(u);
  }
}
export function manageForces(w: World, b: Book, n: Nation) {
  if (n.minor || !n.cities.length) return;

  for (const x of n.units) {
    if (x.id === "U91")
      train(
        n,
        x,
        n.profile.primary === "military"
          ? "Offensive"
          : n.war.length
            ? "Defensive"
            : "Logistics",
        b,
      );
    else if (military(b.by[x.id])) {
      const t = w.tiles[x.at];
      train(
        n,
        x,
        forest(t)
          ? "Woodland"
          : water(t)
            ? "Coastal"
            : t.relief === "Hills"
              ? "Hills"
              : t.terrain === "Desert"
                ? "Desert"
                : ["Snow", "Tundra"].includes(t.terrain)
                  ? "Arctic"
                  : "Urban",
        b,
      );
    }
  }
}
