import { issueMarch } from "./reach";
import { crewRule, specialist, advanced as specialized } from "./construction";
import { branch, cavalry } from "./cavalry";
import {
  jurisdiction,
  domain,
  type City,
  type Game,
  type Nation,
  type Unit,
} from "./engine";
import { military } from "./battle";
import { restricted } from "./classes";
import { capacityFor, change } from "./ledger";
import { discovered } from "./progression";
import { commodity } from "../engine/commodities";
import { water, type World } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import type { Book } from "./rules";
import {
  keyOf,
  location,
  walls,
  speed,
  healing,
  broken,
  online,
} from "./condition";
import cfg from "../../public/rules/damage.json";
import L from "../../public/locales/en/damage.json";
import { refreshLanes } from "./freight";
const R = cfg.repair;
export const crew = (u: Unit) => !!crewRule(u.id);
export type Target = ReturnType<typeof inventory>[number];
export function inventory(w: World, g: Game, b: Book, c: City, only?: number) {
  const land = domain(w, g, c);
  const items = [
    { at: c.at, id: "Center" },
    ...c.built
      .filter(
        (id) =>
          ["District", "Building"].includes(b.by[id]?.kind) &&
          !walls.includes(id) &&
          id !== "B13" &&
          (b.by[id].kind !== "District" || c.sites[id] != null),
      )
      .map((id) => ({ at: location(b, c, id), id })),
  ];
  for (const at of land)
    for (const id of [g.tiles[at], g.roads[at]]) if (id) items.push({ at, id });
  return items
    .filter((x) => only == null || x.at === only)
    .map(({ at, id }) => {
      const key = keyOf(at, id),
        center = id === "Center",
        d = b.by[id],
        kind = center ? "Center" : d.kind,
        road = kind === "Road",
        rail = road && R.advancedRoads.includes(id),
        state = g.damage[key];
      const hp = center ? c.hp : (state?.hp ?? 100);
      const level =
        kind === "District"
          ? c.built.filter((k) => b.by[k]?.district === d.name).length
          : 0;
      const base =
        R.base[(rail ? "rail" : kind) as keyof typeof R.base] ||
        R.base.Building;
      const work = Math.max(
        1,
        Math.ceil(
          Math.min(
            d?.cost ? d.cost * R.maxCostShare * speed(g, b) : Infinity,
            (base + (d?.cost || 0) * R.costShare) *
              (1 + level * cfg.levelScale) *
              speed(g, b),
          ),
        ),
      );
      const remaining = Math.ceil((work * (100 - hp)) / 100 - 1e-8);
      const advanced =
        rail || specialized(id) || kind === "District" || kind === "Building";
      const name = center ? L.center : d.name;
      const offline =
        !center && (hp < 100 || (kind === "Building" && !online(g, b, c, id)));
      const effects = [
        ...(d?.mods ?? []).map(
          (m) =>
            m.key +
            " " +
            (m.value > 0 ? "+" : "") +
            m.value +
            (m.op === "%" ? "%" : ""),
        ),
        road ? L.road : "",
        kind === "District" ? L.jobs : "",
        kind === "Improvement" && w.tiles[at].resource ? L.resource : "",
      ]
        .filter(Boolean)
        .join(" / ");
      return {
        id,
        at,
        key,
        hp,
        kind,
        name,
        road,
        rail,
        level,
        advanced,
        center,
        work,
        remaining,
        offline,
        effects,
        cost: Math.ceil(remaining * R.emergency),
        status:
          hp >= 100
            ? offline
              ? L.suspended
              : L.operational
            : c.repair === key || state?.mode === "repairing"
              ? L.repairing
              : state?.mode === "pillaged"
                ? L.pillaged
                : L.damaged,
      };
    });
}
export function local(w: World, g: Game, b: Book, j: number) {
  const owner = jurisdiction(w, g)(j);
  if (owner)
    return { n: owner.n, c: owner.c, items: inventory(w, g, b, owner.c, j) };
}
export function occupied(g: Game, b: Book, n: Nation, j: number) {
  return g.nations.some(
    (o, i) =>
      n.war.includes(i) &&
      o.units.some((u) => u.at === j && military(b.by[u.id])),
  );
}
export function reward(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  t: Target,
) {
  const d = b.by[t.id];
  let type =
    (cfg.reward as Record<string, string>)[t.id] ??
    (t.kind === "Building"
      ? d.mods.find((m) => ["Faith", "Science", "Culture"].includes(m.key))?.key
      : undefined) ??
    "Gold";
  if (type === "Heal")
    return { type, amount: Math.min(100 - u.hp, cfg.healing) };
  if (type === "Resource") {
    const ore = commodity(w.tiles[t.at].resource);
    if (ore?.category === "Strategic" && discovered(b, n, ore.name)) {
      const amount = Math.min(
        cfg.resourceUnits,
        capacityFor(g, ore.name) - (n.stock[ore.name] || 0),
      );
      if (amount > 0) return { type: ore.name, amount };
    }
    type = "Gold";
  }
  const base =
    cfg.base[(t.rail ? "rail" : t.kind) as keyof typeof cfg.base] || 0;
  return {
    type,
    amount: Math.min(
      cfg.maxReward,
      Math.round(
        base * (1 + (d.era || 0) * cfg.eraScale + t.level * cfg.levelScale) +
          (d.cost || 0) * cfg.valueScale,
      ),
    ),
  };
}
export function unitOptions(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  unit: Unit,
  at = unit.at,
) {
  const u = at === unit.at ? unit : { ...unit, at };
  const site = local(w, g, b, u.at),
    worker = crew(u),
    d = b.by[u.id],
    sea = water(w.tiles[u.at]);
  const blocked =
    g.winner || !n.units.includes(unit) || u.hp <= 0
      ? L.notEligible
      : u.struck ||
          u.mp <
            (branch(u.id) === "light" ? cavalry.raidCost : cfg.minimumMovement)
        ? L.spent
        : !site
          ? L.empty
          : worker
            ? site.n !== n
              ? L.own
              : ""
            : !military(d) ||
                d.domain === "Air" ||
                restricted(d, w.tiles[u.at]) ||
                sea !== (d.domain === "Sea")
              ? L.notEligible
              : site.n === n
                ? L.attack
                : !n.war.includes(g.nations.indexOf(site.n))
                  ? L.war
                  : "";
  const guard = occupied(g, b, n, u.at) ? L.unsafe : "";
  return (site?.items ?? [])
    .filter((t) => (worker ? t.hp < 100 : !t.center && site?.c.at !== u.at))
    .map((t) => {
      const power =
        ((R.worker * (crewRule(u.id)?.efficiency ?? 100)) / 100) *
        (n.known.includes(R.advancedTech) ? 1 + R.techBonus : 1);
      const cost = Math.ceil(Math.min(power, t.remaining) * R.crewGold);
      const need =
        worker && (t.road || t.kind === "Improvement")
          ? b.by[t.id].requires.find((k) => !n.known.includes(k))
          : undefined;
      const reason =
        blocked ||
        guard ||
        (worker
          ? t.advanced && !specialist(u.id)
            ? L.advanced
            : need
              ? L.tech + " " + (b.by[need]?.name ?? need)
              : n.gold < cost
                ? L.poor
                : ""
          : t.offline
            ? t.status
            : "");
      return {
        t,
        reason,
        cost,
        power,
        turns: Math.ceil(t.remaining / power),
        loot: worker ? undefined : reward(w, g, b, n, u, t),
      };
    });
}
function restore(
  w: World,
  g: Game,
  b: Book,
  c: City,
  t: Target,
  points: number,
) {
  const hp =
    points >= t.remaining
      ? 100
      : Math.min(99.999, t.hp + (points * 100) / t.work);
  if (t.center) c.hp = hp;
  else if (hp < 100) g.damage[t.key] = { hp, mode: "repairing" };
  else delete g.damage[t.key];
  if (hp === 100) {
    if (c.repair === t.key) c.repair = "";
    if (t.road || ["D3", "D8", "B86"].includes(t.id)) reroute(w, g, b);
    if (g.nations[0].cities.includes(c))
      g.log.push(c.name + " / " + L.restored + " / " + t.name);
  }
}
function reroute(w: World, g: Game, b: Book) {
  refreshLanes(w, g, b, true);
}
export function execute(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  key: string,
) {
  const option = unitOptions(w, g, b, n, u).find((x) => x.t.key === key);
  if (!option || option.reason) return false;
  const { t, loot, power, cost } = option,
    site = local(w, g, b, u.at)!;
  if (loot) {
    g.damage[key] = { hp: 0, mode: "pillaged" };
    if (loot.type === "Heal") u.hp += loot.amount;
    else if (loot.type === "Gold") n.gold += loot.amount;
    else if (["Science", "Culture", "Faith"].includes(loot.type))
      n.points[loot.type] = (n.points[loot.type] || 0) + loot.amount;
    else change(n, loot.type, "imports", loot.amount);
    if (t.road || ["D3", "D8", "B86"].includes(t.id)) reroute(w, g, b);
    if (n === g.nations[0] || site.n === g.nations[0])
      g.log.push(
        n.name +
          " / " +
          L.pillage +
          " / " +
          site.c.name +
          " / " +
          t.name +
          " +" +
          loot.amount +
          " " +
          loot.type,
      );
  } else {
    n.gold -= cost;
    restore(w, g, b, site.c, t, power);
  }
  if (loot && branch(u.id) === "light") {
    u.mp = Math.max(0, u.mp - cavalry.raidCost);
    u.struck = u.mp > 0;
  } else u.mp = cfg.spendAll ? 0 : Math.max(0, u.mp - cfg.minimumMovement);
  u.stance = "ready";
  return true;
}
export function cityOrder(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  key: string,
  rush = false,
) {
  if (g.winner || !n.cities.includes(c)) return false;
  if (!rush && c.repair === key) {
    if (g.damage[key]?.mode === "repairing") g.damage[key].mode = "damaged";
    c.repair = "";
    return true;
  }
  const t = inventory(w, g, b, c).find((x) => x.key === key);
  if (!t || t.hp >= 100 || occupied(g, b, n, t.at)) return false;
  if (rush) {
    if (n.gold < t.cost) return false;
    n.gold -= t.cost;
    restore(w, g, b, c, t, t.remaining);
  } else c.repair = key;
  return true;
}
export function recover(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  production: number,
) {
  if (c.occupation > 0) c.occupation--;
  if (c.hp < 100 && c.hitTurn !== g.turn)
    c.hp = Math.min(100, c.hp + healing(g, b));
  if (!c.repair) return production;
  const t = inventory(w, g, b, c).find((x) => x.key === c.repair);
  if (!t || t.hp >= 100) {
    c.repair = "";
    return production;
  }
  if (occupied(g, b, n, t.at) || production <= 0) return production;
  const used = Math.min(t.remaining, production);
  restore(w, g, b, c, t, used);
  return production - used;
}
export function priority(w: World, t: Target) {
  const p = cfg.ai;
  return t.center && t.hp < cfg.fireBelow
    ? p.critical
    : (cfg.reward as Record<string, string>)[t.id] === "Heal" || t.id === "D1"
      ? p.food
      : t.kind === "Improvement" &&
          commodity(w.tiles[t.at].resource)?.category === "Strategic"
        ? p.strategic
        : t.road
          ? p.road
          : ["D3", "D7", "I3", "I5"].includes(t.id)
            ? p.industry
            : p.other;
}
export function aiRecovery(w: World, g: Game, b: Book, n: Nation, c: City) {
  if (c.repair || (!Object.keys(g.damage).length && c.hp >= cfg.fireBelow))
    return;
  const busy = (t: Target) =>
    priority(w, t) +
    (t.at === c.sites.D5 && n.profile.primary === "religion" ? 8 : 0) +
    (t.road &&
    g.commerce.journeys.some(
      (r) =>
        r.owner === g.nations.indexOf(n) &&
        !["Completed", "Cancelled", "Intercepted"].includes(r.status) &&
        r.path.includes(t.at),
    )
      ? 10
      : 0);
  const target = inventory(w, g, b, c)
    .filter(
      (t) =>
        t.hp < 100 &&
        (!t.center || t.hp < cfg.fireBelow) &&
        !occupied(g, b, n, t.at),
    )
    .sort((a, b) => busy(b) - busy(a))[0];
  if (target) cityOrder(w, g, b, n, c, target.key);
}
export function aiAction(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  if (!u.mp || (!crew(u) && (!n.war.length || !military(b.by[u.id]))))
    return false;
  if (crew(u) && !Object.keys(g.damage).length) return false;
  if (
    !g.tiles[u.at] &&
    !g.roads[u.at] &&
    !g.nations.some((o) =>
      o.cities.some(
        (c) => c.at === u.at || Object.values(c.sites).includes(u.at),
      ),
    )
  )
    return false;
  const options = unitOptions(w, g, b, n, u).filter((x) => !x.reason);
  if (!options.length) return false;
  const p = cfg.ai;
  if (crew(u))
    return execute(
      w,
      g,
      b,
      n,
      u,
      options.sort((a, b) => priority(w, b.t) - priority(w, a.t))[0].t.key,
    );
  const home = local(w, g, b, u.at)!;
  if (home.c.hp <= p.preserveBelow) return false;
  const danger = getNeighbors(w, w.tiles[u.at]).some((j) =>
    occupied(g, b, n, j),
  );
  const score = (x: (typeof options)[number]) =>
    x.loot?.type === "Heal"
      ? u.hp < p.healBelow
        ? p.food
        : 0
      : danger && u.hp < p.unsafeBelow
        ? 0
        : (x.loot?.amount || 0) + priority(w, x.t) / 4;
  const best = options.sort((a, b) => score(b) - score(a))[0];
  return score(best) >= p.minimumValue && execute(w, g, b, n, u, best.t.key);
}
export function damagedTile(g: Game, j: number) {
  return broken(g, j, g.tiles[j]) || broken(g, j, g.roads[j]);
}

export function dispatchRepair(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  if (!crew(u) || !u.mp || !Object.keys(g.damage).length) return false;
  const targets = n.cities
    .flatMap((c) => inventory(w, g, b, c))
    .filter(
      (t) =>
        t.hp < 100 &&
        t.at !== u.at &&
        (!t.advanced || specialist(u.id)) &&
        n.seen.includes(t.at),
    )
    .sort((a, b) => priority(w, b) - priority(w, a));
  for (const t of targets) {
    const preview = unitOptions(w, g, b, n, u, t.at);
    if (!preview.some((x) => x.t.key === t.key && !x.reason)) continue;
    if (issueMarch(w, g, b, n, u, t.at)) {
      if (u.at === t.at && u.mp > 0) aiAction(w, g, b, n, u);
      return true;
    }
  }
  return false;
}
