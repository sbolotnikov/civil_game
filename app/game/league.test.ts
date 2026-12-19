import { it, expect } from "vitest";
import { writeFileSync } from "node:fs";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { standard as b, tracks } from "./rules";
import { start, era } from "./engine";
import { score, turn } from "./turn";
import { diagnostics } from "./diplomacy";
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
  seed: z.string(),
  width: z.number().int().min(40).max(200).default(50),
  height: z.number().int().min(30).max(150).default(36),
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
  const checkpoints = [];
  let elapsed = 0,
    max = 0;
  for (let i = 1; i <= s.turns && !g.winner; i++) {
    const units = g.nations.map((n) => new Set(n.units)),
      cities = g.nations.flatMap((n) => n.cities);
    const before = performance.now();
    turn(w, g, b, true);
    const ms = performance.now() - before;
    elapsed += ms;
    max = Math.max(max, ms);
    g.nations.forEach((n, j) => {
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
      checkpoints.push({
        turn: i,
        contacts: Object.keys(g.diplomacy.pairs).length,
        intentions: g.diplomacy.intentions.length,
        wars: events.filter((e) => e.type === "war").length,
        peace: events.filter((e) => e.type === "peace").length,
        eliminated: g.nations.filter((n) => !n.cities.length).length,
        msPerTurn: +(elapsed / i).toFixed(2),
        peakMs: +max.toFixed(1),
        nations: g.nations.map((n, j) => {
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
    writeFileSync("AI-results.json", JSON.stringify(reports, null, 2) + "\n");
  },
  900000,
);
