import { z } from "zod";
export const options = z.object({
  pool: z
    .enum(["Limited", "Standard", "Extended", "Future"])
    .default("Standard"),
  competition: z
    .enum(["Relaxed", "Standard", "Competitive"])
    .default("Standard"),
  archaeology: z.enum(["Disabled", "Standard", "Advanced"]).default("Standard"),
  tourism: z.enum(["Simplified", "Standard", "Advanced"]).default("Standard"),
  stability: z.number().int().min(1).max(30).default(5),
  victory: z.boolean().default(true),
  patronage: z.boolean().default(true),
  trading: z.boolean().default(true),
  exhibitions: z.boolean().default(true),
  parks: z.boolean().default(true),
  preservation: z.boolean().default(true),
  automation: z.boolean().default(true),
});
const id = z.number().int().nonnegative(),
  s = z.string(),
  nums = z.record(s, z.number().nonnegative()).default({}),
  strings = s.array().default([]);
export const opening = z.object({
  rules: options.optional(),
  exclude: strings,
  sites: id.array().default([]),
  parks: id.array().default([]),
  players: z
    .object({
      points: nums,
      culture: id.default(0),
      tourism: id.default(0),
      influence: nums,
      people: strings,
      buildings: strings,
      display: z.record(s, s).default({}),
    })
    .array()
    .max(4)
    .default([]),
});
export const heritage = z.object({
  rules: options.default(() => options.parse({})),
  exclude: strings,
  auto: strings,
  processed: id.default(0),
  policy: s.default("Patronage"),
  pools: z
    .record(
      s,
      z.object({
        points: nums,
        rates: nums,
        passed: strings,
        domestic: z.number().default(0),
        flow: nums,
        reach: nums,
        streak: id.default(0),
        visitors: z.number().default(0),
        revenue: z.number().default(0),
        festival: id.default(0),
        defense: z.boolean().default(false),
      }),
    )
    .default({}),
  discoveries: z
    .record(s, z.object({ by: s, turn: id, reward: s }))
    .default({}),
  mapped: z.boolean().default(false),
  hall: z
    .record(s, z.object({ owner: id, turn: id, left: id, history: strings }))
    .default({}),
  works: z
    .record(
      s,
      z.object({
        title: s,
        role: s,
        origin: id,
        owner: id,
        era: id,
        creator: s,
        turn: id,
        city: id.optional(),
        building: s.optional(),
        guest: id.optional(),
        until: id.optional(),
        history: strings,
      }),
    )
    .default({}),
  sites: z
    .record(
      s,
      z.object({
        origin: id.optional(),
        era: id,
        dug: z.boolean().default(false),
      }),
    )
    .default({}),
  parks: id.array().default([]),
  protected: id.array().default([]),
  metrics: nums,
});
export const pool = () => heritage.shape.pools.unwrap().valueType.parse({});
