import { migrateAir } from "./aviation";
import { snapshot, resultSchema } from "./victory";
import { validateTraining } from "./formations";
import { remember, institutions } from "./worship";
import { reconcileWorkers } from "./staff";
import { modernizeQueues, territory } from "./engine";
import { priorities } from "../engine/commerce";
import { walls } from "./condition";
import { job } from "./staff";
import { snapshots } from "../engine/architecture";
import { validateSpirit } from "./spirit";
import { religion } from "../engine/religion";
import { seedCulture, validateCulture, reconcile } from "./heritage";
import { heritage } from "../engine/heritage";
import { validateCommerce } from "./commerce";
import { commerce } from "../engine/commerce";
import {
  settings,
  ledger,
  geology,
  freshLedger,
  migrateEconomy,
} from "./ledger";
import { levels, focuses, profile, create, configure } from "./profile";
import { migrateCommunities } from "./communities";
import { initialize } from "./diplomacy";
import { schema as dipSchema, emptyDiplomacy } from "./factions";
import { discover } from "./contacts";
import { community, frontier } from "../engine/frontier";
import { z } from "zod";
import { peak, World } from "../engine/model";
import { Book } from "./rules";
import { choices, type Game } from "./engine";
export function readGame(raw: unknown, w: World, b: Book): Game {
  const num = z.number(),
    str = z.string(),
    natural = num.int().nonnegative(),
    place = natural.max(w.tiles.length - 1),
    ref = str.refine((i) => !!b.by[i]),
    ids = ref.array(),
    values = z.record(str, num);
  const city = z
    .object({
      at: place,
      name: str,
      pop: natural.positive(),
      hp: num.default(100),
      food: num,
      work: num,
      focus: str.default(""),
      management: z.enum(["Tiles", "Manual", "Automatic"]).default("Tiles"),
      minimumFood: natural.max(10).default(0),
      locks: z.record(str, natural).default({}),
      pins: place.array().default([]),
      manual: place.array().default([]),
      specialists: natural.default(0),
      staff: z.record(ref, natural.positive().max(100)).default({}),
      queue: ids,
      built: ids.transform((ids) =>
        ids.filter(
          (id, i) =>
            !(id === "D5" || institutions.includes(id)) ||
            ids.indexOf(id) === i,
        ),
      ),
      conversion: str.default(""),
      sanctuaries: z
        .record(
          ref,
          z.object({
            faith: z.number().int().min(-1),
            turn: natural,
            era: natural,
          }),
        )
        .default({}),
      rewarded: natural.array().default([]),
      repair: str.default(""),
      occupation: natural.default(0),
      saleTurn: num.int().default(-1),
      paid: z.record(str, natural).default({}),
      hitTurn: z.number().int().default(-1),
      unrest: natural.max(100).default(0),
      plans: z.record(ref, place).default({}),
      sites: z.record(ref, place),
      followers: z.record(str, natural),
      history: str.array(),
      border: num,
      outposts: place.array().default([]),
    })
    .refine(
      (c) =>
        c.specialists <= c.pop &&
        Object.values(c.staff).reduce((a, v) => a + v, 0) <= c.specialists &&
        Object.entries(c.staff).every(
          ([id, count]) => count <= (job(c, b, id)?.limit ?? 0),
        ) &&
        Object.values(c.followers).reduce((s, x) => s + x, 0) <= c.pop,
    );
  const unit = z
    .object({
      id: ref,
      at: place,
      caravan: natural.default(0),
      priority: z.enum(priorities).default("Manual"),
      assignment: z
        .object({
          role: str,
          target: place.optional(),
          since: natural,
          stuck: natural,
          status: str,
          objective: str,
        })
        .optional(),
      mp: num,
      liftTurn: num.default(-1),
      flight: z
        .object({
          base: z.union([place, z.literal(-1)]),
          left: natural.min(1).max(2),
          mission: str,
        })
        .optional(),
      alignment: natural.optional(),
      resolve: natural.max(100).default(100),
      training: str.default(""),
      // Legacy group links are stripped. Friendly stacks are legal deployment cells.
      voyage: z
        .object({
          owner: str,
          at: place,
          sheet: num.int(),
          track: z.record(z.string().regex(/^\d+$/), num.int()),
        })
        .optional(),
      journey: z
        .object({ to: place, paused: z.string().default("") })
        .optional(),
      supportTurn: natural.default(0),
      struck: z.boolean().default(false),
      stance: z.enum(["ready", "fortified", "resting"]).default("ready"),
      hp: num,
      xp: num,
      promotions: z
        .array(z.enum(["field", "assault", "guard"]))
        .max(4)
        .default([]),
      person: z.string().default(""),
      charges: natural,
    })
    .transform((x) => ({
      ...x,
      flight: x.flight,
      voyage: x.voyage,
      journey: x.journey,
      alignment: x.alignment,
      assignment: x.assignment,
    }));
  const nation = z
    .object({
      minor: community.extend({ origin: place, home: place }).optional(),
      profile: profile.default(() => create(w.seed, 0)),
      factionId: str.default(""),
      name: str,
      cities: city.array(),
      // Discard obsolete army containers while retaining every individual unit.
      captives: z
        .array(z.object({ from: natural, turn: natural, unit }))
        .default([]),
      units: unit.array(),
      gold: num,
      known: ids,
      queue: ids,
      points: values,
      gov: ref,
      cards: ids,
      beliefs: ids,
      religion: str,
      symbol: str,
      settlers: natural,
      stock: z.record(str, num.nonnegative()),
      ledger: ledger.default(freshLedger),
      influence: num,
      tourism: num,
      pollution: num,
      seen: place.array(),
      routes: natural.array(),
      war: natural.array(),
      heroes: ids,
      renown: num,
    })
    .transform((n) => ({ ...n, minor: n.minor }));
  const parsed = migrateEconomy(
    z
      .object({
        frontier: frontier.default(() =>
          frontier.parse({ density: "Disabled" }),
        ),
        difficulty: z.enum(levels).default("Normal"),
        diplomacy: dipSchema.default(emptyDiplomacy),
        nations: nation.array().min(1).max(28),
        turn: natural.positive(),
        airlifts: z
          .record(str, z.object({ turn: natural, count: natural }))
          .default({}),
        speed: str.refine((k) => Array.isArray(b.balance.speeds[k])),
        tiles: z.record(str, ref),
        roads: z.record(str, ref),
        log: str.array(),
        damage: z
          .record(
            z.string().regex(/^\d+:[BDIA]\d+$/),
            z.object({
              hp: z.number().min(0).lt(100),
              mode: z.enum(["damaged", "pillaged", "repairing"]),
            }),
          )
          .default({}),
        observed: snapshots.default({}),
        spirit: religion.default(() => religion.parse({})),
        heritage: heritage.default(() => heritage.parse({})),
        commerce: commerce.default(() => commerce.parse({})),
        economy: settings.default(() => settings.parse({})),
        deposits: geology.default({}),
        recap: z
          .object({
            start: natural,
            end: natural,
            completed: z.record(str, ref),
          })
          .default({ start: 0, end: 0, completed: {} }),
        winner: str,
        result: resultSchema.nullable().default(null),
      })
      .parse(raw),
  );
  for (const f of Object.values(parsed.diplomacy.factions)) {
    f.cities = city.array().parse(f.cities);
    f.units = unit.array().parse(f.units);
    place.array().parse(f.territory);
  }
  migrateCommunities(w, parsed, b);
  const majors = parsed.nations.filter((n) => !n.minor);
  if (
    !majors.length ||
    majors.length > 4 ||
    parsed.nations.slice(0, majors.length).some((n) => n.minor)
  )
    throw Error("Invalid major slots");
  for (const n of parsed.nations)
    if (n.minor) {
      const f = parsed.diplomacy.factions[n.factionId];
      if (
        !f ||
        f.kind === "major" ||
        n.cities.length > 1 ||
        n.cities.some((c) => c.at !== n.minor!.home) ||
        n.minor.acted > parsed.turn ||
        Object.keys({
          ...n.minor.tribute,
          ...n.minor.protection,
          ...n.minor.aid,
        }).some((k) => !Object.hasOwn(parsed.diplomacy.factions, k))
      )
        throw Error("Invalid independent faction");
    }
  for (const n of parsed.nations) validateTraining(n);
  initialize(parsed, b);
  validateCommerce(w, parsed);
  const old = z
    .object({ nations: z.array(z.object({ profile: z.unknown().optional() })) })
    .parse(raw);
  parsed.nations.forEach((n, i) => {
    if (!n.minor && old.nations[i]?.profile === undefined) {
      const primary = focuses.find(
        (k) => k === parsed.diplomacy.factions[n.factionId].specialization,
      );
      const initial = create(w.seed, i);
      n.profile = primary
        ? create(w.seed, i, {
            primary,
            secondary:
              primary === initial.secondary
                ? initial.primary
                : initial.secondary,
          })
        : initial;
    }
  });
  for (const key of Object.keys(parsed.damage)) {
    const [j, id] = key.split(":");
    if (!w.tiles[+j] || !b.by[id] || walls.includes(id))
      throw Error("Invalid infrastructure damage");
  }
  configure(parsed, w.seed);
  // Older queues predate selected wonder sites. Keep completed legacy wonders at the center.
  for (const n of parsed.nations)
    for (const c of n.cities)
      for (const id of (c.queue = c.queue.filter((k) => k !== "U22"))) {
        if (id === "W14" && c.plans[id] != null && !peak(w.tiles[c.plans[id]]))
          delete c.plans[id];
        if (b.by[id].kind !== "Wonder" || c.plans[id] != null) continue;
        const site = choices(w, parsed, c, b.by[id], b)[0];
        if (site) c.plans[id] = site.j;
      }
  for (const f of Object.values(parsed.diplomacy.factions))
    if (
      f.kind === "cityState" &&
      Object.values(parsed.diplomacy.pairs).some(
        (r) =>
          (r.a === f.id || r.b === f.id) &&
          parsed.diplomacy.factions[r.a === f.id ? r.b : r.a]?.kind === "major",
      )
    )
      parsed.heritage.discoveries["state:" + f.id] ??= {
        by: "",
        turn: 0,
        reward: "",
      };
  discover(w, parsed, b, undefined, true);
  if (raw && typeof raw === "object" && !("heritage" in raw))
    seedCulture({ ...w, heritageSetup: undefined }, parsed, b);
  reconcile(parsed);
  validateCulture(w, parsed, b);
  validateSpirit(
    w,
    parsed,
    b,
    !!raw && typeof raw === "object" && !("spirit" in raw),
  );
  for (const n of parsed.nations)
    for (const c of n.cities) {
      for (const [id, r] of Object.entries(c.sanctuaries))
        if (
          !institutions.includes(id) ||
          !c.built.includes(id) ||
          r.turn > parsed.turn ||
          (r.faith >= 0 && !parsed.spirit.faiths[r.faith])
        )
          throw Error("Invalid religious building history");
      remember(parsed, b, n, c, true);
      reconcileWorkers(c, b, parsed, territory(w, parsed, c));
    }
  for (const n of parsed.nations) modernizeQueues(w, parsed, b, n);
  if (parsed.winner && !parsed.result) {
    const parts = parsed.winner.split(" \u00b7 ");
    const type = parts.length > 1 ? parts.pop()! : "Legacy";
    parsed.result = snapshot(
      w,
      parsed,
      b,
      parts.join(" \u00b7 "),
      type,
      Math.max(1, parsed.turn - 1),
    );
  }
  migrateAir(w, parsed, b);
  return parsed;
}

// Translate only built-in labels from the first release, leaving custom names alone.
const legacy: Record<string, string> = {
  "\u041e\u0441\u043d\u043e\u0432\u0430\u043d \u0433\u043e\u0440\u043e\u0434":
    "City founded",
  "\u0410\u0432\u0440\u043e\u0440\u0430": "Aurora",
  "\u041b\u0430\u0437\u0443\u0440\u044c": "Azure",
  "\u041e\u0445\u0440\u0430": "Ochre",
  "\u041a\u0435\u0434\u0440": "Cedar",
  "\u0421\u043e\u043b\u043d\u0435\u0447\u043d\u044b\u0439": "Sunhaven",
  "\u0410\u043a\u0432\u0430\u043c\u0430\u0440\u0438\u043d": "Aquamarine",
  "\u0420\u0430\u0441\u0441\u0432\u0435\u0442": "Daybreak",
  "\u0412\u0435\u0440\u0445\u043e\u0432\u044c\u0435": "Highlands",
  "\u041f\u0443\u0442\u044c": "Path",
  "\u041e\u0441\u043d\u043e\u0432\u0430\u043d\u0430 \u0441\u0442\u043e\u043b\u0438\u0446\u0430":
    "Capital founded",
  "\u041d\u0430\u0441\u0435\u043b\u0435\u043d\u0438\u0435": "Population",
  "\u041f\u043e \u043e\u0447\u043a\u0430\u043c": "Score",
  "\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u043a\u0430": "Economic",
  "\u0414\u0438\u043f\u043b\u043e\u043c\u0430\u0442\u0438\u044f": "Diplomatic",
  "\u041d\u0430\u0443\u0447\u043d\u0430\u044f": "Scientific",
  "\u041a\u0443\u043b\u044c\u0442\u0443\u0440\u043d\u0430\u044f": "Cultural",
  "\u0420\u0435\u043b\u0438\u0433\u0438\u043e\u0437\u043d\u0430\u044f":
    "Religious",
  "\u0414\u0438\u043f\u043b\u043e\u043c\u0430\u0442\u0438\u0447\u0435\u0441\u043a\u0430\u044f":
    "Diplomatic",
  "\u042d\u043a\u043e\u043d\u043e\u043c\u0438\u0447\u0435\u0441\u043a\u0430\u044f":
    "Economic",
  "\u0422\u0435\u0440\u0440\u0438\u0442\u043e\u0440\u0438\u0430\u043b\u044c\u043d\u0430\u044f":
    "Territorial",
  "\u042d\u043a\u043e\u043b\u043e\u0433\u0438\u0447\u0435\u0441\u043a\u0430\u044f":
    "Ecological",
};
export function upgradeGame(g: Game) {
  g.damage ??= {};
  const convert = (s: string) =>
    s.replace(/[\u0400-\u04ff]+(?: [\u0400-\u04ff]+)*/g, (v) => legacy[v] ?? v);
  for (const n of g.nations) {
    n.name = convert(n.name);
    for (const u of n.units) {
      u.resolve ??= 100;
      u.caravan ??= 0;
      u.priority ??= "Manual";
      u.stance ??= "ready";
      u.promotions ??= [];
    }
    n.religion = convert(n.religion);
    for (const c of n.cities) {
      c.staff ??= {};
      c.management ??= "Tiles";
      c.locks ??= {};
      c.pins ??= [];
      c.minimumFood ??= 0;
      c.plans ??= {};
      c.unrest ??= 0;
      c.rewarded ??= [];
      c.repair ??= "";
      c.saleTurn ??= -1;
      c.paid ??= {};
      c.hitTurn ??= -1;
      c.occupation ??= 0;
      c.hp ??= 100;
      c.name = convert(c.name);
      c.history = c.history.map(convert);
    }
  }
  g.winner = convert(g.winner);
  g.log = g.log.map(convert);
  migrateEconomy(g);
  return initialize(g);
}
