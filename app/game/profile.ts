import { z } from "zod";
import type { Game, Nation } from "./engine";
import { random } from "../engine/generate";
import rules from "../../public/rules/strategy.json";
export const focuses = [
  "commerce",
  "religion",
  "science",
  "culture",
  "industry",
  "military",
  "expansion",
  "diplomacy",
] as const;
export type Focus = (typeof focuses)[number];
export const levels = ["Easy", "Normal", "Hard", "Expert"] as const;
export type Difficulty = (typeof levels)[number];
const behavior = [
  "aggression",
  "risk",
  "trust",
  "flexibility",
  "ambition",
  "conservation",
  "readiness",
  "loyalty",
  "planning",
  "opportunity",
  "competition",
  "caution",
] as const;
const scale = z.number().min(0).max(100);
export const profile = z
  .object({
    version: z.literal(1),
    primary: z.enum(focuses),
    secondary: z.enum(focuses),
    behavior: z.record(z.enum(behavior), scale),
    ability: z.string().optional(),
    style: z.enum(["Balanced", "Bold", "Cautious", "Cooperative"]),
    objective: z.string(),
    since: z.number().int(),
    next: z.number().int(),
    emergency: z.string(),
    reason: z.string(),
    last: z.number().int(),
    idle: z.number().int(),
    cooldown: z.record(z.string(), z.number()),
    decisions: z.string().array(),
    orders: z.string().array(),
    roles: z.string().array(),
    needs: z.string().array(),
    failures: z.number(),
    lastCities: z.number(),
    lastPop: z.number(),
  })
  .refine((p) => p.primary !== p.secondary);
export type Profile = z.infer<typeof profile>;
export type Identity = Pick<
  Profile,
  "primary" | "secondary" | "style" | "ability"
> & {
  name: string;
  leader: string;
  color: string;
  flag: string;
};
export function pair(seed: string, i: number) {
  const rand = random(seed + "-focus"),
    pool: Focus[] = [...focuses],
    order: Focus[] = [];
  while (pool.length)
    order.push(...pool.splice(Math.floor(rand() * pool.length), 1));
  return { primary: order[i % 8], secondary: order[(i + 4) % 8] };
}
export function create(
  seed: string,
  i: number,
  choice?: Partial<Identity>,
): Profile {
  const rand = random(seed + "-traits-" + i),
    { primary, secondary } = i
      ? pair(seed, i)
      : { primary: "diplomacy" as const, secondary: "military" as const },
    style = choice?.style ?? "Balanced";
  const traits = Object.fromEntries(
    behavior.map((k) => [k, Math.floor(15 + rand() * 71)]),
  );
  if (style === "Bold") Object.assign(traits, { risk: 85, aggression: 80 });
  if (style === "Cautious")
    Object.assign(traits, { risk: 20, caution: 90, readiness: 80 });
  if (style === "Cooperative")
    Object.assign(traits, { trust: 85, loyalty: 90, aggression: 20 });
  return profile.parse({
    version: 1,
    ability: choice?.ability,
    primary: choice?.primary ?? primary,
    secondary: choice?.secondary ?? secondary,
    behavior: traits,
    style,
    objective: choice?.primary ?? primary,
    since: 1,
    next: 1,
    emergency: "",
    reason: "Establish the capital",
    last: 0,
    idle: 0,
    cooldown: {},
    decisions: [],
    orders: [],
    roles: [],
    needs: [],
    failures: 0,
    lastCities: 1,
    lastPop: 1,
  });
}
export function configure(g: Game, seed: string, choices?: Identity[]) {
  for (const [i, n] of g.nations.entries()) {
    if (n.minor) continue;
    const f = g.diplomacy.factions[n.factionId],
      x = choices?.[i];
    if (x) {
      if (!x.name.trim() || !x.flag.trim() || !/^#[a-f0-9]{6}$/i.test(x.color))
        throw Error("Invalid civilization");
      n.profile = create(seed, i, x);
      n.name = f.name = x.name.trim();
      n.symbol = f.flag = x.flag.trim();
      f.leader = x.leader.trim() || undefined;
      f.color = x.color;
    }
    const p = n.profile,
      rand = random(seed + "-prefs-" + i);
    f.specialization = x ? p.primary : (f.specialization ?? p.primary);
    if (x || !f.personality)
      f.personality = Object.fromEntries(
        focuses.map((k) => [
          k,
          Math.round(
            (rand() * 0.75 -
              0.4 +
              (k === p.primary ? 0.65 : k === p.secondary ? 0.4 : 0)) *
              100,
          ) / 100 || 0,
        ]),
      );
  }
}
export function bonus(n: Nation, k: Focus, era: number) {
  const p = n.profile;
  if (!p || (k !== p.primary && k !== p.secondary)) return 0;
  return (
    (k === p.primary ? rules.primary : rules.secondary) +
    rules.milestones.filter((t) => era >= t).length * rules.step
  );
}
