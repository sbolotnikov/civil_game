import { advanced as engineeringOnly, crewRule } from "./construction";
import {
  bases,
  range as airRange,
  type Flight,
  parked,
  deployAir,
  landed,
  onStation,
} from "./aviation";
import type { Result } from "./victory";
import abilities from "../../public/rules/wonderAbilities.json";
import { mountainBenefits, mountainYields, working } from "./wonderEffects";
import { type Voyage, launched, sail } from "./voyages";
import mountainRules from "../../public/rules/mountains.json";
import { cavalry, branch } from "./cavalry";
import { online } from "./condition";
import {
  ministry,
  worshipLock,
  remember,
  institutions,
  type RecordOfWorship,
} from "./worship";
import workforceRules from "../../public/rules/workforce.json";
import caravanRules from "../../public/rules/caravans.json";
import { earning } from "./freight";
import { broken, improvementAt, roadAt, type Damage } from "./condition";
import { workforce } from "./staff";
import { wonderRequirement, wonderFits } from "./wonderSites";
import WS from "../../public/locales/en/wonderSites.json";
import type { View } from "../engine/architecture";
import {
  spiritIncome,
  seedSpirit,
  enabled,
  alignment,
  majority,
} from "./spirit";
import { religion } from "../engine/religion";
import { seedCulture, heritageIncome } from "./heritage";
import { heritage } from "../engine/heritage";
import { commerce } from "../engine/commerce";
import {
  create,
  configure,
  bonus,
  type Identity,
  type Difficulty,
} from "./profile";
import traits from "../../public/rules/strategy.json";
import labels from "../../public/locales/en/strategyProfiles.json";
import { partnership } from "./cooperation";
import frontierRules from "../../public/rules/frontier.json";
import { frontier, type Community } from "../engine/frontier";
import { initialize, relation } from "./diplomacy";
import { emptyDiplomacy } from "./factions";
import { discover, crossing, borderEvent } from "./contacts";
import { sitePower } from "./economy";
import { commodity, compatible, canonical } from "../engine/commodities";
import { freshLedger, settings } from "./ledger";
import { loseCitizen, discovered, superseded } from "./progression";
import P from "../../public/locales/en/progression.json";

import { restricted } from "./classes";
import { labelText } from "./text";
import cfg from "../../public/rules/cities.json";
import L from "../../public/locales/en/city.json";
import { movement, type Skill, type Stance } from "./tactics";
import { fight, openStep, military, stepRules } from "./battle";
import {
  World,
  peak,
  water,
  fresh,
  getTileYields,
  forest,
} from "../engine/model";
import {
  getTilesInRadius as radius,
  getHexDistance as dist,
  getNeighbors,
} from "../engine/hex";
import { apply, Book, Def, Mod, plan, stats } from "./rules";
type Values = Record<string, number>;
export function city(at: number, name: string, capital = false) {
  return {
    at,
    name,
    pop: 1,
    hp: 100,
    food: 0,
    work: 0,
    focus: "",
    management: "Tiles" as "Tiles" | "Manual" | "Automatic",
    minimumFood: 0,
    locks: {} as Values,
    pins: [] as number[],
    manual: [] as number[],
    specialists: 0,
    staff: {} as Values,
    queue: [] as string[],
    built: capital ? ["B13"] : ([] as string[]),
    sanctuaries: {} as Record<string, RecordOfWorship>,
    conversion: "",
    repair: "",
    saleTurn: -1,
    paid: {} as Values,
    hitTurn: -1,
    occupation: 0,
    unrest: 0,
    rewarded: [] as number[],
    plans: {} as Values,
    sites: {} as Values,
    followers: {} as Values,
    history: ["City founded"],
    outposts: [] as number[],
    border: 0,
  };
}
export type City = ReturnType<typeof city>;
export function unit(id: string, at: number, b: Book) {
  const d = b.by[id];
  return {
    id,
    at,
    caravan: 0,
    priority:
      "Manual" as (typeof import("../engine/commerce").priorities)[number],
    assignment: undefined as
      | {
          role: string;
          target?: number;
          since: number;
          stuck: number;
          status: string;
          objective: string;
        }
      | undefined,

    voyage: undefined as Voyage | undefined,
    journey: undefined as { to: number; paused: string } | undefined,
    training: "",
    supportTurn: 0,
    liftTurn: -1,
    flight: airRange(id) ? parked(at) : (undefined as Flight | undefined),
    struck: false,
    stance: "ready" as Stance,
    alignment: undefined as number | undefined,
    resolve: 100,
    promotions: [] as Skill[],
    mp: allowance(d),
    hp: 100,
    xp: 0,
    person: "",
    charges: d.charges ?? 0,
  };
}
export type Unit = ReturnType<typeof unit>;
export function nation(at: number, i: number, b: Book) {
  return {
    minor: undefined as Community | undefined,
    profile: create("legacy", i),
    factionId: "nation-" + i,
    name: [
      labelText("Aurora"),
      labelText("Azure"),
      labelText("Ochre"),
      labelText("Cedar"),
    ][i],
    cities: [
      city(
        at,
        [
          labelText("Sunhaven"),
          labelText("Aquamarine"),
          labelText("Daybreak"),
          labelText("Highlands"),
        ][i],
        true,
      ),
    ],

    captives: [] as { from: number; unit: Unit; turn: number }[],
    units: [unit("U1", at, b), unit("U23", at, b)],
    gold: b.balance.initialGold,
    known: [] as string[],
    queue: ["T02", "C1", "R1"],
    points: {} as Values,
    gov: "G1",
    cards: [] as string[],
    beliefs: [] as string[],
    religion: "Path " + (i + 1),
    symbol: ["✦", "✺", "☽", "✧"][i],
    settlers: 0,
    stock: {} as Values,
    ledger: freshLedger(),
    influence: 0,
    tourism: 0,
    pollution: 0,
    seen: [] as number[],
    routes: [] as number[],
    war: [] as number[],
    heroes: [] as string[],
    renown: 0,
  };
}
export type Nation = ReturnType<typeof nation>;
function seedGame(w: World, b: Book, speed: string, at: number, count = 4) {
  const reserved = w.tiles.filter((t) => t.outpost);
  const land = w.tiles.filter(
    (t) =>
      !peak(t) &&
      !water(t) &&
      !t.wonder &&
      !reserved.some((x) => dist(w, x, t) < 4),
  );
  if (!land.length) throw Error("Choose a map with land");
  const starts = land
    .filter((t) => t.start && !t.start.startsWith("Settlement"))
    .sort(
      (a, b) =>
        (Number(a.start.split(" ").at(-1)) || 0) -
        (Number(b.start.split(" ").at(-1)) || 0),
    );
  const sites = [
    land.find((t) => t.id === at) ??
      starts[0] ??
      land.find((t) => getTileYields(t).food >= 2) ??
      land[0],
  ];
  for (let i = 1; i < count; i++) {
    const t = [...starts, ...land].find(
      (t) =>
        sites.every(
          (s) =>
            dist(w, t, s) >=
            (starts.includes(t) ? 3 : Math.min(12, w.width / 4)),
        ) &&
        (starts.includes(t) || getTileYields(t).food > 0),
    );
    if (t) sites.push(t);
  }
  const nations = sites.map((s, i) => nation(s.id, i, b));
  for (const [i, n] of nations.entries()) {
    n.profile = create(w.seed, i);
    reveal(w, n, b);
  }
  const game = {
    frontier: frontier.parse({ density: "Disabled" }),
    difficulty: "Normal" as Difficulty,
    diplomacy: emptyDiplomacy(),
    nations,
    economy: settings.parse({}),
    airlifts: {} as Record<number, { turn: number; count: number }>,
    damage: {} as Record<string, Damage>,
    observed: {} as Record<string, View>,
    spirit: religion.parse({ rules: w.religionSetup?.rules }),
    heritage: heritage.parse(
      w.heritageSetup ? { rules: w.heritageSetup.rules } : {},
    ),
    commerce: commerce.parse({}),
    deposits: {} as Record<number, { left: number; turn: number }>,
    turn: 1,
    speed,
    tiles: {} as Record<number, string>,
    roads: {} as Record<number, string>,
    log: ["Capital founded"],
    recap: { start: 1, end: 1, completed: {} as Record<number, string> },
    winner: "",
    result: null as Result | null,
  };
  return game;
}
export type Game = ReturnType<typeof seedGame>;
export function start(
  w: World,
  b: Book,
  speed = "Standard",
  at = -1,
  choices?: Identity[],
  difficulty: Difficulty = "Normal",
  count = 4,
): Game {
  const game = seedGame(w, b, speed, at, Math.max(2, Math.min(count, 4)));
  initialize(game, b);
  game.difficulty = difficulty;
  configure(game, w.seed, choices);
  seedCulture(w, game, b);
  seedSpirit(w, game, b);
  discover(w, game, b);
  return game;
}
export function reveal(w: World, n: Nation, b: Book) {
  const seen = new Set(n.seen);
  for (const x of [...n.cities, ...n.units])
    for (const j of radius(
      w,
      w.tiles[x.at],
      "id" in x
        ? (b.by[x.id].vision ?? 2) + Number(n.known.includes("T45"))
        : Math.max(3, influence(x)),
    )) {
      if (!seen.has(j) && w.tiles[j].wonder && n.beliefs.includes("N18"))
        n.points.Faith = (n.points.Faith || 0) + b.by.N18.mods[0].value;
      seen.add(j);
    }
  n.seen = [...seen];
}
export const era = (b: Book, n: Nation) =>
  Math.max(0, ...n.known.map((id) => b.by[id].era));
export function enqueue(b: Book, n: Nation, id: string) {
  for (const p of plan(b, id, n.known))
    if (!n.queue.includes(p)) n.queue.push(p);
}
export function slots(b: Book, n: Nation, cards: string[]) {
  const left = [...(b.by[n.gov].slots ?? [0, 0, 0, 0, 0, 0])];
  if (n.cities.some((c) => c.built.includes("W17")))
    left[5] += abilities.wildcards;
  for (const id of cards) {
    const i = b.by[id].slot ?? 5;
    if (left[i] > 0) left[i]--;
    else left[5]--;
  }
  return left;
}
export function reach(g: Game, c: City) {
  const owner = g.nations.find((n) => n.minor && n.cities[0] === c);
  return owner
    ? frontierRules.stages[g.diplomacy.factions[owner.factionId].stage].radius
    : c.border >= 250
      ? 3
      : c.border >= 40
        ? 2
        : 1;
}
export function territory(w: World, g: Game, c: City, mountains = false) {
  return radius(w, w.tiles[c.at], reach(g, c)).filter(
    (j) =>
      (mountains || !peak(w.tiles[j]) || !!g.tiles[j]) &&
      !g.nations.some((n) =>
        n.cities.some(
          (o) =>
            o !== c &&
            dist(w, w.tiles[j], w.tiles[o.at]) <=
              (n.minor
                ? frontierRules.stages[g.diplomacy.factions[n.factionId].stage]
                    .radius
                : o.border >= 250
                  ? 3
                  : o.border >= 40
                    ? 2
                    : 1) &&
            (dist(w, w.tiles[j], w.tiles[o.at]) <
              dist(w, w.tiles[j], w.tiles[c.at]) ||
              (dist(w, w.tiles[j], w.tiles[o.at]) ===
                dist(w, w.tiles[j], w.tiles[c.at]) &&
                o.at < c.at)),
        ),
      ),
  );
}

// A city can govern more land than its citizens can work.
export const influenceSteps = [40, 250, 500, 1000, 2000];
export function influence(c: City) {
  return 1 + influenceSteps.filter((k) => c.border >= k).length;
}
export function jurisdiction(w: World, g: Game) {
  const cities = g.nations.flatMap((n) =>
    n.cities.map((c) => ({
      c,
      n,
      work: n.minor ? reach(g, c) : Math.min(3, influence(c)),
      range: n.minor ? reach(g, c) : influence(c),
    })),
  );
  return (j: number) => {
    const tile = w.tiles[j];
    if (!tile) return;
    if (peak(tile) && !g.tiles[j] && !g.roads[j])
      return cities.find((row) => row.c.sites.W14 === j);
    let best: (typeof cities)[number] | undefined,
      rank = Infinity;
    for (const row of cities) {
      const d = dist(w, tile, w.tiles[row.c.at]);
      // Local land takes precedence, then established posts, then cultural reach.
      const score =
        d <= row.work
          ? d
          : row.c.outposts.includes(j)
            ? 8
            : d <= row.range
              ? 10 + d
              : Infinity;
      if (score < rank || (best && score === rank && row.c.at < best.c.at)) {
        rank = score;
        best = row;
      }
    }
    return best;
  };
}
export function domain(w: World, g: Game, c: City) {
  const r = reach(g, c);
  if (!c.outposts.length && influence(c) <= r)
    return territory(w, g, c, true).filter(
      (j) =>
        !peak(w.tiles[j]) || !!g.tiles[j] || !!g.roads[j] || c.sites.W14 === j,
    );
  const owner = jurisdiction(w, g);
  const range = g.nations.some((n) => n.minor && n.cities.includes(c))
    ? r
    : influence(c);
  return [
    ...new Set([...radius(w, w.tiles[c.at], range), ...c.outposts]),
  ].filter((j) => owner(j)?.c === c);
}

// Flood outward from workable land. Only the intervening hexes require roads.
export function supplyLine(w: World, g: Game, n: Nation) {
  const owner = jurisdiction(w, g);
  const blocked = new Set(
    n.war.flatMap((i) => g.nations[i]?.units.map((u) => u.at) ?? []),
  );
  const reached = new Set(n.cities.flatMap((c) => territory(w, g, c)));
  const served = new Set<number>();
  for (const j of reached) {
    if (blocked.has(j)) continue;
    served.add(j);
    for (const k of getNeighbors(w, w.tiles[j])) {
      if (served.has(k) || blocked.has(k)) continue;
      const holder = owner(k);
      if (holder && holder.n !== n) continue;
      served.add(k);
      if (roadAt(g, k)) reached.add(k);
    }
  }
  return served;
}
export function stations(w: World, g: Game, n: Nation) {
  const owner = jurisdiction(w, g);
  return [...new Set(n.cities.flatMap((c) => c.outposts))].filter(
    (j) => owner(j)?.n === n,
  );
}
export function remoteSite(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  j: number,
  d: Def,
) {
  const t = w.tiles[j],
    holder = jurisdiction(w, g)(j);
  return (
    !!t &&
    !water(t) &&
    !peak(t) &&
    (!holder || holder.n === n) &&
    !g.nations.some(
      (o) =>
        o !== n &&
        o.units.some((u) => u.at === j && b.by[u.id].domain !== "Faith"),
    ) &&
    (d.kind === "Road" ||
      (d.kind === "Improvement" &&
        ((d.id === "I10" && !t.resource) ||
          (d.id === "I3" && !t.resource && t.relief === "Hills") ||
          (!!t.resource &&
            discovered(b, n, t.resource) &&
            compatible(t.resource, d.id)))))
  );
}
export function boosted(w: World, g: Game, n: Nation, d: Def, b: Book) {
  if (!d.boost) return false;
  const seen = n.seen.map((i) => w.tiles[i]),
    count = (name: string) =>
      n.cities.flatMap((c) => c.built).filter((id) => b.by[id].name === name)
        .length;
  return !!(
    {
      T07: seen.filter((t) => getTileYields(t).food >= 2).length >= 3,
      T11: seen.some((t) => t.relief === "Hills"),
      T13: n.cities.some((c) =>
        getNeighbors(w, w.tiles[c.at]).some((i) => water(w.tiles[i])),
      ),
      T14: g.nations.some(
        (o) => o !== n && o.cities.some((c) => n.seen.includes(c.at)),
      ),
      T12:
        n.cities
          .flatMap((c) => territory(w, g, c))
          .filter((i) => g.tiles[i] === "I1").length >= 3,
      T24: n.routes.length,
      T26:
        n.known.includes("T21") &&
        Object.keys(g.roads).some(
          (i) => fresh(w, w.tiles[+i]) && n.seen.includes(+i),
        ),
      T37: count("Library") >= 3,
      T27: seen.filter(water).length >= 20,
      T38: n.gold >= 500,
      T60: count("Foundry") >= 3,
      T62: count("Research Institute"),
      T84: count("University") >= 5,
      T86: count("Airport") >= 3,
      T96: count("Computer Center") >= 3,
    } as Record<string, unknown>
  )[d.id];
}
export function price(w: World, g: Game, b: Book, n: Nation, d: Def) {
  const geo = n.cities.some((c) => {
    const t = w.tiles[c.at],
      near = getNeighbors(w, t);
    return (
      d.kind === "Tech" &&
      ((d.lane === 0 && fresh(w, t)) ||
        (d.lane === 3 && near.some((j) => water(w.tiles[j]))) ||
        (d.lane === 4 && near.some((j) => peak(w.tiles[j]))))
    );
  });
  const focus =
    d.id === "U4"
      ? "expansion"
      : d.kind === "Unit" && military(d)
        ? "military"
        : ["Building", "Wonder", "District"].includes(d.kind)
          ? "industry"
          : undefined;
  return Math.ceil(
    ((d.cost + (d.id === "U4" ? n.settlers * b.balance.settler : 0)) *
      b.balance.speeds[g.speed][0] *
      (boosted(w, g, n, d, b) ? 1 - (d.discount ?? 0) / 100 : 1) *
      (geo ? 1 - b.balance.geoBonus / 100 : 1) *
      (fabrication(n, d) ? 2 : 1) *
      (d.kind === "Building" && n.cards.includes("P2") ? 0.85 : 1)) /
      (1 + (focus && !n.minor ? bonus(n, focus, era(b, n)) : 0) / 100),
  );
}
export const constructionRate = (y: Values) =>
  Math.max(0, y.Production) *
  (y.Stability < workforceRules.stabilityThreshold
    ? workforceRules.unstable
    : 1);
export function growth(b: Book, p: number) {
  const [a, x, y] = b.balance.growth;
  return Math.ceil(a + x * p + y * p * p);
}
export function terraceFood(w: World, j: number) {
  return Math.min(
    mountainRules.maxFoodBonus,
    getNeighbors(w, w.tiles[j]).filter((k) => peak(w.tiles[k])).length *
      mountainRules.adjacentFood,
  );
}
export function workedTiles(w: World, g: Game, b: Book, n: Nation, c: City) {
  const staff = workforce(c, b, g);
  const focus =
    (
      { Growth: "Food", Recovery: "Food", Military: "Production" } as Record<
        string,
        string
      >
    )[c.focus] || c.focus;
  const land = territory(w, g, c),
    rank = (j: number) => {
      const y: Values = getTileYields(w.tiles[j]);
      return (
        (c.pins.includes(j) ? 2000 : c.manual.includes(j) ? 1000 : 0) +
        (focus.toLowerCase() === "gold" &&
        !discovered(b, n, w.tiles[j].resource)
          ? 0
          : y[focus.toLowerCase()] || 0) *
          10 +
        y.food * 2 +
        y.production +
        (!broken(g, j, g.tiles[j]) && discovered(b, n, w.tiles[j].resource)
          ? y.gold
          : 0) +
        (improvementAt(g, j) === "I11" ? 24 : improvementAt(g, j) ? 4 : 0)
      );
    };
  const worked = [
    c.at,
    ...land
      .filter(
        (j) =>
          j !== c.at &&
          g.tiles[j] !== "I19" &&
          (c.management !== "Manual" || c.manual.includes(j)),
      )
      .map((j) => ({ j, score: rank(j) }))
      .sort((a, b) => b.score - a.score || a.j - b.j)
      .slice(0, Math.max(0, c.pop - staff.count))
      .map((x) => x.j),
  ];
  return { land, worked, staff };
}
export function income(w: World, g: Game, b: Book, n: Nation, c: City) {
  const r = b.balance,
    { land, worked, staff } = workedTiles(w, g, b, n, c);
  const operational = c.built.filter(ministry(g, b, n, c).full);
  const tags = [
    ...worked.flatMap((j) => [
      w.tiles[j].terrain,
      w.tiles[j].relief,
      !broken(g, j, g.tiles[j]) && discovered(b, n, w.tiles[j].resource)
        ? w.tiles[j].resource
        : "",
      improvementAt(g, j),
    ]),
    ...operational,
    ...n.known,
    ...n.cards,
    ...getNeighbors(w, w.tiles[c.at]).map((j) => "near:" + w.tiles[j].terrain),
    ...(n.routes.length ? ["trade"] : []),
    ...(c === n.cities[0] ? ["capital"] : []),
  ];
  const near = getNeighbors(w, w.tiles[c.at]).map((i) => w.tiles[i]),
    owner = g.nations.indexOf(n);
  if (near.some(peak)) {
    tags.push("mountain");
    if (tags.includes("B2")) tags.push("mountainShrine");
  }
  if (worked.some((j) => fresh(w, w.tiles[j]) && improvementAt(g, j) === "I1"))
    tags.push("riverFarm");
  if (
    worked.some(
      (j) => improvementAt(g, j) && w.tiles[j].terrain === "Grassland",
    )
  )
    tags.push("improvedGrass");
  if (worked.some((j) => improvementAt(g, j) && forest(w.tiles[j])))
    tags.push("woodland");
  if (near.some((t) => t.wonder)) tags.push("wonder");
  if (
    g.nations.some(
      (o) =>
        o !== n &&
        o.cities.some((x) => dist(w, w.tiles[c.at], w.tiles[x.at]) < 7),
    )
  )
    tags.push("border");
  if (tags.includes("trade") && near.some(water)) tags.push("seaTrade");
  if (worked.filter((j) => improvementAt(g, j) === "I1").length >= 2)
    tags.push("farms");
  if (majority(c) >= 0) tags.push("majority");
  if (["U65", "U66", "U67"].includes(c.queue[0])) tags.push("space");
  const sources: { name: string; m: Mod }[] = [];
  function add(name: string, key: string, value: number, op: Mod["op"] = "+") {
    if (value) sources.push({ name, m: { key, value, op } });
  }
  if (c.outposts.length) {
    const served = supplyLine(w, g, n),
      holder = jurisdiction(w, g);
    for (const j of new Set(c.outposts)) {
      const id = improvementAt(g, j);
      if (
        !served.has(j) ||
        holder(j)?.c !== c ||
        land.includes(j) ||
        !["I10", "I3"].includes(id) ||
        !b.by[id]?.requires.every((k) => n.known.includes(k)) ||
        b.by[id].disabled
      )
        continue;
      for (const m of b.by[id].mods)
        if (m.op === "+" && ["Production", "Gold"].includes(m.key))
          add("Outpost #" + j + " / " + b.by[id].name, m.key, m.value);
    }
  }
  function use(id: string, regional = false) {
    const d = b.by[id];
    if (!d || d.disabled) return;
    if (n.ledger.off[c.at]?.includes(id)) {
      if (!regional) add(d.name, "Maintenance", d.maintenance || 0);
      return;
    }
    for (const m of d.mods)
      if (
        (!regional || m.scope === "empire") &&
        (!superseded(n, id) ||
          m.key === (d.kind === "Tech" ? "Science" : "Culture"))
      ) {
        let factor = 1;
        if (d.kind === "Founder") {
          const followers = c.followers[owner] || 0;
          if (id === "F1") factor = Math.floor(followers / 4);
          if (id === "F2") factor = Math.floor(followers / 6);
          if (id === "F3") factor = Math.floor(followers / 5);
          if (id === "F5") factor = n.routes.length;
          if (id === "F4" || id === "F8") {
            const foreign = g.nations.reduce(
              (v, o) =>
                v +
                (o === n
                  ? 0
                  : o.cities.filter((x) => x.followers[owner] > 0).length),
              0,
            );
            factor = id === "F4" ? foreign : Math.floor(foreign / 3);
          }
        }
        sources.push({ name: d.name, m: { ...m, value: m.value * factor } });
      }
    if (!regional) add(d.name, "Maintenance", d.maintenance || 0);
  }
  for (const id of [
    n.gov,
    ...n.cards,
    ...(enabled(g) ? n.beliefs.filter((id) => !id.startsWith("L")) : []),
    ...(enabled(g) && g.spirit.faiths[majority(c)]
      ? [g.spirit.faiths[majority(c)].follower]
      : []),
    ...n.known,
    ...n.heroes,
    ...operational,
  ])
    use(id);
  for (const o of n.cities)
    if (o !== c)
      o.built.filter(ministry(g, b, n, o).full).forEach((id) => use(id, true));
  for (const x of mountainBenefits(w, g, b, n, c))
    add(b.by.W14.name + " / " + b.by[x.id].name, x.key, x.value);
  if (tags.includes("Tundra") || tags.includes("Snow")) tags.push("coldWorked");
  const localLuxury = new Set<string>();
  for (const j of land) if (improvementAt(g, j) === "I19") use("I19");
  for (const j of worked) {
    const t = w.tiles[j];
    if (g.tiles[j] === "I11" && !broken(g, j, "I11"))
      add("Terrace adjacency", "Food", terraceFood(w, j));
    for (const [key, v] of Object.entries(getTileYields(t)))
      if (key !== "gold")
        add(t.terrain, key[0].toUpperCase() + key.slice(1), v);
    if (broken(g, j, g.tiles[j])) continue;
    if (t.resource) {
      const s = b.items.find(
        (d) => d.kind === "Supply" && d.name === canonical(t.resource),
      );
      if (s && discovered(b, n, t.resource)) {
        const good = commodity(t.resource);
        if (
          !good ||
          !g.economy.depletion ||
          good.renewable ||
          g.deposits[j]?.left !== 0 ||
          g.deposits[j]?.turn === g.turn
        ) {
          use(s.id);
          if (good?.category === "Bonus")
            add(s.name, t.resource === "Cotton" ? "Production" : "Food", 1);
          if (good?.category === "Luxury" && !localLuxury.has(s.name)) {
            localLuxury.add(s.name);
            add(s.name, "Happiness", workforceRules.luxury);
          }
        }
      }
    }
    if (g.tiles[j]) use(g.tiles[j]);
  }
  const slot = g.nations.indexOf(n),
    links = g.commerce.routes.filter((t) => t.a === slot || t.b === slot);
  let trade = n.routes.reduce((sum, i) => {
    if (!g.commerce.rules.international) return sum;
    const lane = links.find((l) => l.a !== l.b && (l.a === i || l.b === i));
    if (!lane) return sum + (c === n.cities[0] ? r.trade : 0);
    if (lane.blocked || (lane.a === slot ? lane.start : lane.end) !== c.at)
      return sum;
    return (
      sum +
      Math.max(
        1,
        r.trade + Math.floor(lane.capacity / 4) - Math.floor(lane.cost / 2),
      )
    );
  }, 0);
  add(labelText("Trade"), "Gold", trade);
  for (const j of g.commerce.journeys) {
    const a = g.nations[j.owner],
      o = g.nations[j.partner];
    const home = c.at === j.origin && a === n,
      away = c.at === j.end && o === n;
    if ((!home && !away) || !earning(g, b, j)) continue;
    if (a === o) tags.push("domestic");
    const name = "Caravan #" + j.id;
    const gold = home ? j.gold : j.partnerGold;
    add(name, "Gold", gold);
    trade += gold;
    if (a === o ? away : home) {
      add(name, "Food", j.food);
      add(name, "Production", j.production);
      if (o.minor?.school === "Cultural") add(name, "Culture", 1);
      if (o.minor?.school === "Religious") add(name, "Faith", 1);
      if (o.minor?.school === "Scientific") add(name, "Science", 1);
    }
  }
  // Stock is national. Reserve the capital's access and serve larger cities first.
  const stored = Object.keys(n.stock)
    .filter(
      (name) =>
        n.stock[name] > 0 &&
        commodity(name)?.category === "Luxury" &&
        discovered(b, n, name) &&
        !localLuxury.has(name),
    )
    .sort();
  if (stored.length) {
    const served = [
      n.cities[0],
      ...n.cities
        .slice(1)
        .sort(
          (x, y) =>
            Number(y.focus === "Happiness") - Number(x.focus === "Happiness") ||
            y.pop - x.pop ||
            x.at - y.at,
        ),
    ].slice(0, workforceRules.luxuryCities);
    if (served.includes(c))
      for (const key of stored.slice(0, caravanRules.distinctLuxuries)) {
        const imported = g.commerce.deals.some(
          (d) =>
            d.delivered &&
            ((d.terms.to === slot && d.terms.key === key) ||
              (d.terms.from === slot && d.terms.swap === key)),
        );
        add(
          (imported ? "Import / " : "Stock / ") + key,
          "Happiness",
          workforceRules.luxury,
        );
      }
  }
  if (c === n.cities[0]) {
    for (const u of n.units)
      add(
        b.by[u.id].name,
        "Maintenance",
        (b.by[u.id].maintenance || 0) * (n.cards.includes("P15") ? 0.85 : 1),
      );
  }
  for (const slot of staff.jobs)
    if (slot.count)
      add(
        (slot.id === "city" ? "" : b.by[slot.id].name + " / ") +
          labelText("Specialists") +
          " / " +
          slot.role,
        slot.key,
        slot.amount * slot.count,
      );
  add(labelText("Citizens"), "Science", c.pop);
  add(labelText("Citizens"), "Culture", c.pop / 2);
  add(
    labelText("Distance"),
    "Stability",
    -dist(w, w.tiles[c.at], w.tiles[n.cities[0].at]),
  );
  const calc = (k: string) =>
    apply(
      r.base[k] || 0,
      sources.filter((s) => s.m.key === k).map((s) => s.m),
      tags,
      g.turn,
    );
  const age = era(b, n);
  if (n.minor) {
    const f = g.diplomacy.factions[n.factionId];
    if (f.stage < 3) {
      add("Local gathering", "Food", 3 + Math.min(c.pop, 4));
      add("Local shelter", "Housing", 4);
      add("Local exchange", "Gold", 2);
    }
    if (f.stage === 4) {
      const [name, key, v] = frontierRules.abilities[n.minor.school];
      add(String(name), String(key), Number(v));
    }
  } else
    for (const k of [n.profile.primary, n.profile.secondary]) {
      const key = traits.traits[k][0];
      if (
        ["Gold", "Science", "Culture", "Faith", "Influence"].includes(key) &&
        calc(key) > 0
      )
        add(labels[k][0], key, bonus(n, k, age), "%");
    }
  if (!n.minor && c === n.cities[0])
    for (const o of g.nations) {
      const share = partnership(g, n, o);
      if (!share || !o.minor) continue;
      const [name, key, amount] = frontierRules.abilities[o.minor.school];
      add(o.name + " / " + name, String(key), Number(amount) * share);
    }
  if (n.cities[0] === c)
    for (const t of g.diplomacy.treaties) {
      if (
        t.status !== "active" ||
        !t.members.includes(n.factionId) ||
        (t.expires ?? Infinity) <= g.turn ||
        !t.clauses[0]?.pact
      )
        continue;
      const k = (
        {
          trade: "Gold",
          research: "Science",
          culture: "Culture",
          tolerance: "Faith",
          embassy: "Influence",
          alliance: "Production",
          protectorate: "Production",
        } as Record<string, string>
      )[t.kind];
      if (k) add("Treaty / " + t.kind, k, t.kind === "trade" ? 3 : 2);
    }
  if (n.cities[0] === c) {
    const o = g.diplomacy.office;
    if (
      o.settings.organizations &&
      o.settings.voting &&
      o.mandate &&
      o.members.includes(n.factionId) &&
      o.mandate.until > g.turn
    )
      add("Assembly initiative", o.mandate.yield, 2);
    const leagues = g.diplomacy.treaties.filter(
      (t) =>
        t.kind === "league" &&
        t.status === "active" &&
        (t.expires ?? 0) > g.turn,
    );
    const sponsors = new Set(
      leagues
        .filter((t) => t.members.includes(n.factionId))
        .map((t) => t.actor),
    );
    for (const sponsor of sponsors)
      add(
        "Scholars league",
        "Science",
        Math.min(3, leagues.filter((t) => t.actor === sponsor).length),
      );
  }
  const fatigue = Math.max(
    0,
    ...n.war.map(
      (i) =>
        relation(g, n.factionId, g.nations[i].factionId)?.fatigue?.[
          n.factionId
        ] ?? 0,
    ),
  );
  if (fatigue >= 10)
    add("War exhaustion", "Happiness", -Math.min(6, Math.floor(fatigue / 10)));
  spiritIncome(w, g, b, n, c, land, add);
  heritageIncome(w, g, b, n, c, land, add);
  const maintenance = calc("Maintenance");
  add(labelText("Maintenance"), "Gold", -maintenance);
  const cfg = workforceRules;
  const gross = calc("Food"),
    consumption = c.pop * r.consumption,
    net = gross - consumption;
  add(labelText("Population"), "Food", -consumption);
  const space = calc("Housing") - c.pop;
  add(
    labelText("Pollution"),
    "Health",
    -Math.floor(n.pollution / cfg.pollutionStep),
  );
  add(
    labelText("Overcrowding"),
    "Health",
    Math.min(0, space) * cfg.healthCrowding,
  );
  const health = calc("Health");
  add(
    labelText("Health"),
    "Happiness",
    Math.max(-cfg.illnessCap, Math.min(0, health)),
  );
  add(
    labelText("Overcrowding"),
    "Happiness",
    Math.min(0, space) * cfg.overcrowding,
  );
  add(
    "Amenity demand",
    "Happiness",
    -Math.min(cfg.demandCap, Math.floor((c.pop - 1) / cfg.populationStep)),
  );
  if (net < 0) add("Food shortage", "Happiness", -cfg.shortage);
  const h = calc("Happiness"),
    row = r.happiness.find((a) => h >= a[0]);
  add(
    labelText("Morale"),
    "Stability",
    Math.max(-cfg.moodLimit, Math.min(cfg.moodLimit, h)) *
      cfg.stabilityFromMood,
  );
  for (const [key, value] of Object.entries(n.ledger.chains))
    if (key.startsWith(c.at + ".")) {
      const name = key.split(".")[1];
      add(name, name === "Electronics" ? "Science" : "Production", value * 3);
    }
  if (
    n.known.includes("T98") &&
    operational.some((id) => ["B99", "B100", "B101"].includes(id)) &&
    n.ledger.chains[c.at + ".Batteries"]
  )
    add(labelText("Grid storage"), "Energy", 2);
  if (
    c.queue[0] &&
    ["U13", "U44", "U46", "U47", "U59", "U65", "U66", "U67", "D18"].includes(
      c.queue[0],
    )
  )
    add(labelText("Advanced manufacturing"), "Energy", -6);
  if (calc("Energy") < 0)
    add(labelText("Power shortage"), "Production", -g.economy.penalty, "%");
  if (c.unrest) add(L.unrest, "Stability", -c.unrest);
  const y: Values = Object.fromEntries(stats.map((k) => [k, calc(k)]));
  y.Stability = Math.max(0, Math.min(100, y.Stability));
  const baseProduction = Math.max(0, y.Production),
    stability = y.Stability < cfg.stabilityThreshold ? cfg.unstable : 1,
    unrest = 1 - Math.ceil(c.unrest * cfg.unrestRate) / 100,
    morale = 1 + (row?.[1] || 0) / 100;
  const efficiency = Math.min(
    cfg.maxEfficiency,
    Math.max(cfg.minEfficiency, morale * unrest * stability),
  );
  y.Production = (baseProduction * efficiency) / stability;
  y.Food = net;
  const housing =
    space <= 0 ? cfg.housingFull : space < 2 ? cfg.housingNear : 1;
  const vitality = Math.max(
    cfg.healthMin,
    Math.min(cfg.healthMax, 1 + health * cfg.healthRate),
  );
  const moodGrowth = 1 + (row?.[2] || 0) / 100;
  const growthRate =
    housing *
    Math.max(
      cfg.minEfficiency,
      Math.min(cfg.maxEfficiency, vitality * moodGrowth),
    );
  const growthFood = net <= 0 ? net : net * growthRate;
  const economy = {
    baseProduction,
    efficiency,
    stability,
    unrest,
    morale,
    gross,
    consumption,
    net,
    housing,
    vitality,
    moodGrowth,
    growthRate,
    growthFood,
    production: constructionRate(y),
  };
  return {
    y,
    sources,
    worked,
    land,
    tags,
    trade,
    maintenance,
    economy,
    staff,
    unassigned: Math.max(0, c.pop - staff.count - worked.length + 1),
  };
}
import { allowance } from "./tactics";
import { fabrication, missing, consume } from "./market";
export function replacement(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  d: Def,
) {
  if (d.kind !== "Unit") return;
  const seen = new Set([d.id]);
  const combat = military(d);
  let next = b.by[d.upgrade || ""],
    latest: Def | undefined;
  while (next && !seen.has(next.id)) {
    if (next.kind !== "Unit") break;
    if (combat) {
      // A voluntary conversion into another role need not retire a specialist.
      if (
        !military(next) ||
        next.domain !== d.domain ||
        !(
          next.role === d.role ||
          (branch(d.id) && branch(d.id) === branch(next.id)) ||
          (d.role === "coastal" && next.role === "naval")
        )
      )
        break;
      if (!reason(w, g, b, n, c, next, false, true)) latest = next;
    } else if (!reason(w, g, b, n, c, next, false, true)) {
      if (!crewRule(d.id)) return next;
      latest = next;
    }
    seen.add(next.id);
    next = b.by[next.upgrade || ""];
  }
  return latest;
}
export function modernizeQueues(w: World, g: Game, b: Book, n: Nation) {
  for (const c of n.cities)
    for (const [index, id] of c.queue.entries()) {
      const old = b.by[id];
      if (
        !old ||
        old.kind !== "Unit" ||
        (!military(old) && !crewRule(id)) ||
        !old.upgrade
      )
        continue;
      const next = replacement(w, g, b, n, c, old);
      if (!next) continue;
      c.queue[index] = next.id;
      if (n === g.nations[0])
        g.log.push(
          c.name +
            " / " +
            old.name +
            " replaced in queue by " +
            next.name +
            ". Production retained.",
        );
    }
}
export function deployment(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  d: Def,
) {
  if (airRange(d.id)) return deployAir(w, g, n, c);
  const check = stepRules(w, g, b, n, d, true),
    neighbors = getNeighbors(w, w.tiles[c.at]);
  const valid = (j: number) =>
    !check(c.at, j) &&
    (d.domain === "Sea" || d.domain === "Air" || !water(w.tiles[j]));
  if (d.domain === "Sea") return neighbors.find(valid);
  if (valid(c.at) && neighbors.some((j) => !check(c.at, j))) return c.at;
  return neighbors.find(
    (j) => valid(j) && getNeighbors(w, w.tiles[j]).some((k) => !check(j, k)),
  );
}
export function reason(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  d: Def,
  upgrading = false,
  checking = false,
) {
  if (
    d.domain === "Faith" &&
    (!enabled(g) || (d.id !== "U15" && alignment(g, n, c) === undefined))
  )
    return "Found or adopt an organized religion";
  if (d.disabled || !d.cost || /^U(22|9[1-9])$/.test(d.id))
    return labelText("Unavailable");
  const lock = worshipLock(g, b, n, c, d.id);
  if (lock && !c.built.includes(d.id)) return lock;
  if (d.id === "U4" && c.pop < 2) return P.settler;
  const miss = d.requires.filter(
    (x) => !n.known.includes(x) && !c.built.includes(x),
  );
  if (miss.length) return miss.map((i) => b.by[i].name).join(", ");
  if (d.era > era(b, n)) return b.balance.eras[d.era];
  if (d.district && !c.built.some((id) => b.by[id].name === d.district))
    return d.district;
  if (
    ["B97", "B101", "B102"].includes(d.id) &&
    !sitePower(w, territory(w, g, c), d.id)
  )
    return labelText(
      d.id === "B97"
        ? "Fresh water required"
        : d.id === "B101"
          ? "Coast required"
          : "Geothermal or volcanic terrain required",
    );
  const shortage =
    checking && d.kind === "Unit" && (military(d) || crewRule(d.id))
      ? []
      : missing(n, d);
  if (shortage.length)
    return shortage
      .map((k) =>
        discovered(b, n, k) ? k : labelText("Undiscovered material"),
      )
      .join(", ");
  if (
    d.terrain &&
    !territory(w, g, c).some((i) => w.tiles[i].terrain === d.terrain)
  )
    return d.terrain;
  if (
    !upgrading &&
    d.kind === "Unit" &&
    deployment(w, g, b, n, c, d) === undefined
  )
    return airRange(d.id)
      ? "Requires an operational local Airport or Airstrip with a free aircraft slot."
      : d.domain === "Sea"
        ? "No safe coastal deployment tile."
        : "No legal deployment with a clear exit.";
  if (
    d.kind === "Wonder" &&
    g.nations.some((o) => o.cities.some((t) => t.built.includes(d.id)))
  )
    return labelText("Already built");
  if (
    !upgrading &&
    !checking &&
    d.kind === "Unit" &&
    (military(d) || crewRule(d.id) || !c.queue.includes(d.id))
  ) {
    const newer = replacement(w, g, b, n, c, d);
    if (newer) return P.retired + " " + newer.name;
  }
  if (c.built.includes(d.id)) return labelText("Built");
  if (
    d.kind === "Wonder" &&
    n.cities.some((o) => o !== c && o.queue.includes(d.id))
  )
    return WS.reserved;
  if (d.kind === "District" || d.kind === "Wonder") {
    if (
      d.kind === "District" &&
      districtCount(c.sites) + districtCount(c.plans, d.id) >= capacity(c)
    )
      return L.full;
    if (c.plans[d.id] != null)
      return issue(w, g, c, d, c.plans[d.id], undefined, b);
    if (!choices(w, g, c, d, b).length) return L.none + " - " + requirement(d);
  }
  return "";
}
export const districtCount = (sites: Record<string, number>, except?: string) =>
  Object.keys(sites).filter((id) => id.startsWith("D") && id !== except).length;
export const capacity = (c: City) =>
  Math.ceil(c.pop / 3) + Number(c.border >= 40) + Number(c.border >= 250);
export const recovery = (n: Nation, c: City, b: Book) =>
  cfg.recovery +
  (n.units.some((u) => u.at === c.at && military(b.by[u.id]))
    ? cfg.garrison
    : 0);
export function requirement(d: Def) {
  if (d.kind === "Wonder") return wonderRequirement(d.id);
  return (
    (
      {
        D8: L.coast,
        D21: L.sea,
        D19: L.reserve,
        D17: L.flat,
        D18: L.flat,
        D1: L.farm,
      } as Record<string, string>
    )[d.id] || L.land
  );
}
export function issue(
  w: World,
  g: Game,
  c: City,
  d: Def,
  j: number,
  land = territory(w, g, c, d.id === "W14"),
  b?: Book,
) {
  if (peak(w.tiles[j]) && !["I11", "I19", "W14"].includes(d.id)) return L.land;
  if (!land.includes(j)) {
    const n = g.nations.find((n) => n.cities.includes(c));
    if (
      !n ||
      (!b
        ? d.kind !== "Road" || !!jurisdiction(w, g)(j)
        : !remoteSite(w, g, b, n, j, d))
    )
      return L.outside;
  }
  const tile = w.tiles[j],
    owner =
      b && tile.resource
        ? g.nations.find((o) => o.cities.includes(c))
        : undefined,
    t =
      b && owner && !discovered(b, owner, tile.resource)
        ? { ...tile, resource: "" }
        : tile,
    id = d.id,
    near = getNeighbors(w, t).map((i) => w.tiles[i]);
  if (
    (d.kind === "District" || d.kind === "Wonder") &&
    tile.resource &&
    !t.resource
  )
    return labelText("Unavailable");
  if (t.wonder || g.heritage.parks.includes(j)) return L.protected;
  if (
    d.kind === "Improvement" &&
    tile.resource &&
    !t.resource &&
    compatible(tile.resource, id, water(tile))
  )
    return labelText("Unavailable");
  if (d.terrain && t.terrain !== d.terrain) return d.terrain;
  if (d.kind === "Road")
    return broken(g, j, g.roads[j]) ||
      water(t) ||
      peak(t) ||
      g.nations.some((n) => n.cities.some((o) => o.at === j)) ||
      g.roads[j] === id
      ? L.land
      : "";
  if (
    j === c.at ||
    g.nations.some((n) =>
      n.cities.some(
        (o) =>
          Object.values(o.sites).includes(j) ||
          Object.entries(o.plans).some(
            ([key, i]) => i === j && (o !== c || key !== id),
          ),
      ),
    ) ||
    g.tiles[j]
  )
    return L.busy;
  if (d.kind === "Wonder") {
    if (tile.resource) return L.protected;
    return wonderFits(w, t, near, id) ? "" : wonderRequirement(id);
  }
  if (t.resource && !compatible(t.resource, id, water(t))) return L.protected;
  if (
    id === "I26" &&
    (t.relief !== "Flatland" ||
      water(t) ||
      forest(t) ||
      t.features.includes("Marsh") ||
      tile.resource)
  )
    return "Requires clear, flat, resource-free land";
  if (id === "D8")
    return t.terrain === "Coast" && near.some((a) => !water(a)) ? "" : L.coast;
  if (id === "D21") return t.terrain === "Ocean" ? "" : L.sea;
  if (water(t) !== ["I7", "I15", "I25"].includes(id)) return L.land;
  if (
    ["D17", "D18", "I1", "I16"].includes(id) &&
    t.relief !== "Flatland" &&
    !(t.resource && id.startsWith("I"))
  )
    return L.flat;
  if (
    ["D1", "I1", "I2", "I5", "I9", "I11", "I12", "I16"].includes(id) &&
    /Snow|Desert|Ice/.test(t.terrain)
  )
    return L.farm;
  if (["D19", "I8", "I21"].includes(id) && !forest(t)) return L.reserve;
  if (
    id === "I19" &&
    (!peak(t) ||
      g.roads[j] ||
      tile.resource ||
      near.some((x) => g.tiles[x.id] === "I19"))
  )
    return L.land;
  if (
    id === "I11" &&
    (g.nations.find((o) => o.cities.includes(c))?.profile.ability !==
      mountainRules.terraceAbility ||
      (t.relief !== "Hills" &&
        !(
          peak(t) &&
          !tile.resource &&
          !g.roads[j] &&
          near.some((x) => !water(x) && !peak(x))
        )))
  )
    return L.land;
  if (id === "I20" && !near.some((a) => a.terrain === "Coast")) return L.coast;
  if (["I14", "I15", "I9", "I5", "I4"].includes(id) && !t.resource)
    return L.protected;
  if (id === "I3" && !t.resource && t.relief !== "Hills") return L.land;
  return "";
}
export function projects(
  w: World,
  g: Game,
  b: Book,
  j: number,
  n = g.nations[0],
) {
  const c = n.cities.find((o) => territory(w, g, o).includes(j));
  if (
    !c ||
    !n.known.includes(cfg.tech) ||
    g.winner ||
    g.nations.some(
      (o) =>
        o !== n &&
        o.units.some((u) => u.at === j && b.by[u.id].domain !== "Faith"),
    )
  )
    return [];
  const land = territory(w, g, c);
  return b.items.filter(
    (d) =>
      d.kind === "Improvement" &&
      !engineeringOnly(d.id) &&
      !d.disabled &&
      d.requires.every((i) => n.known.includes(i)) &&
      !issue(w, g, c, d, j, land, b),
  );
}
export function contract(
  w: World,
  g: Game,
  b: Book,
  j: number,
  id: string,
  n = g.nations[0],
) {
  const d = projects(w, g, b, j, n).find((x) => x.id === id);
  if (!d || n.gold < cfg.contract + d.cost) return false;
  n.gold -= cfg.contract + d.cost;
  g.tiles[j] = id;
  return true;
}
export function choices(w: World, g: Game, c: City, d: Def, b?: Book) {
  const land = territory(w, g, c, d.id === "W14");
  const mountainScore =
    d.id === "D4" ||
    !!(
      b &&
      mountainYields[d.id] &&
      g.nations.some(
        (n) =>
          n.cities.includes(c) &&
          n.cities.some((o) => working(g, b, n, o, "W14")),
      )
    );
  return land
    .filter((j) => !issue(w, g, c, d, j, land, b))
    .map((j) => {
      const t = w.tiles[j];
      const score =
        Number(!!roadAt(g, j)) * 2 +
        Number(d.id === "D1" && fresh(w, t)) * 4 +
        getNeighbors(w, t).reduce(
          (s, i) =>
            s +
            Number(fresh(w, w.tiles[i])) +
            Number(i === c.at || Object.values(c.sites).includes(i)) * 2 +
            Number(mountainScore && peak(w.tiles[i])) * 3,
          0,
        );
      return { j, score };
    })
    .sort((a, b) => b.score - a.score || a.j - b.j);
}
export function finish(w: World, g: Game, b: Book, n: Nation, c: City, d: Def) {
  if (reason(w, g, b, n, c, d)) return false;
  if (d.kind === "Unit") {
    const at = deployment(w, g, b, n, c, d);
    if (at === undefined) return false;
    n.units.push(unit(d.id, at, b));
    n.units.at(-1)!.mp = allowance(d, n);
    if (
      d.role === "mounted" &&
      branch(d.id) &&
      c.built.includes("B104") &&
      c.sites.D10 != null &&
      online(g, b, c, "B104") &&
      !b.by.B104.disabled &&
      !n.ledger.off[c.at]?.includes("B104")
    )
      n.units.at(-1)!.xp += cavalry.stableXP;
    if (d.domain === "Faith" && d.id !== "U15")
      n.units.at(-1)!.alignment = alignment(g, n, c);
    if (d.id === "U4") {
      loseCitizen(c);
      n.settlers++;
      c.history.push(g.turn + " / " + P.lost);
    }
    if (
      d.domain === "Civil" &&
      d.charges &&
      n.cities.some((x) => x.built.includes("W2"))
    )
      n.units.at(-1)!.charges += abilities.charges;
  } else {
    c.built.push(d.id);
    if (d.id === "W13")
      n.cities.forEach((x) => (x.pop += abilities.population));
    if (d.kind === "Wonder") {
      for (const o of g.nations)
        for (const other of o.cities) {
          if (other === c || !other.queue.includes(d.id)) continue;
          other.queue = other.queue.filter((key) => key !== d.id);
          delete other.plans[d.id];
          if (o === g.nations[0])
            g.log.push(
              other.name + " / " + d.name + " / " + labelText("Already built"),
            );
        }
    }
    if (d.kind === "District" || d.kind === "Wonder") {
      c.sites[d.id] = c.plans[d.id] ?? choices(w, g, c, d, b)[0].j;
      delete c.plans[d.id];
    }
  }
  if (institutions.includes(d.id) || d.id === "D5") remember(g, b, n, c);
  consume(n, d);
  launched(g, n, d.id);
  c.history.push(g.turn + " · " + d.name);
  if (n === g.nations[0]) g.log.push(c.name + " · " + d.name);
  return true;
}
export function move(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  if (u.caravan) return false;
  if (fight(w, g, b, n, u, j)) {
    u.journey = undefined;
    if (u.at === j) {
      reveal(w, n, b);
      discover(w, g, b, n);
    }
    return true;
  }
  if (!walk(w, g, b, n, u, j)) return false;
  u.journey = undefined;
  return true;
}
// Movement orders never dispatch combat, even if the board changes mid-route.
export function walk(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  if (g.winner || !openStep(w, g, b, n, u, j)) return false;
  const { cost } = movement(w, g, b, u, j);
  const from = u.at;
  const left = Math.max(0, Math.round((u.mp - cost) * 100) / 100);
  sail(w, g, b, n, u, j);
  u.at = j;
  u.stance = "ready";
  u.mp = left;
  if (airRange(u.id)) landed(w, g, n, u);
  reveal(w, n, b);
  discover(w, g, b, n);
  if (b.by[u.id].domain !== "Faith") crossing(w, g, n, u, from);
  return true;
}
export function found(w: World, g: Game, n: Nation, u: Unit) {
  if (
    u.mp <= 0 ||
    u.id !== "U4" ||
    (jurisdiction(w, g)(u.at)?.n ?? n) !== n ||
    water(w.tiles[u.at]) ||
    g.nations.some((o) =>
      o.cities.some((c) => dist(w, w.tiles[c.at], w.tiles[u.at]) < 3),
    )
  )
    return false;
  n.cities.push(city(u.at, n.name + " " + (n.cities.length + 1)));
  n.units.splice(n.units.indexOf(u), 1);
  borderEvent(w, g, n, n.cities.at(-1)!, "settlement");
  return true;
}

export function refit(w: World, g: Game, b: Book, n: Nation, c: City, u: Unit) {
  const old = b.by[u.id],
    d = b.by[old.upgrade || ""];
  if (
    g.winner ||
    !d ||
    d.kind !== "Unit" ||
    u.caravan ||
    !g.nations.includes(n) ||
    !n.cities.includes(c) ||
    !n.units.includes(u) ||
    reason(w, g, b, n, c, d, true) ||
    (airRange(d.id) &&
      !(airRange(old.id)
        ? onStation(w, g, n, u)
        : deployAir(w, g, n, c) != null)) ||
    restricted(d, w.tiles[u.at])
  )
    return false;
  const gold = Math.max(0, price(w, g, b, n, d) - price(w, g, b, n, old)) * 2;
  if (n.gold < gold || !consume(n, d)) return false;
  n.gold -= gold;
  u.journey = undefined;
  if (airRange(d.id) && !airRange(old.id)) {
    u.at = deployAir(w, g, n, c)!;
    u.flight = parked(u.at);
  }
  u.id = d.id;
  if (crewRule(d.id)) u.charges = d.charges ?? 0;
  u.mp = 0;
  return true;
}

export function airbase(w: World, g: Game, n: Nation, j: number) {
  return bases(w, g, n).some((x) => x.at === j && x.online);
}
