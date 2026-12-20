import { office, accords } from "../engine/politics";
import { z } from "zod";
import type { City, Unit } from "./engine";
import rules from "../../public/rules/diplomacy.json";
export const stages = [
  "camp",
  "encampment",
  "settlement",
  "city",
  "cityState",
] as const;
const kind = z.enum(["major", ...stages, "rebel", "nomad"]);
export type Kind = z.infer<typeof kind>;
export const id = z
  .string()
  .regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/)
  .refine((k) => !Object.hasOwn(Object.prototype, k));
const turn = z.number().int().nonnegative(),
  str = z.string().min(1),
  scalar = z.union([z.string(), z.number(), z.boolean()]),
  terms = z.record(id, scalar);
const cap = z.enum([
  "territory",
  "cities",
  "recruit",
  "build",
  "extract",
  "stock",
  "research",
  "contact",
  "war",
  "peace",
  "gifts",
  "trade",
  "treaties",
  "religion",
  "greatPeople",
  "culture",
  "tourism",
  "organizations",
  "raid",
  "tribute",
]);
export type Capability = z.infer<typeof cap>;
const personality = z.partialRecord(
  z.enum([
    "commerce",
    "religion",
    "science",
    "culture",
    "industry",
    "military",
    "expansion",
    "diplomacy",
  ]),
  z.number().min(-1).max(1),
);
export const faction = z.object({
  id,
  name: str,
  kind,
  stage: turn.default(0),
  controller: z.enum(["human", "ai"]).default("ai"),
  leader: str.optional(),
  color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  flag: str,
  created: turn,
  origin: id.optional(),
  parent: id.optional(),
  status: z
    .enum([
      "active",
      "developing",
      "subjugated",
      "integrated",
      "eliminated",
      "inactive",
    ])
    .default("active"),
  personality: personality.optional(),
  specialization: str.optional(),
  religion: str.optional(),
  culture: str.optional(),
  blocked: cap.array().default([]),
  slot: turn.optional(),
  // Only unbound minor factions own lightweight holdings. Major holdings stay on Nation.
  territory: turn.array().default([]),
  cities: z
    .custom<City>((x) => !!x && typeof x === "object" && "at" in x)
    .array()
    .default([]),
  units: z
    .custom<Unit>((x) => !!x && typeof x === "object" && "at" in x)
    .array()
    .default([]),
  stock: z.record(id.or(str), z.number().nonnegative()).optional(),
  history: z.array(z.object({ turn, kind, status: str })).default([]),
});
export type Faction = z.infer<typeof faction>;
export type FactionId = Faction["id"];
export type FactionInput = z.input<typeof faction>;
export const dimensions = Object.keys(
  rules.initial,
) as (keyof typeof rules.initial)[];
export type Scores = typeof rules.initial;
const scores = z.object({
  opinion: z.number(),
  trust: z.number(),
  fear: z.number(),
  respect: z.number(),
  grievances: z.number(),
  influence: z.number(),
  familiarity: z.number(),
  cooperation: z.number(),
});
export const methods = z.enum([
  "intro",
  "unit",
  "naval",
  "citySight",
  "border",
  "legacy",
  "combat",
]);
export const eventType = z.enum([
  "contact",
  "war",
  "peace",
  "ceasefire",
  "attack",
  "civilian",
  "capture",
  "crossing",
  "settlement",
  "expansion",
  "trade",
  "route",
  "close",
  "debate",
  "mission",
  "integration",
  "elimination",
  "adjustment",
]);
export type FutureEvent =
  | "gift"
  | "tribute"
  | "raid"
  | "assistance"
  | "protection"
  | "agreement"
  | "violation"
  | "embargo"
  | "exhibition"
  | "greatWork"
  | "culturalInfluence"
  | "tourism"
  | "religiousDispute"
  | "tolerance"
  | "introduction"
  | "transfer"
  | "promise"
  | "alliance"
  | "mercenaries";
export const event = z.object({
  id,
  source: str,
  type: eventType,
  actor: id,
  target: id,
  turn,
  era: turn,
  location: turn.optional(),
  severity: z.number().nonnegative().max(5),
  effects: z.record(id, scores.partial()),
  context: terms,
  visibility: z.literal("participants"),
  expires: turn,
  memory: z.enum(["short", "long", "permanent"]),
});
export type DiplomaticEvent = z.infer<typeof event>;
const pair = z.object({
  a: id,
  b: id,
  first: turn,
  last: turn,
  method: methods,
  objective: z.string().optional(),
  aggressor: id.optional(),
  since: turn.optional(),
  fatigue: z.record(id, turn).optional(),
  state: z.enum(["peace", "war", "ceasefire", "closed"]),
  route: z.boolean(),
  views: z.record(id, scores),
  history: event.array(),
  processed: z.record(z.string(), turn),
});
export type Relationship = z.infer<typeof pair>;
export const intention = z
  .object({
    id,
    actor: id,
    target: id,
    kind: z.enum([
      "friendship",
      "cooperation",
      "offerResources",
      "requestResources",
      "gift",
      "requestTribute",
      "demandTribute",
      "openBorders",
      "peace",
      "alliance",
      "assistance",
      "offerProtection",
      "requestProtection",
      "culture",
      "religion",
      "research",
      "influence",
    ]),
    created: turn,
    priority: z.number().min(0).max(100),
    motivation: str,
    terms: terms.optional(),
    expires: turn,
    status: z.enum([
      "created",
      "pending",
      "presented",
      "accepted",
      "rejected",
      "expired",
      "cancelled",
      "fulfilled",
    ]),
    requires: cap.array().default([]),
  })
  .refine((x) => x.actor !== x.target && x.expires > x.created);
export type Intention = z.infer<typeof intention>;
export const treaty = z
  .object({
    id,
    kind: z.enum([...accords, "tribute", "international"]),
    members: id.array().min(2),
    actor: id,
    start: turn,
    expires: turn.optional(),
    minimum: turn,
    status: z.enum([
      "proposed",
      "active",
      "suspended",
      "fulfilled",
      "expired",
      "cancelled",
      "violated",
    ]),
    clauses: terms.array(),
    requires: cap.array(),
    obligations: terms.array(),
    effects: terms.array(),
    renewal: str,
    cancellation: str,
    violations: str.array(),
    history: str.array(),
  })
  .refine(
    (x) =>
      x.members.includes(x.actor) &&
      new Set(x.members).size === x.members.length &&
      (x.expires === undefined ||
        (x.expires > x.start && x.expires >= x.start + x.minimum)),
  );
export type Treaty = z.infer<typeof treaty>;
export const schema = z.object({
  office: office.default(() => office.parse({})),
  version: z.literal(1),
  serial: turn,
  updated: turn,
  scale: z.number().positive(),
  factions: z.record(id, faction),
  pairs: z.record(z.string(), pair),
  intentions: intention.array(),
  treaties: treaty.array(),
  warnings: z.string().array(),
});
export const emptyDiplomacy = (): z.infer<typeof schema> => ({
  version: 1,
  office: office.parse({}),
  serial: 0,
  updated: 0,
  scale: 1,
  factions: {},
  pairs: {},
  intentions: [],
  treaties: [],
  warnings: [],
});
