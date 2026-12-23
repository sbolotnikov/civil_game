import { setupCommerce } from "./commerce";
import type { TradeRules } from "../engine/commerce";
import { configureWorld } from "./accords";
import type { Policies } from "../engine/politics";
import { random } from "../engine/generate";
import { water, peak, getTileYields, type World } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import {
  schools,
  archetypes,
  placement,
  frontier,
  community,
  type Placement,
  type Frontier,
} from "../engine/frontier";
import R from "../../public/rules/frontier.json";
import {
  type Game,
  type Nation,
  start,
  city,
  nation,
  reveal,
  unit,
  era,
} from "./engine";
import { type Book } from "./rules";
import { type Identity, type Difficulty } from "./profile";
import {
  register,
  active,
  known,
  firstContact,
  relation,
  record,
  formal,
  eligible,
  deactivate,
  develop,
} from "./diplomacy";
import { stages } from "./factions";
import { dist } from "./faith";
import { discover } from "./contacts";
import { military } from "./battle";
export const factionOf = (g: Game, n: Nation) =>
  g.diplomacy.factions[n.factionId];
export const minors = (g: Game) =>
  g.nations.filter((n) => n.minor && n.cities.length);
export const coast = (w: World, j: number) =>
  getNeighbors(w, w.tiles[j]).some(
    (k) => w.tiles[k].terrain === "Coast" || w.tiles[k].terrain === "Ocean",
  );
export function habitable(w: World, j: number) {
  const t = w.tiles[j];
  return (
    !!t &&
    !water(t) &&
    !peak(t) &&
    !t.wonder &&
    !t.resource &&
    t.terrain !== "Snow" &&
    getTileYields(t).food > 0
  );
}
export function capacityForWorld(w: World, g: Game) {
  const per = R.landPerCamp[g.frontier.density];
  if (!per) return 0;
  const land = w.tiles.reduce((v, t) => v + Number(!water(t) && !peak(t)), 0);
  return Math.min(
    g.frontier.maximum,
    Math.max(
      0,
      Math.round((land - g.nations.filter((n) => !n.minor).length * 24) / per),
    ),
  );
}
export function placeable(w: World, g: Game, j: number, manual = false) {
  return (
    habitable(w, j) &&
    !g.tiles[j] &&
    !g.roads[j] &&
    g.nations.every(
      (o) =>
        !o.units.some((u) => u.at === j) &&
        o.cities.every(
          (c) =>
            dist(w, c.at, j) >= (manual ? 4 : o.minor ? R.spacing : R.distance),
        ),
    )
  );
}
export function note(g: Game, n: Nation, msg: string, notify = true) {
  n.minor!.history.push(g.turn + " / " + msg);
  if (notify && known(g, g.nations[0].factionId, n.factionId))
    g.log.push(n.name + " / " + msg);
}
export function spawn(
  w: World,
  g: Game,
  b: Book,
  j: number,
  custom?: Placement,
) {
  if (custom && !placement.safeParse(custom).success) return;
  const live = minors(g),
    slot = g.nations.length;
  if (
    g.winner ||
    slot >= 28 ||
    !placeable(w, g, j, !!custom) ||
    live.length >= g.frontier.maximum ||
    (!custom && live.length >= capacityForWorld(w, g))
  )
    return;
  const rnd = random(w.seed + "-camp-" + j + "-" + g.turn);
  const shore = coast(w, j),
    type =
      custom?.type ??
      (shore && rnd() < 0.45
        ? "Maritime"
        : archetypes.filter((x) => x !== "Maritime")[
            Math.floor(rnd() * (archetypes.length - 1))
          ]);
  const age = Math.max(
    0,
    ...g.nations.filter((o) => !o.minor).map((o) => era(b, o)),
  );
  const stage = custom?.stage ?? (age >= 5 ? 2 : age >= 3 ? 1 : 0);
  const school =
    custom?.school ??
    (type === "Refugee" && rnd() < 0.5
      ? "Industrial"
      : (R.types[type][2] as keyof typeof R.abilities));
  if (
    (!shore && (type === "Maritime" || school === "Maritime")) ||
    (stage === 4 &&
      live.filter((o) => factionOf(g, o).stage === 4).length >=
        g.frontier.mature)
  )
    return;
  const names = new Set(
    g.nations.flatMap((o) => [o.name, ...o.cities.map((c) => c.name)]),
  );
  const name =
    custom?.name?.trim() ||
    R.names.filter((x) => !names.has(x))[
      Math.floor(rnd() * R.names.filter((x) => !names.has(x)).length)
    ] ||
    "Freehold " + slot;
  if (names.has(name)) return;
  const id = "community-" + slot + "-" + j;
  if (g.diplomacy.factions[id]) return;
  const n = nation(j, slot % 4, b),
    c = city(j, name);
  c.pop = custom?.pop ?? 1 + stage;
  c.history = [g.turn + " / " + R.stages[stage].name];
  c.border = stage * 25;
  n.name = name;
  n.factionId = id;
  n.symbol = R.flags[stage];
  n.religion = "";
  n.cities = [c];
  n.units = [];
  n.gold = 12 + stage * 15;
  n.queue = [];
  n.known = [];
  n.minor = community.parse({
    version: 1,
    type,
    home: j,
    origin: j,
    school,
    temper: Math.max(
      0,
      Math.min(100, Math.floor(Number(R.types[type][0]) + rnd() * 26 - 13)),
    ),
    independence: Math.floor(rnd() * 65) + 20,
    progress: 0,
    since: g.turn,
    acted: 0,
    raid: 0,
    recruit: 0,
    hire: 0,
    moved: 0,
    losses: 0,
    task: "Defend home",
    history: [...c.history],
    tribute: {},
    aid: {},
    protection: {},
  });
  for (const k of ["T02", "T06", "T07", "C1", "C9", "C5", "T14", "T26"])
    if (
      stage >= 2 &&
      b.by[k] &&
      !b.by[k].disabled &&
      b.by[k].requires.every((x) => n.known.includes(x))
    )
      n.known.push(k);
  if (!b.by.U23?.disabled && b.by.U23) n.units.push(unit("U23", j, b));
  g.nations.push(n);
  register(g, {
    id,
    name,
    slot,
    created: g.turn,
    kind: stages[stage],
    specialization: stage >= 3 ? school : undefined,
    color: custom?.color ?? R.colors[slot % R.colors.length],
    flag: n.symbol,
    personality: {
      military: n.minor.temper / 100,
      commerce: type === "Merchant" ? 0.8 : 0,
      diplomacy: 1 - n.minor.temper / 100,
    },
  });
  reveal(w, n, b);
  return n;
}
export function seedCommunities(w: World, g: Game, b: Book, late = false) {
  if (g.frontier.density === "Disabled") return;
  if (!late)
    for (const t of w.tiles)
      if (t.outpost) {
        if (!spawn(w, g, b, t.id, placement.parse(t.outpost)))
          throw Error(
            "Invalid independent site #" +
              t.id +
              ". Check terrain, spacing, duplicate names and faction limits.",
          );
      }
  const target = capacityForWorld(w, g),
    need = target - minors(g).length;
  if (need <= 0) return;
  const explored = new Set(
    late ? g.nations.flatMap((n) => (n.minor ? [] : n.seen)) : [],
  );
  const rand = random(w.seed + "-spawns-" + g.turn),
    candidates = w.tiles
      .filter((t) => habitable(w, t.id) && !t.outpost && !explored.has(t.id))
      .map((t) => ({
        j: t.id,
        v: rand() + Number(t.start.startsWith("Settlement")) * 2,
      }))
      .sort((a, b) => b.v - a.v);
  let made = 0;
  for (const { j } of candidates)
    if (
      placeable(w, g, j) &&
      spawn(w, g, b, j) &&
      ++made >= Math.min(need, late ? 1 : need)
    )
      break;
}
export function campaignStart(
  w: World,
  b: Book,
  speed = "Standard",
  at = -1,
  choices?: Identity[],
  difficulty: Difficulty = "Normal",
  settings: Partial<Frontier> = {},
  policies?: Policies,
  trade?: TradeRules,
) {
  const g = start(w, b, speed, at, choices, difficulty);
  g.frontier = frontier.parse(settings);
  seedCommunities(w, g, b);
  discover(w, g, b);
  return setupCommerce(w, configureWorld(w, g, policies), trade);
}
export function growthCheck(g: Game, n: Nation) {
  const m = n.minor!,
    c = n.cities[0],
    f = factionOf(g, n),
    r = R.stages[f.stage];
  if (f.stage === 4) return "Mature";
  if (!R.pace[g.frontier.evolution]) return "Evolution disabled";
  if (c.unrest || c.hp < 60 || n.war.length) return "Conflict or unrest";
  if (c.pop < r.pop) return "Population " + r.pop;
  if (n.gold < r.wealth) return "Treasury " + r.wealth;
  if (f.stage >= 1 && !c.built.length) return "Infrastructure";
  if (f.stage >= 2 && !Object.keys(c.sites).some((id) => id.startsWith("D")))
    return "District";
  if (f.stage === 3) {
    if (c.built.length < 2) return "Two structures";
    if (
      minors(g).filter((o) => factionOf(g, o).stage === 4).length >=
      g.frontier.mature
    )
      return "City-state limit";
  }
  return m.progress < r.turns ? "Development" : "Ready";
}
export function advanceCommunity(g: Game, n: Nation) {
  const m = n.minor!,
    c = n.cities[0],
    f = factionOf(g, n);
  if (!c || f.stage >= 4 || !R.pace[g.frontier.evolution]) return;
  const short =
    n.gold < 0 ||
    c.unrest ||
    c.hp < 60 ||
    n.war.length ||
    Object.values(n.ledger.short).some((x) => x > 0);
  m.progress = Math.max(
    0,
    m.progress +
      (short
        ? -0.4
        : R.pace[g.frontier.evolution] *
          Number(R.types[m.type][1]) *
          (g.frontier.development === "Advanced"
            ? 1.25
            : g.frontier.development === "Limited"
              ? 0.75
              : 1) *
          (1 +
            Math.min(0.25, n.routes.length * 0.12 + c.built.length * 0.04))) /
        g.diplomacy.scale,
  );
  if (growthCheck(g, n) !== "Ready") return;
  const stage = f.stage + 1;
  if (!develop(g, n.factionId, stages[stage], R.flags[stage])) return;
  n.symbol = f.flag;
  if (stage >= 3) f.specialization = m.school;
  m.progress = 0;
  m.since = g.turn;
  c.border = Math.max(c.border, stage * 25);
  note(
    g,
    n,
    "Became " + R.stages[stage].name + (stage >= 3 ? " / " + m.school : ""),
  );
}
import { tier } from "./cooperation";
export { tier };
export function willing(g: Game, n: Nation, o: Nation) {
  const m = o.minor!,
    v = relation(g, n.factionId, o.factionId)?.views[o.factionId];
  return (
    !!v &&
    factionOf(g, o).stage === 4 &&
    g.frontier.integration &&
    !g.diplomacy.treaties.some(
      (t) =>
        t.status === "active" &&
        t.kind === "protectorate" &&
        t.members.includes(o.factionId) &&
        t.actor !== n.factionId,
    ) &&
    tier(g, n, o) === "Preferred partner" &&
    v.trust >= 65 &&
    v.grievances < 12 &&
    !o.war.length &&
    !n.war.length &&
    v.influence >=
      R.integration[g.frontier.independence] + (m.independence - 50) * 0.35 &&
    n.cities.length >= 2 &&
    !o.cities[0].unrest &&
    g.turn - m.since >= R.duration &&
    (m.independence < 60 ||
      m.losses >= 2 ||
      o.gold < 40 ||
      g.frontier.independence === "Willing")
  );
}
export type Deal =
  | "gift"
  | "aid"
  | "tribute"
  | "hire"
  | "protect"
  | "quest"
  | "integrate"
  | "liberate";
export function actions(g: Game, b: Book, n: Nation, o: Nation): Deal[] {
  const m = o.minor,
    id = n.factionId,
    f = factionOf(g, o);
  if (
    !m ||
    n.minor ||
    !n.cities.length ||
    g.winner ||
    !known(g, id, o.factionId)
  )
    return [];
  if (
    f.status === "eliminated" &&
    f.stage >= 2 &&
    g.frontier.liberation &&
    n.cities.length > 1 &&
    n.cities.some((c) => c.at === m.home)
  )
    return ["liberate"];
  if (!active(f) || !eligible(g, id, f.id) || !o.cities.length) return [];
  const result: Deal[] = [];
  if (n.gold >= R.tribute && (m.tribute[id] ?? 0) <= g.turn && f.stage < 3)
    result.push("tribute");
  if (relation(g, id, f.id)?.state !== "peace") return result;
  if ((m.aid[id] ?? 0) <= g.turn) {
    if (n.gold >= R.gift) result.push("gift");
    if (n.gold >= R.aid && f.stage < 4 && g.frontier.evolution !== "Disabled")
      result.push("aid");
  }
  if (f.stage >= 2 && (m.protection[id] ?? 0) <= g.turn) result.push("protect");
  if (
    f.stage >= 1 &&
    g.frontier.mercenaries &&
    m.hire <= g.turn &&
    n.gold >= R.hire &&
    o.units.filter((u) => military(b.by[u.id])).length >= 2 &&
    o.units.some((x) => b.by[x.id].domain === "Land" && military(b.by[x.id])) &&
    tier(g, n, o) !== "Hostile"
  )
    result.push("hire");
  const q = m.request;
  if (
    q &&
    !q.completed &&
    q.expires > g.turn &&
    (q.kind === "Faith"
      ? (n.points.Faith || 0) >= q.amount
      : q.kind === "Protection"
        ? result.includes("protect")
        : q.kind === "Food"
          ? n.cities[0].food >= q.amount
          : n.gold >= q.amount)
  )
    result.push("quest");
  if (willing(g, n, o)) result.push("integrate");
  return result;
}
export function deal(g: Game, b: Book, n: Nation, o: Nation, k: Deal) {
  if (!actions(g, b, n, o).includes(k)) return false;
  const m = o.minor!,
    id = n.factionId,
    f = factionOf(g, o),
    q = m.request;
  if (k === "liberate") {
    const c = n.cities.find((c) => c.at === m.home)!;
    n.cities.splice(n.cities.indexOf(c), 1);
    o.cities.push(c);
    c.unrest = 0;
    c.queue = [];
    c.plans = {};
    c.work = 0;
    f.status = "active";
    f.history.push({ turn: g.turn, kind: f.kind, status: "active" });
    for (const r of Object.values(g.diplomacy.pairs))
      if (
        (r.a === f.id || r.b === f.id) &&
        active(g.diplomacy.factions[r.a === f.id ? r.b : r.a])
      )
        r.state = "peace";
    note(g, o, "Independence restored by " + n.name);
  } else if (k === "integrate") {
    const gold = o.gold;
    if (!deactivate(g, f.id, "integrated", id)) return false;
    n.gold += gold;
    o.gold = 0;
    note(g, o, "Joined " + n.name);
    return true;
  } else {
    const amount =
      k === "quest" && q?.kind === "Gold"
        ? q.amount
        : k === "quest" || k === "protect"
          ? 0
          : R[k];
    n.gold -= amount;
    o.gold += amount;
    if (k === "gift" || k === "aid") m.aid[id] = g.turn + R.duration;
    if (k === "aid") m.progress += 4;
    if (k === "tribute") {
      if (relation(g, id, f.id)?.state === "war") formal(g, id, f.id, "peace");
      m.tribute[id] = g.turn + R.duration;
    }
    if (k === "hire") {
      const u = o.units.find(
        (x) => b.by[x.id].domain === "Land" && military(b.by[x.id]),
      )!;
      o.units.splice(o.units.indexOf(u), 1);
      u.at = n.cities[0].at;
      u.mp = 0;
      u.assignment = undefined;
      n.units.push(u);
      m.hire = g.turn + R.hireCooldown;
    }
    if (k === "protect" || (k === "quest" && q?.kind === "Protection"))
      m.protection[id] = g.turn + R.protection;
    if (k === "quest" && q) {
      if (q.kind === "Faith") {
        n.points.Faith -= q.amount;
        o.points.Faith = (o.points.Faith || 0) + q.amount;
        const k = g.nations.indexOf(n);
        if (g.spirit.faiths[k]) {
          const c = o.cities[0];
          if (g.spirit.cities[c.at]) g.spirit.cities[c.at].shrine = k;
        }
      }
      if (q.kind === "Food") {
        n.cities[0].food -= q.amount;
        o.cities[0].food += q.amount;
      }
      q.completed = id;
    }
    note(
      g,
      o,
      n.name + " / " + k + (amount ? " / " + amount + " gold" : ""),
      false,
    );
  }
  const gain =
    k === "liberate"
      ? 35
      : k === "quest"
        ? 22
        : k === "tribute"
          ? 3
          : k === "gift"
            ? 8
            : 12;
  record(g, id, f.id, "adjustment", {
    source: [k, id, g.turn].join("-"),
    context: {
      action: k,
      amount:
        k === "quest"
          ? (q?.amount ?? 0)
          : k === "liberate" || k === "protect"
            ? 0
            : R[k],
    },
    delta: {
      influence: gain,
      opinion: gain / 2,
      trust: gain / 2,
      cooperation: gain / 3,
    },
  });
  return true;
}
export function ensureContact(g: Game, n: Nation, o: Nation) {
  if (!known(g, n.factionId, o.factionId))
    firstContact(g, n.factionId, o.factionId, "unit");
}

export function migrateCommunities(w: World, g: Game, b: Book) {
  for (const f of Object.values(g.diplomacy.factions)) {
    const stage = stages.findIndex((x) => x === f.kind);
    if (f.slot !== undefined || stage < 0 || !active(f)) continue;
    const at = f.cities[0]?.at ?? f.territory[0] ?? f.units[0]?.at;
    if (
      at === undefined ||
      !habitable(w, at) ||
      f.cities.length > 1 ||
      f.territory.some((j) => j !== at) ||
      (!f.cities.length &&
        !f.territory.length &&
        f.units.some((u) => u.at !== at)) ||
      g.nations.length >= 28 ||
      g.nations.some((n) => n.cities.some((c) => c.at === at))
    ) {
      const message =
        "Retained independent holdings without a unique home / " + f.id;
      if (!g.diplomacy.warnings.includes(message))
        g.diplomacy.warnings.push(message);
      continue;
    }
    const n = nation(at, g.nations.length % 4, b),
      school = schools.find((s) => s === f.specialization) ?? "Military";
    n.name = f.name;
    n.factionId = f.id;
    n.symbol = f.flag;
    n.religion = f.religion ?? "";
    n.gold = 0;
    n.known = [];
    n.queue = [];
    n.cities = f.cities.length ? f.cities : [city(at, f.name)];
    n.units = f.units;
    n.stock = f.stock ?? {};
    n.minor = community.parse({
      version: 1,
      type: archetypes.find((k) => R.types[k][2] === school) ?? "Warrior",
      school,
      home: at,
      origin: at,
      temper: 50,
      independence: 60,
      progress: 0,
      since: f.created,
      acted: 0,
      raid: 0,
      recruit: 0,
      hire: 0,
      moved: 0,
      losses: 0,
      task: "Defend home",
      history: [g.turn + " / Restored legacy site"],
      tribute: {},
      aid: {},
      protection: {},
    });
    f.slot = g.nations.length;
    f.stage = stage;
    f.cities = [];
    f.units = [];
    f.territory = [];
    delete f.stock;
    g.nations.push(n);
  }
}
