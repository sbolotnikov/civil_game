import { z } from "zod";
import rules from "../../public/rules/frontier.json";
export const keys = <T extends object>(o: T) =>
  Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
export const archetypes = keys(rules.types),
  schools = keys(rules.abilities);
export const placement = z.object({
  stage: z.number().int().min(0).max(4),
  name: z.string().trim().max(36).default(""),
  type: z.enum(archetypes),
  pop: z.number().int().min(1).max(30).optional(),
  school: z.enum(schools).optional(),
  color: z
    .string()
    .regex(/^#[a-f0-9]{6}$/i)
    .optional(),
});
export type Placement = z.infer<typeof placement>;
export const frontier = z.object({
  density: z.enum(keys(rules.landPerCamp)).default("Balanced"),
  aggression: z.enum(keys(rules.aggression)).default("Normal"),
  evolution: z.enum(keys(rules.pace)).default("Balanced"),
  development: z.enum(["Limited", "Standard", "Advanced"]).default("Standard"),
  independence: z.enum(keys(rules.integration)).default("Standard"),
  late: z.boolean().default(true),
  mercenaries: z.boolean().default(true),
  relocation: z.boolean().default(true),
  integration: z.boolean().default(true),
  liberation: z.boolean().default(true),
  maximum: z.number().int().min(0).max(24).default(12),
  mature: z.number().int().min(0).max(24).default(5),
});
export type Frontier = z.infer<typeof frontier>;
const time = z.number().int().nonnegative(),
  timers = z.record(z.string(), time);
export const community = z.object({
  version: z.literal(1),
  origin: time,
  home: time,
  type: z.enum(archetypes),
  school: z.enum(schools),
  temper: time.max(100),
  independence: time.max(100),
  progress: z.number().nonnegative(),
  since: time,
  acted: time,
  raid: time,
  recruit: time,
  hire: time,
  moved: time,
  losses: time,
  task: z.string(),
  history: z.string().array(),
  tribute: timers,
  aid: timers,
  protection: timers,
  request: z
    .object({
      kind: z.enum(["Gold", "Food", "Faith", "Protection"]),
      expires: time,
      amount: time,
      completed: z.string().optional(),
    })
    .optional(),
});
export type Community = z.infer<typeof community>;
