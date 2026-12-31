import { z } from "zod";
export const policies = z.object({
  activity: z
    .enum(["Low", "Balanced", "Active", "Very active"])
    .default("Balanced"),
  aggression: z
    .enum(["Peaceful", "Low", "Normal", "High", "Extreme"])
    .default("Normal"),
  reliability: z
    .enum(["Standard", "Highly reliable", "Opportunistic"])
    .default("Standard"),
  organizations: z.boolean().default(true),
  voting: z.boolean().default(true),
  victory: z.boolean().default(true),
  surprise: z.boolean().default(true),
  military: z.boolean().default(true),
  defense: z.boolean().default(true),
  protectorates: z.boolean().default(true),
  sanctions: z.boolean().default(true),
  mediation: z.boolean().default(true),
  pause: z.boolean().default(false),
});
export type Policies = z.infer<typeof policies>;
export const accords = [
  "friendship",
  "nonaggression",
  "openBorders",
  "access",
  "defense",
  "alliance",
  "research",
  "culture",
  "tolerance",
  "trade",
  "aid",
  "embassy",
  "envoy",
  "protectorate",
  "withdraw",
  "frontier",
  "warning",
  "demand",
  "ultimatum",
  "embargo",
  "ceasefire",
  "peace",
  "league",
  "joint",
  "mediate",
] as const;
export type Accord = (typeof accords)[number];
export const labels: Record<Accord, string> = {
  friendship: "Friendship",
  nonaggression: "Nonaggression",
  openBorders: "Civilian passage",
  access: "Military access",
  defense: "Defensive pact",
  alliance: "Military alliance",
  research: "Research exchange",
  culture: "Cultural exchange",
  tolerance: "Religious tolerance",
  trade: "Economic cooperation",
  aid: "Development grant",
  embassy: "Embassies",
  envoy: "Send envoy",
  protectorate: "Protectorate",
  withdraw: "Withdraw troops",
  frontier: "Respect borders",
  warning: "Border warning",
  demand: "Demand tribute",
  ultimatum: "Ultimatum",
  embargo: "Mutual embargo",
  ceasefire: "Ceasefire",
  peace: "Peace settlement",
  league: "Scholars league",
  joint: "Joint campaign",
  mediate: "Mediate peace",
};
const natural = z.number().int().nonnegative(),
  slot = natural.max(27);
export const preset = z
  .object({
    a: slot,
    b: slot,
    trust: natural.max(100).default(45),
    grievances: natural.max(100).default(0),
    status: z
      .enum([
        "league",
        "contact",
        "war",
        "friendship",
        "nonaggression",
        "openBorders",
        "access",
        "frontier",
        "defense",
        "alliance",
        "protectorate",
        "embassy",
        "research",
        "culture",
        "tolerance",
        "trade",
      ])
      .default("contact"),
  })
  .refine((x) => x.a !== x.b);
export const scenario = preset.array().max(100);
export type Scenario = z.infer<typeof scenario>;
export const terms = z.strictObject({
  pact: z.enum(accords),
  gold: z.number().int().min(-10000).max(10000),
  duration: natural.min(4).max(60),
  round: natural.max(2),
  third: z.string().max(80),
  installment: z.number().int().min(-50).max(50),
});
export type Terms = z.infer<typeof terms>;
const table = z.record(z.string(), natural);
export const office = z.object({
  art: z
    .record(
      z.string(),
      z.object({
        from: natural,
        to: natural,
        give: z.string().array(),
        take: z.string().array(),
        gold: z.number().int(),
        turn: natural,
      }),
    )
    .default({}),
  maps: z
    .record(
      z.string(),
      z.object({
        from: natural,
        to: natural,
        mode: z.enum(["mutual", "share", "request"]),
        home: natural,
        away: natural,
        turn: natural,
        status: z.enum(["pending", "accepted", "declined"]),
        message: z.string().max(1000),
      }),
    )
    .default({}),
  settings: policies.default(() => policies.parse({})),
  processed: natural.default(0),
  cooldown: table.default({}),
  reputation: z.record(z.string(), z.number().min(-100).max(100)).default({}),
  wins: table.default({}),
  chair: z.string().default(""),
  next: natural.default(0),
  members: z.string().array().default([]),
  votes: z.record(z.string(), z.string()).default({}),
  history: z.string().array().default([]),
  agenda: z.enum(["Science", "Culture", "Food"]).default("Science"),
  ballots: z.record(z.string(), z.boolean()).default({}),
  mandate: z
    .object({ yield: z.enum(["Science", "Culture", "Food"]), until: natural })
    .optional(),
});
