import { z } from "zod";
import type { World } from "../engine/model";
import { forest, water, peak } from "../engine/model";
import { getNeighbors, getHexDistance } from "../engine/hex";
import type { Book } from "./rules";
import { unit, territory, type Game, type Nation, type Unit } from "./engine";
import { openStep, military } from "./battle";
import { movement, level, allowance, replenish } from "./tactics";
import { travelCost } from "./routes";
import { online } from "./condition";
import { agreements } from "./diplomacy";
import { branch } from "./cavalry";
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
export const formation = z.object({
  sea: z.boolean(),
  morale: z.number().min(0).max(100),
  reserve: z.number().int().min(0).max(cfg.reserves),
  connected: z.boolean(),
  lost: z.boolean(),
});
export type Formation = z.infer<typeof formation>;
export const members = (n: Nation, u: Unit) =>
  u.group ? n.units.filter((x) => x.group === u.group) : [u];
export const commander = (n: Nation, u: Unit) =>
  members(n, u).find((x) => x.id === "U91");
export const troops = (n: Nation, u: Unit) =>
  members(n, u).filter((x) => x.id !== "U91");
export const primary = (n: Nation, u: Unit) =>
  !u.group || troops(n, u)[0] === u;
export const capacityForArmy = (n: Nation, sea: boolean) =>
  sea && !n.known.includes(cfg.fleet)
    ? 0
    : n.known.includes(sea ? cfg.armada : cfg.organization)
      ? cfg.advanced
      : cfg.early;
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
  n.points.Leadership -= threshold(n);
  n.points.Commands = (n.points.Commands || 0) + 1;
  n.units.push(unit("U91", at, b));
  return true;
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
  if (gain) n.points.Leadership = (n.points.Leadership || 0) + gain;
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
const combatant = (b: Book, u: Unit, sea: boolean) =>
  military(b.by[u.id]) && b.by[u.id].domain === (sea ? "Sea" : "Land");
export function validateArmies(n: Nation, b: Book) {
  for (const u of n.units) {
    if (u.training && u.promotions.length >= level(u))
      throw Error("Unavailable training");
    if (u.group && !n.armies[u.group]) throw Error("Missing formation");
    if (
      u.training &&
      !(u.id === "U91" ? commands : terrainSkills).some((k) => k === u.training)
    )
      throw Error("Invalid specialization");
  }
  for (const [key, f] of Object.entries(n.armies)) {
    const a = n.units.filter((x) => x.group === Number(key)),
      fighters = a.filter((x) => combatant(b, x, f.sea)),
      leaders = a.filter((x) => x.id === "U91");
    if (
      !Number(key) ||
      String(Number(key)) !== key ||
      !fighters.length ||
      fighters.length > capacityForArmy(n, f.sea) ||
      leaders.length !== (f.sea || f.lost ? 0 : 1) ||
      a.length !== fighters.length + leaders.length ||
      a.some((x) => x.at !== a[0].at)
    )
      throw Error("Invalid formation");
  }
}
export function organize(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  v: Unit,
  apply = true,
) {
  if (
    g.winner ||
    !g.nations.includes(n) ||
    !n.units.includes(u) ||
    !n.units.includes(v) ||
    u === v ||
    v.group ||
    u.caravan ||
    v.caravan ||
    !v.mp ||
    v.struck ||
    members(n, u).some((x) => x.mp <= 0 || x.struck)
  )
    return false;
  const old = n.armies[u.group],
    sea = old?.sea ?? b.by[u.id].domain === "Sea",
    general = v.id === "U91",
    replace = general ? commander(n, u) : undefined;
  if (!old && !sea && u.id !== "U91" && !general) return false;
  if (!old && u.id !== "U91" && !combatant(b, u, sea)) return false;
  if (general ? sea || (u.id === "U91" && !old) : !combatant(b, v, sea))
    return false;
  if (troops(n, u).length + Number(!general) > capacityForArmy(n, sea))
    return false;
  if (
    v.at !== u.at &&
    (!openStep(w, g, b, n, v, u.at) || movement(w, g, b, v, u.at).cost > v.mp)
  )
    return false;
  if (!apply) return true;
  const id = u.group || Math.max(0, ...Object.keys(n.armies).map(Number)) + 1;
  const f = (n.armies[id] ??= {
    sea,
    morale: 55,
    reserve: cfg.reserves,
    connected: n.cities.some((c) => c.at === u.at && !sea),
    lost: false,
  });
  if (replace) {
    replace.group = 0;
    replace.mp = 0;
  }
  if (general) f.lost = false;
  if (u.at !== v.at) {
    v.mp -= movement(w, g, b, v, u.at).cost;
    v.at = u.at;
  }
  if (replace !== u) u.group = id;
  v.group = id;
  const all = members(n, v),
    mp = Math.min(...all.map((x) => x.mp));
  for (const x of all) {
    x.mp = mp;
    x.stance = "ready";
  }
  return true;
}
export function separate(n: Nation, u: Unit, all = false) {
  if (!n.units.includes(u) || !u.group) return false;
  const id = u.group,
    team = members(n, u),
    f = n.armies[id];
  if (!f) return false;
  if (!all && u.id === "U91") {
    f.lost = true;
    f.morale = Math.min(19, f.morale);
  }
  if (
    all ||
    !troops(n, u).some((x) => x !== u) ||
    (f.sea && team.length <= 2)
  ) {
    for (const x of team) {
      x.group = 0;
      x.mp = 0;
    }
    delete n.armies[id];
  } else {
    u.group = 0;
    u.mp = 0;
  }
  return true;
}
export function formationLoss(n: Nation, u: Unit) {
  if (!u.group) return;
  const f = n.armies[u.group];
  f.morale = Math.max(0, f.morale - cfg.loss);
  separate(n, u);
}
export const supplyLabel = (f: Formation) =>
  f.connected ? "Supplied" : f.reserve ? "Low supply" : "Out of supply";
export const mood = (f: Formation) =>
  cfg.morale.filter((k) => f.morale >= k).length;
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
  const f = n.armies[u.group];
  if (!f) return mods;
  const team = troops(n, u),
    chief = commander(n, u);
  const roles = new Set(team.map((x) => branch(x.id) || b.by[x.id].role));
  if (chief)
    add(
      "Command",
      cfg.command +
        (chief.training === (offense ? "Offensive" : "Defensive")
          ? cfg.specialty
          : 0),
    );
  if (!f.lost) {
    add("Supporting troops", cfg.support * (team.length - 1));
    if (roles.size > 1) add("Combined arms", cfg.combined);
  }
  add("Morale", cfg.effects[mood(f)]);
  if (!f.connected) add("Supply", f.reserve ? cfg.low : cfg.empty);
  const sum = mods.reduce((s, m) => s + Math.max(0, m.value), 0);
  if (sum > cfg.cap) add("Coordination limit", cfg.cap - sum);
  return mods;
}

// One multi-source search per domain and nation per supply tick.
// Buckets are quarter movement points. Even rail has a positive edge cost.
export function network(w: World, g: Game, b: Book, n: Nation, sea: boolean) {
  const limit = (cfg.range + cfg.logistics) * 4,
    dist = new Map<number, number>(),
    queue: number[][] = Array.from({ length: limit + 1 }, () => []);
  const barred = new Set<number>();
  for (const o of g.nations)
    if (o !== n) {
      if (
        !agreements(g, n.factionId, o.factionId).some((t) =>
          ["access", "alliance"].includes(t.kind),
        )
      )
        for (const c of o.cities)
          for (const j of territory(w, g, c)) barred.add(j);
      if (n.war.includes(g.nations.indexOf(o)))
        for (const u of o.units) if (military(b.by[u.id])) barred.add(u.at);
    }
  function offer(j: number, d: number) {
    if (d > limit || barred.has(j) || d >= (dist.get(j) ?? Infinity)) return;
    dist.set(j, d);
    queue[d].push(j);
  }
  for (const c of n.cities) {
    if (!sea) offer(c.at, 0);
    const id = sea ? "D8" : "D10",
      j = c.sites[id];
    if (j != null && c.built.includes(id) && online(g, b, c, id)) {
      offer(j, 0);
      if (sea)
        for (const k of getNeighbors(w, w.tiles[j]))
          if (water(w.tiles[k])) offer(k, 0);
    }
  }
  for (const [d, bucket] of queue.entries())
    for (const j of bucket) {
      if (dist.get(j) !== d) continue;
      for (const k of getNeighbors(w, w.tiles[j])) {
        const t = w.tiles[k];
        if (peak(t) || water(t) !== sea) continue;
        const cost = sea
          ? 1
          : Math.min(
              travelCost(g, b, j, k),
              forest(t) || t.relief === "Hills" ? 1.5 : 1,
            );
        offer(k, d + Math.max(1, Math.ceil(4 * cost)));
      }
    }
  return dist;
}
export function refreshArmies(w: World, g: Game, b: Book, n: Nation) {
  const cache = new Map<boolean, Map<number, number>>();
  for (const u of n.units)
    if (!u.group) {
      u.struck = false;
      u.mp = allowance(b.by[u.id], n);
      replenish(u);
    }
  for (const [id, f] of Object.entries(n.armies)) {
    const team = n.units.filter((x) => x.group === +id);
    if (!team.length) {
      delete n.armies[+id];
      continue;
    }
    const leader = team.find((x) => x.id === "U91"),
      logistics = leader?.training === "Logistics";
    if (!cache.has(f.sea)) cache.set(f.sea, network(w, g, b, n, f.sea));
    f.connected =
      (cache.get(f.sea)!.get(team[0].at) ?? Infinity) <=
      4 * (cfg.range + (logistics ? cfg.logistics : 0));
    f.reserve = f.connected ? cfg.reserves : Math.max(0, f.reserve - 1);
    const rest = team.some((x) => x.stance === "resting");
    f.morale = Math.max(
      0,
      Math.min(
        f.lost ? 19 : 100,
        f.morale +
          (f.connected
            ? cfg.recovery + Number(rest) * 4
            : f.reserve
              ? 0
              : -cfg.shortage),
      ),
    );
    const mp = Math.max(
      1,
      Math.min(...team.map((x) => allowance(b.by[x.id], n))) -
        Number(!f.reserve),
    );
    for (const x of team) {
      x.struck = false;
      x.mp = mp;
      const hp = x.hp;
      replenish(x);
      if (!f.connected)
        x.hp = hp + (f.reserve ? Math.floor((x.hp - hp) / 2) : 0);
      else if (logistics || leader?.training === "Defensive")
        x.hp = Math.min(100, x.hp + 3);
    }
  }
}
export function manageForces(w: World, g: Game, b: Book, n: Nation) {
  if (n.minor || !n.cities.length) return;
  const home =
    n.cities.find((c) =>
      n.units.some((x) => x.at === c.at && combatant(b, x, false) && !x.group),
    ) || n.cities[0];
  commissionGeneral(g, b, n, home.at);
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
  for (const u of n.units.filter(
    (x) => x.group && n.armies[x.group].lost && primary(n, x),
  ))
    for (const v of n.units)
      if (!v.group && v.id === "U91" && organize(w, g, b, n, u, v)) break;
  for (const u of n.units) {
    if (
      !(u.id === "U91" || combatant(b, u, true)) ||
      (u.group && u.id !== "U91" && !primary(n, u))
    )
      continue;
    const roles = new Set(troops(n, u).map((x) => b.by[x.id].role));
    const choices = n.units
      .filter(
        (v) =>
          !v.group &&
          v.id !== "U91" &&
          v.hp >= 40 &&
          getHexDistance(w, w.tiles[u.at], w.tiles[v.at]) <= 1,
      )
      .sort(
        (a, z) =>
          Number(roles.has(b.by[a.id].role)) -
          Number(roles.has(b.by[z.id].role)),
      );
    for (const v of choices)
      if (organize(w, g, b, n, u, v)) roles.add(b.by[v.id].role);
  }
}

export function updateConnections(w: World, g: Game, b: Book, n: Nation) {
  const nets = new Map<boolean, Map<number, number>>();
  for (const x of n.units) {
    if (!x.group || !primary(n, x)) continue;
    const f = n.armies[x.group];
    if (!nets.has(f.sea)) nets.set(f.sea, network(w, g, b, n, f.sea));
    f.connected =
      (nets.get(f.sea)!.get(x.at) ?? Infinity) <=
      4 *
        (cfg.range +
          (commander(n, x)?.training === "Logistics" ? cfg.logistics : 0));
  }
}
export function fallback(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  const f = n.armies[u.group];
  if (!f || f.connected || f.reserve > 1) return;
  const homes = n.cities
    .map((c) => (f.sea ? c.sites.D8 : c.at))
    .filter((x) => x != null);
  const distance = (i: number) =>
    Math.min(
      Infinity,
      ...homes.map((j) => getHexDistance(w, w.tiles[i], w.tiles[j])),
    );
  return getNeighbors(w, w.tiles[u.at])
    .filter(
      (j) =>
        n.seen.includes(j) &&
        distance(j) < distance(u.at) &&
        openStep(w, g, b, n, u, j),
    )
    .sort((a, z) => distance(a) - distance(z))[0];
}
