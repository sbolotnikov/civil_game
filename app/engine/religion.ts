import { z } from "zod";
const id = z.number().int().nonnegative(),
  s = z.string().trim().min(1).max(48),
  nums = z.record(z.string(), z.number().nonnegative()).default({}),
  on = z.boolean().default(true);
export const spiritual = z.object({
  mode: z
    .enum(["Disabled", "Simplified", "Standard", "Advanced"])
    .default("Standard"),
  identities: z
    .enum(["Historical", "Mixed", "Custom", "Scenario"])
    .default("Mixed"),
  limit: id.max(4).default(0),
  spread: z.enum(["Slow", "Standard", "Fast"]).default("Standard"),
  exclusivity: z.enum(["Shared", "Mixed", "Exclusive"]).default("Shared"),
  stability: id.min(1).max(30).default(5),
  victory: on,
  pantheons: on,
  reform: on,
  pilgrimage: on,
  heritage: on,
  promotions: on,
  automation: on,
  state: on,
});
export const doctrine = z.object({
  name: s,
  symbol: s.max(6),
  founder: s,
  follower: s,
  worship: s,
  enhancement: s,
});
export type Doctrine = z.infer<typeof doctrine>;
const faith = doctrine.extend({
  holy: id,
  turn: id,
  prophet: s,
  reformed: id.default(0),
});
const community = z.object({
  local: id.default(0),
  pressure: nums,
  carry: nums,
  ward: id.default(0),
  festival: id.default(0),
  tension: id.default(0),
  shrine: id.optional(),
  outgoing: z.number().nonnegative().default(0),
  pilgrims: id.default(0),
});
export const town = () => community.parse({});
export const religion = z.object({
  rules: spiritual.default(() => spiritual.parse({})),
  processed: id.default(0),
  faiths: z.record(z.string(), faith).default({}),
  state: nums,
  policies: z
    .record(z.string(), z.enum(["Tolerance", "Orthodoxy", "Secular"]))
    .default({}),
  cities: z.record(z.string(), community).default({}),
  sacred: nums,
  streak: nums,
  metrics: nums,
  auto: s.array().default([]),
  awakened: id.array().default([]),
  cooldown: nums,
  focus: id.default(0),
});
export const spiritualSetup = z.object({
  rules: spiritual.optional(),
  sacred: nums,
  players: z
    .object({
      faith: id.default(0),
      pantheon: s.optional(),
      religion: doctrine.optional(),
      state: id.optional(),
      followers: nums,
      pressure: nums,
      local: id.default(0),
      buildings: s.array().default([]),
      units: z
        .object({ unit: s, alignment: id.optional() })
        .array()
        .default([]),
    })
    .array()
    .max(4)
    .default([]),
});
