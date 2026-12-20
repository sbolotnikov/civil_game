import { spiritual } from "../engine/religion";
import { religiousGoal } from "./spirit";
import { options } from "../engine/heritage";
import { venues, collection, theme } from "./heritage";
import { tradeRules } from "../engine/commerce";
import { policies } from "../engine/politics";
import { it, expect } from "vitest";
import { writeFileSync } from "node:fs";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { standard as b, tracks } from "./rules";
import { seedCommunities, minors, factionOf } from "./communities";
import { frontier } from "../engine/frontier";
import { start, era } from "./engine";
import { score, turn } from "./turn";
import { diagnostics, firstContact, setRoute } from "./diplomacy";
import { goals } from "./goals";
import { levels, focuses, type Focus } from "./profile";
import { colors } from "./Colors";
import { z } from "zod";
const combinations: [Focus, Focus][] = [
  ["science", "industry"],
  ["commerce", "diplomacy"],
  ["religion", "culture"],
  ["military", "expansion"],
  ["industry", "commerce"],
  ["culture", "science"],
  ["expansion", "diplomacy"],
  ["diplomacy", "religion"],
];
const scenario = z.object({
  stocked: z.boolean().default(false),
  strain: z.number().min(0.25).max(4).default(1),
  commerce: tradeRules.optional(),
  politics: policies.optional(),
  seed: z.string(),
  spiritual: spiritual.optional(),
  culture: options.optional(),
  frontier: frontier.optional(),
  width: z.number().int().min(40).max(200).default(50),
  height: z.number().int().min(30).max(150).default(36),
  endless: z.boolean().default(false),
  turns: z.number().int().min(1).max(500).default(100),
  difficulty: z.enum(levels).default("Normal"),
  count: z.number().int().min(2).max(4).default(4),
  abundance: z.number().min(0).max(100).default(38),
  age: z.number().int().min(0).max(8).default(0),
  pairs: z.array(z.tuple([z.enum(focuses), z.enum(focuses)])).optional(),
});
function run(input: unknown) {
  const s = scenario.parse(input);
  const w = generateWorld({
    ...defaults,
    seed: s.seed,
    width: s.width,
    height: s.height,
    abundance: s.abundance,
  });
  const g = start(
    w,
    b,
    "Standard",
    -1,
    s.pairs?.map(([primary, secondary], i) => ({
      primary,
      secondary,
      style: "Balanced",
      name: primary,
      leader: "",
      flag: String(i),
      color: colors[i],
    })),
    s.difficulty,
    s.count,
  );
  if (s.spiritual) g.spirit.rules = s.spiritual;
  if (s.culture) g.heritage.rules = s.culture;
  const stats = g.nations.map((n) => {
    if (s.age) {
      n.known = b.items
        .filter(
          (d) =>
            tracks.includes(d.kind as (typeof tracks)[number]) &&
            !d.disabled &&
            d.era < s.age,
        )
        .map((d) => d.id);
      n.queue = [];
    }
    g.diplomacy.factions[n.factionId].controller = "ai";
    return {
      extracted: 0,
      shortages: 0,
      idleCities: 0,
      blocked: 0,
      recruited: 0,
      founded: 0,
      emergencies: 0,
    };
  });
  if (s.frontier) {
    g.frontier = s.frontier;
    seedCommunities(w, g, b);
  }
  if (s.commerce) g.commerce.rules = s.commerce;
  g.economy.difficulty = s.strain;
  if (s.stocked) {
    for (const [i, n] of g.nations.entries()) {
      if (n.minor) continue;
      n.known = [...new Set([...n.known, "T13", "T25", "C9", "T59"])];
      n.stock[i % 2 ? "Coal" : "Iron"] = 18;
      n.gold = 400;
      if (i % 2) {
        const a = g.nations[i - 1].factionId;
        firstContact(g, a, n.factionId, "intro");
        setRoute(g, a, n.factionId, true);
      }
    }
  }
  const totals = {
    production: 0,
    consumption: 0,
    shortage: 0,
    delays: 0,
    embargo: 0,
  };

  if (s.politics) g.diplomacy.office.settings = s.politics;
  const checkpoints = [];
  const recruited = new Map<string, number>();

  let elapsed = 0,
    max = 0;
  for (let i = 1; i <= s.turns && !g.winner; i++) {
    const units = g.nations.map((n) => new Set(n.units)),
      cities = g.nations.flatMap((n) => n.cities);
    const before = performance.now();
    turn(w, g, b, true);
    if (s.endless) g.winner = "";
    const ms = performance.now() - before;
    elapsed += ms;
    if (s.commerce) {
      for (const n of g.nations)
        for (const v of Object.values(n.ledger.last)) {
          totals.production += v.production;
          totals.consumption += v.consumption;
          totals.shortage += v.unmet;
        }
      totals.delays += g.commerce.deals.filter(
        (d) => d.state === "Delayed",
      ).length;
      totals.embargo += g.diplomacy.treaties.filter(
        (t) => t.status === "active" && t.kind === "embargo",
      ).length;
    }
    g.nations.forEach((n, j) => {
      if (n.minor && units[j])
        recruited.set(
          n.factionId,
          (recruited.get(n.factionId) ?? 0) +
            n.units.filter((u) => !units[j].has(u) && b.by[u.id].str).length,
        );
    });
    max = Math.max(max, ms);
    g.nations.slice(0, stats.length).forEach((n, j) => {
      const r = stats[j];
      r.extracted += Object.values(n.ledger.last).reduce(
        (s, x) => s + x.production,
        0,
      );
      r.shortages += Number(n.profile.needs.length > 0);
      r.idleCities += n.cities.filter((c) => !c.queue.length && !c.work).length;
      r.blocked += n.profile.orders.filter((x) => x.includes("blocked")).length;
      r.recruited += n.units.filter((u) => !units[j].has(u)).length;
      r.founded += n.cities.filter((c) => !cities.includes(c)).length;
      r.emergencies += Number(!!n.profile.emergency);
    });
    if ([25, 50, 100, 200, 500, s.turns].includes(i) || g.winner) {
      expect(diagnostics(g)).toEqual([]);
      const events = Object.values(g.diplomacy.pairs).flatMap((r) => r.history);
      const communities = g.nations.filter((o) => o.minor);
      const durations = communities.flatMap((o) => {
        const h = o.minor!.history,
          line = h.find((x) => x.includes("Became City-state"));
        return line ? [parseInt(line) - parseInt(h[0])] : [];
      });
      const history = communities.flatMap((o) => o.minor!.history);
      const count = (action: string) =>
        history.filter((x) => x.includes(action)).length;
      const db = g.diplomacy,
        offers = db.intentions.filter((p) => p.terms?.pact),
        signed = db.treaties,
        spans = Object.values(db.pairs).flatMap((r) =>
          r.history
            .filter((e) => e.type === "peace")
            .flatMap((e) => {
              const war = r.history.findLast(
                (p) => p.type === "war" && p.turn <= e.turn,
              );
              return war ? [e.turn - war.turn] : [];
            }),
        );
      const h = g.heritage,
        slots = g.nations.flatMap((n) =>
          n.cities.flatMap((c) =>
            venues(n, c).map((v) => ({ ...v, items: collection(g, c, v.id) })),
          ),
        );
      checkpoints.push({
        spiritual: s.spiritual
          ? {
              ...g.spirit.metrics,
              prophets: Object.keys(h.hall).filter((k) =>
                k.startsWith("Prophet"),
              ).length,
              relics: Object.values(h.works).filter((x) => x.role === "Prophet")
                .length,
              agreements: db.treaties.filter((t) => t.kind === "tolerance")
                .length,
              religions: Object.entries(g.spirit.faiths).map(([k, f]) => ({
                name: f.name,
                turn: f.turn,
                holy: f.holy,
                beliefs: [f.founder, f.follower, f.worship, f.enhancement],
                ...religiousGoal(g, b, +k),
              })),
              units: g.nations.map((n) =>
                n.units
                  .filter((u) => b.by[u.id].domain === "Faith")
                  .map((u) => u.id),
              ),
              pressure: Object.values(g.spirit.cities).reduce(
                (v, c) =>
                  v + Object.values(c.pressure).reduce((a, x) => a + x, 0),
                0,
              ),
            }
          : undefined,
        culture: s.culture
          ? {
              ...h.metrics,
              people: Object.keys(h.hall).length,
              unused: Object.values(h.hall).reduce((a, x) => a + x.left, 0),
              agreements: g.diplomacy.treaties.filter(
                (t) => t.kind === "culture",
              ).length,
              parks: h.parks.length,
              works: Object.keys(h.works).length,
              sites: Object.keys(h.sites).filter((j) =>
                g.nations.some((n) => n.seen.includes(+j)),
              ).length,
              artifacts: Object.values(h.sites).filter((x) => x.dug).length,
              museums: slots.filter((x) => ["B62", "B63", "B69"].includes(x.id))
                .length,
              capacity: slots.reduce((a, x) => a + x.capacity, 0),
              used: slots.reduce((a, x) => a + x.items.length, 0),
              themes: slots.filter((x) => theme(x.items, x.capacity)).length,
              nations: g.nations
                .filter((n) => !n.minor)
                .map((n, i) => ({
                  culture: h.pools[i]?.domestic,
                  tourism: n.tourism,
                  influence: { ...h.pools[i]?.reach },
                  streak: h.pools[i]?.streak,
                })),
            }
          : undefined,
        commerce: s.commerce
          ? {
              ...totals,
              surplus: g.nations.map((n) =>
                Object.values(n.stock).reduce((s, q) => s + q, 0),
              ),
              completed: g.commerce.deals.filter((d) => d.state === "Completed")
                .length,
              spot: g.commerce.deals.filter(
                (d) => d.terms.count === 1 && d.delivered,
              ).length,
              minorExports: g.commerce.deals.filter(
                (d) => g.nations[d.terms.from].minor && d.delivered,
              ).length,
              meanDuration:
                g.commerce.deals.reduce(
                  (v, d) => v + (d.terms.count - 1) * d.terms.interval + 1,
                  0,
                ) / Math.max(1, g.commerce.deals.length),
              routes: g.commerce.routes.map((l) => [
                l.id,
                l.mode,
                l.path.length,
                l.capacity,
                l.blocked,
              ]),
              deals: g.commerce.deals.length,
              delivered: g.commerce.cargo.filter((s) => s.state === "Delivered")
                .length,
              moving: g.commerce.cargo.filter((s) => s.state === "Moving")
                .length,
              defaults: g.commerce.deals.filter((d) => d.state === "Defaulted")
                .length,
              recurring: g.commerce.deals.filter((d) => d.terms.count > 1)
                .length,
              prices: { ...g.commerce.prices },
              stats: structuredClone(g.commerce.stats),
            }
          : undefined,
        diplomacy: s.politics
          ? {
              proposals: offers.length,
              accepted: offers.filter((p) => p.status === "fulfilled").length,
              rejected: offers.filter((p) => p.status === "rejected").length,
              counters: offers.filter((p) => p.terms?.round).length,
              expired: signed.filter((t) => t.status === "expired").length,
              renewals: signed.filter((t, i) =>
                signed
                  .slice(0, i)
                  .some(
                    (x) =>
                      x.kind === t.kind &&
                      x.members.every((id) => t.members.includes(id)),
                  ),
              ).length,
              violations: signed.filter((t) => t.status === "violated").length,
              meanConflict: spans.length
                ? spans.reduce((a, b) => a + b, 0) / spans.length
                : null,
              politics: db.office,
              agreements: signed.reduce<Record<string, number>>((s, t) => {
                s[t.kind] = (s[t.kind] ?? 0) + 1;
                return s;
              }, {}),
              partners: signed.filter((t) =>
                t.members.some((id) => db.factions[id].kind === "cityState"),
              ).length,
            }
          : undefined,
        turn: i,
        communities: s.frontier
          ? {
              active: minors(g).length,
              totalActive: g.nations.filter((n) => n.cities.length).length,
              spawned: communities.length,
              destroyed: count("Camp destroyed"),
              conquests: count("Conquered by"),
              restored: count("Independence restored"),
              integrated: count("Joined "),
              raids: count("Raid on "),
              tribute: count(" / tribute"),
              hires: count(" / hire"),
              aid: count(" / aid"),
              completed: count(" / quest"),
              peaceful: Object.values(g.diplomacy.pairs).filter(
                (r) =>
                  r.state === "peace" &&
                  [r.a, r.b].some((x) => x.startsWith("community-")),
              ).length,
              recruited: [...recruited.values()].reduce((s, v) => s + v, 0),
              meanTurnsToState: durations.length
                ? durations.reduce((s, v) => s + v, 0) / durations.length
                : null,

              stages: [0, 1, 2, 3, 4].map(
                (stage) =>
                  minors(g).filter((o) => factionOf(g, o).stage === stage)
                    .length,
              ),
              records: g.nations
                .filter((n) => n.minor)
                .map((n) => ({
                  id: n.factionId,
                  name: n.name,
                  stage: factionOf(g, n).stage,
                  status: factionOf(g, n).status,
                  type: n.minor!.type,
                  ability: n.minor!.school,
                  pop: n.cities[0]?.pop ?? 0,
                  gold: Math.round(n.gold),
                  units: n.units.length,
                  structures: n.cities[0]?.built,
                  stock: n.stock,
                  techs: n.known.length,
                  progress: Math.round(n.minor!.progress),
                  history: n.minor!.history.slice(),
                })),
              interactions: events
                .filter(
                  (e) =>
                    e.actor.startsWith("community-") ||
                    e.target.startsWith("community-"),
                )
                .reduce<Record<string, number>>((s, e) => {
                  const k = String(e.context.action ?? e.type);
                  s[k] = (s[k] || 0) + 1;
                  return s;
                }, {}),
            }
          : undefined,
        contacts: Object.keys(g.diplomacy.pairs).length,
        intentions: g.diplomacy.intentions.length,
        wars: events.filter((e) => e.type === "war").length,
        peace: events.filter((e) => e.type === "peace").length,
        eliminated: g.nations.filter((n) => !n.cities.length).length,
        msPerTurn: +(elapsed / i).toFixed(2),
        peakMs: +max.toFixed(1),
        nations: g.nations.slice(0, stats.length).map((n, j) => {
          const built = n.cities
            .flatMap((c) => c.built)
            .map((id) => b.by[id].kind);
          return {
            ...stats[j],
            primary: n.profile.primary,
            secondary: n.profile.secondary,
            cities: n.cities.length,
            pop: n.cities.reduce((s, c) => s + c.pop, 0),
            tech: n.known.filter((k) => k.startsWith("T")).length,
            age: era(b, n),
            gold: Math.round(n.gold),
            score: score(n),
            explored: n.seen.length,
            buildings: built.filter((x) => x === "Building").length,
            districts: built.filter((x) => x === "District").length,
            wonders: built.filter((x) => x === "Wonder").length,
            stock: Object.keys(n.stock).length,
            objective: n.profile.objective,
            idle: n.profile.idle,
            progress: goals(g, b, n).map((x) => x.value + "/" + x.total),
          };
        }),
      });
    }
  }
  return { scenario: s, winner: g.winner, checkpoints };
}
it.runIf(!!process.env.AI_LEAGUE)(
  "reports full AI matches",
  () => {
    const cases =
      process.env.AI_LEAGUE === "standard"
        ? ["atlas", "delta"].flatMap((seed, i) =>
            [0, 4].map((offset) => ({
              seed,
              pairs: combinations.slice(offset, offset + 4),
              turns: i ? 100 : 200,
            })),
          )
        : JSON.parse(process.env.AI_LEAGUE!);
    if (process.env.AI_LEAGUE === "standard")
      cases.push(
        {
          seed: "coast",
          width: 160,
          height: 100,
          difficulty: "Hard",
          turns: 50,
        },
        {
          seed: "iron",
          difficulty: "Expert",
          turns: 500,
          age: 1,
          abundance: 26,
        },
        { seed: "dawn", difficulty: "Easy", turns: 50, count: 2 },
      );
    const reports = cases.map(run);
    writeFileSync(
      reports.some((x: ReturnType<typeof run>) => x.scenario.spiritual)
        ? "Religion-results.json"
        : reports.some((x: ReturnType<typeof run>) => x.scenario.culture)
          ? "Heritage-results.json"
          : reports.some((x: ReturnType<typeof run>) => x.scenario.commerce)
            ? "Trade-results.json"
            : reports.some((x: ReturnType<typeof run>) => x.scenario.politics)
              ? "Diplomacy-results.json"
              : reports.some((x: ReturnType<typeof run>) => x.scenario.frontier)
                ? "Frontier-results.json"
                : "AI-results.json",
      JSON.stringify(reports, null, 2) + "\n",
    );
  },
  900000,
);
