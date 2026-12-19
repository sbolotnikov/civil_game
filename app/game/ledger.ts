import { z } from "zod";
import { canonical, commodity } from "../engine/commodities";
import type { Game, Nation } from "./engine";
const amount = z.number().nonnegative(),
  values = z.record(z.string(), amount);
const rate = z.number().min(0.25).max(4);
export const settings = z.object({
  deposit: rate.default(1),
  extraction: rate.default(1),
  consumption: rate.default(1),
  storage: rate.default(1),
  depletion: z.boolean().default(true),
  recovery: z.number().min(0).max(0.85).default(0.4),
  speed: z.boolean().default(true),
  mapScale: z.boolean().default(true),
  difficulty: rate.default(1),
  grace: amount.int().max(20).default(2),
  penalty: amount.max(80).default(35),
});
export const geology = z.record(
  z.string(),
  z.object({ left: amount, turn: amount }),
);
const flow = z.object({
  opening: amount,
  production: amount,
  consumption: amount,
  imports: amount,
  exports: amount,
  recycling: amount,
  loss: amount,
  unmet: amount,
});
const flows = z.record(z.string(), flow);
export const ledger = z.object({
  version: z.literal(1),
  pending: flows,
  last: flows,
  scrap: values,
  short: values,
  off: z.record(z.string(), z.string().array()),
  turn: amount,
  processed: amount.default(0),
  chains: values,
});
export const freshLedger = (): z.infer<typeof ledger> => ({
  version: 1,
  pending: {},
  last: {},
  scrap: {},
  short: {},
  off: {},
  turn: 0,
  processed: 0,
  chains: {},
});
export function capacityFor(g: Game, key: string) {
  return Math.max(
    1,
    Math.round((commodity(key)?.capacity ?? 60) * g.economy.storage),
  );
}
export function line(n: Nation, key: string) {
  return (n.ledger.pending[key] ??= {
    opening: n.stock[key] || 0,
    production: 0,
    consumption: 0,
    imports: 0,
    exports: 0,
    recycling: 0,
    loss: 0,
    unmet: 0,
  });
}
export function change(
  n: Nation,
  key: string,
  type:
    "production" | "consumption" | "imports" | "exports" | "recycling" | "loss",
  qty: number,
) {
  if (!commodity(key) && !Object.hasOwn(n.stock, key))
    throw Error("Unregistered resource " + key);
  const sign = ["exports", "loss", "consumption"].includes(type) ? -1 : 1;
  key = canonical(key);
  const next = (n.stock[key] || 0) + sign * qty;
  if (
    !Number.isFinite(next) ||
    qty < 0 ||
    next < 0 ||
    Object.hasOwn(Object.prototype, key)
  )
    throw Error("Invalid inventory adjustment");
  line(n, key)[type] += qty;
  n.stock[key] = next;
  if (
    type === "consumption" &&
    commodity(key)?.recyclable &&
    n.known.includes("T91")
  )
    n.ledger.scrap[key] = (n.ledger.scrap[key] || 0) + qty;
}
export function migrateEconomy(g: Game) {
  g.economy ??= settings.parse({});
  g.deposits ??= {};
  for (const n of g.nations) {
    n.ledger ??= freshLedger();
    for (const [key, v] of Object.entries(n.stock)) {
      const k = canonical(key);
      if (k !== key) {
        n.stock[k] = (n.stock[k] || 0) + v;
        delete n.stock[key];
      }
    }
  }
  return g;
}
export function closeLedger(n: Nation, turn: number) {
  for (const [key, row] of Object.entries(n.ledger.pending)) {
    const end =
      row.opening +
      row.production +
      row.imports +
      row.recycling -
      row.consumption -
      row.exports -
      row.loss;
    if (Math.abs(end - (n.stock[key] || 0)) > 1e-6)
      throw Error("Inventory imbalance " + key);
  }
  n.ledger.last = n.ledger.pending;
  n.ledger.pending = {};
  n.ledger.turn = turn;
}
