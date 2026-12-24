import { z } from "zod";
import { commodity } from "./commodities";
const nat = z.number().int().nonnegative(),
  slot = nat.max(27),
  good = z
    .string()
    .refine(
      (x) => commodity(x)?.name === x && commodity(x)?.tradeable === true,
    );
export const tradeRules = z.object({
  logistics: z.enum(["Simplified", "Standard", "Advanced"]).default("Standard"),
  volatility: z.enum(["Low", "Balanced", "High"]).default("Balanced"),
  activity: z
    .enum(["Low", "Balanced", "Active", "Very active"])
    .default("Balanced"),
  international: z.boolean().default(true),
  contracts: z.boolean().default(true),
  disruption: z.boolean().default(true),
  blockades: z.boolean().default(true),
  tariffs: z.boolean().default(true),
  reserves: z.boolean().default(true),
  victory: z.boolean().default(true),
});
export type TradeRules = z.infer<typeof tradeRules>;
export const supplies = z
  .array(
    z.object({ slot, key: good, stock: nat.max(500), reserve: nat.max(500) }),
  )
  .max(200);
export type Supplies = z.infer<typeof supplies>;
const lane = z.object({
  id: z.string(),
  a: slot,
  b: slot,
  start: nat,
  end: nat,
  path: nat.array(),
  mode: z.enum(["Land", "Sea", "Rail", "Mixed"]),
  capacity: nat,
  cost: nat,
  delay: nat,
  blocked: z.string(),
  used: nat,
  updated: nat,
  assigned: z.boolean(),
});
export type Lane = z.infer<typeof lane>;
export const order = z
  .strictObject({
    from: slot,
    to: slot,
    key: good,
    qty: nat.min(1).max(50),
    gold: nat.max(50000),
    swap: z.union([good, z.literal("")]),
    units: nat.max(50),
    interval: nat.min(1).max(20),
    count: nat.min(1).max(50),
  })
  .refine((x) => x.from !== x.to && x.key !== x.swap && !!x.swap === !!x.units);
export type Order = z.infer<typeof order>;
const contract = z.object({
  id: nat,
  author: slot,
  terms: order,
  created: nat,
  deadline: nat,
  next: nat,
  delivered: nat,
  failures: nat,
  counters: nat.max(2),
  state: z.enum([
    "Offered",
    "Active",
    "Delayed",
    "Completed",
    "Expired",
    "Cancelled",
    "Defaulted",
    "Rejected",
  ]),
  reason: z.string(),
  history: z.string().array(),
});
export type Contract = z.infer<typeof contract>;
const shipment = z.object({
  id: nat,
  contract: nat,
  sent: nat,
  eta: nat,
  fee: nat,
  tariff: nat,
  route: z.string(),
  state: z.enum(["Moving", "Delivered", "Returned", "Lost"]),
  closed: nat,
});
export type Shipment = z.infer<typeof shipment>;
const stats = z.object({
  sold: nat,
  bought: nat,
  freight: nat,
  tax: nat,
  deliveries: nat,
  volume: nat,
  streak: nat,
});
export const priorities = [
  "Manual",
  "Balanced",
  "Gold",
  "Growth",
  "Production",
  "Strategic",
  "Luxury",
  "Influence",
  "Safest",
] as const;
export const journey = z.object({
  id: nat.positive(),
  owner: slot,
  partner: slot,
  origin: nat,
  end: nat,
  path: nat.array(),
  back: z.boolean(),
  status: z.enum([
    "Assigned",
    "Outbound",
    "Returning",
    "Suspended",
    "Blocked",
    "Delayed",
    "Completed",
    "Cancelled",
    "Intercepted",
  ]),
  reason: z.string(),
  since: nat,
  last: nat,
  processed: nat,
  trips: nat,
  renew: z.boolean(),
  recall: z.boolean(),
  contract: nat,
  shipment: nat,
  safe: z.boolean(),
  eta: nat,
  cost: z.number().nonnegative(),
  risk: nat,
  eff: z.number().nonnegative().max(2),
  sea: nat,
  rail: nat,
  roads: nat,
  food: nat.max(8),
  production: nat.max(8),
  gold: nat.max(12),
  partnerGold: nat.max(8),
});
export type Journey = z.infer<typeof journey>;
export const commerce = z.object({
  journeys: journey.array().default([]),
  posts: z.record(z.string(), nat).default({}),
  passes: z.record(z.string(), nat).default({}),
  rules: tradeRules.default(() => tradeRules.parse({})),
  serial: nat.default(0),
  processed: nat.default(0),
  routes: lane.array().default([]),
  deals: contract.array().default([]),
  cargo: shipment.array().default([]),
  reserves: z.record(z.string(), z.record(good, nat)).default({}),
  prices: z.record(good, z.number().positive()).default({}),
  stats: z.record(z.string(), stats).default({}),
  cooldowns: z.record(z.string(), nat).default({}),
  tariff: nat.max(30).default(5),
  auto: z.boolean().default(false),
  budget: nat.max(10000).default(50),
});
