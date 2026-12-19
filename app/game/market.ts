import { interaction, relation } from "./diplomacy";
import { discovered } from "./progression";
import type { Game, Nation } from "./engine";
import type { Book, Def } from "./rules";
import config from "../../public/rules/market.json";
import L from "../../public/locales/en/strategy.json";
import industry from "../../public/rules/industry.json";
import { canonical, commodity } from "../engine/commodities";
import { capacityFor, change } from "./ledger";
export function materials(d: Def) {
  const extras = (industry.inputs as Record<string, string[]>)[d.id] ?? [];
  return [
    ...new Set(
      [d.resource, d.secondary, ...extras]
        .filter((x): x is string => !!x)
        .map(canonical),
    ),
  ];
}
export type Amounts = Record<string, number>;
export function recipe(n: Nation, keys: string[], fuel = false) {
  const used: Amounts = {};
  for (const key of keys) {
    const alt = (industry.substitutes as Record<string, string[]>)[key];
    if (
      (n.stock[key] || 0) < (used[key] || 0) + 1 &&
      !fuel &&
      alt &&
      n.known.includes(alt[0]) &&
      (n.stock[alt[1]] || 0) >= (used[alt[1]] || 0) + 2
    )
      used[alt[1]] = (used[alt[1]] || 0) + 2;
    else used[key] = (used[key] || 0) + 1;
  }
  return used;
}
export function deficits(n: Nation, cost: Amounts) {
  return Object.keys(cost).filter((k) => !(n.stock[k] >= cost[k]));
}
// A late, energy-intensive production route for worlds with few or no deposits.
export function fabrication(n: Nation, d: Def) {
  return (
    ["Unit", "District", "Building"].includes(d.kind) &&
    d.era >= 6 &&
    n.known.includes("T117") &&
    n.cities.some((c) => c.built.includes("B103") && c.built.includes("B59")) &&
    deficits(n, recipe(n, materials(d))).length > 0
  );
}
export function bill(n: Nation, d: Def) {
  return fabrication(n, d) ? {} : recipe(n, materials(d));
}
export const missing = (n: Nation, d: Def) => deficits(n, bill(n, d));
export function pay(n: Nation, cost: Amounts) {
  if (
    Object.values(cost).some((x) => !Number.isFinite(x) || x < 0) ||
    deficits(n, cost).length
  )
    return false;
  for (const [k, v] of Object.entries(cost)) change(n, k, "consumption", v);
  return true;
}
export function consume(n: Nation, d: Def) {
  return pay(n, bill(n, d));
}
export function reservations(n: Nation, b: Book) {
  const sums: Amounts = {};
  for (const c of n.cities)
    for (const id of c.queue) {
      const d = b.by[id];
      if (!d) continue;
      for (const [k, v] of Object.entries(bill(n, d)))
        sums[k] = (sums[k] || 0) + v;
    }
  return sums;
}
export function demand(n: Nation, b: Book, key: string) {
  const era = n.known.reduce((v, id) => Math.max(v, b.by[id]?.era || 0), 0);
  return commodity(key)?.demand[era < 5 ? 0 : era < 8 ? 1 : 2] ?? 1;
}
export function quote(g: Game, b: Book, i: number, key: string, buy: boolean) {
  const a = g.nations[0],
    o = g.nations[i];
  if (
    !o ||
    !i ||
    g.winner ||
    !o.cities.length ||
    !a.cities.length ||
    !a.known.includes("C9") ||
    !a.routes.includes(i) ||
    relation(g, a.factionId, o.factionId)?.route === false ||
    a.war.includes(i) ||
    o.war.includes(0)
  )
    return;
  const good = commodity(key);
  if (!good?.tradeable || good.name !== key || !discovered(b, a, key)) return;
  const seller = buy ? o : a,
    buyer = buy ? a : o;
  if (
    !(seller.stock[key] >= 1 + (reservations(seller, b)[key] || 0)) ||
    (buyer.stock[key] || 0) >= capacityFor(g, key) ||
    !b.items.some((d) => d.kind === "Supply" && !d.disabled && d.name === key)
  )
    return;
  const price = Math.round(
    good.value *
      good.scarcity *
      (a.ledger.short[key] ? 1.25 : 1) *
      (good.category === "Energy" && demand(a, b, key) !== 0.75
        ? 1
        : demand(a, b, key)),
  );
  const gold = buy ? price : Math.floor(price * config.resale);
  return { seller, buyer, gold, ready: buyer.gold >= gold };
}
export function exchange(
  g: Game,
  b: Book,
  i: number,
  key: string,
  buy: boolean,
) {
  const deal = quote(g, b, i, key, buy);
  if (!deal?.ready) return false;
  const { buyer, seller, gold } = deal;
  change(seller, key, "exports", 1);
  change(buyer, key, "imports", 1);
  seller.gold += gold;
  buyer.gold -= gold;
  interaction(g, seller, buyer, "trade", undefined, { resource: key, gold });
  g.log.push(
    seller.name +
      " " +
      L.sold +
      " " +
      key +
      " / " +
      buyer.name +
      " / " +
      gold +
      " " +
      L.gold,
  );
  return true;
}
