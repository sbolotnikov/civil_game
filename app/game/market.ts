import { discovered } from "./progression";
import type { Game, Nation } from "./engine";
import type { Book, Def } from "./rules";
import config from "../../public/rules/market.json";
import L from "../../public/locales/en/strategy.json";
export function materials(d: Def) {
  return [
    ...new Set([d.resource, d.secondary].filter((x): x is string => !!x)),
  ];
}
export const missing = (n: Nation, d: Def) =>
  materials(d).filter((x) => !(n.stock[x] >= 1));
export function consume(n: Nation, d: Def) {
  if (missing(n, d).length) return false;
  for (const x of materials(d)) n.stock[x]--;
  return true;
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
    a.war.includes(i) ||
    o.war.includes(0)
  )
    return;
  if (!discovered(b, a, key)) return;
  const seller = buy ? o : a,
    buyer = buy ? a : o;
  if (
    !(seller.stock[key] >= 1) ||
    !b.items.some((d) => d.kind === "Supply" && !d.disabled && d.name === key)
  )
    return;
  const price = b.items.some((d) => !d.disabled && materials(d).includes(key))
    ? config.strategic
    : config.standard;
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
  seller.stock[key]--;
  buyer.stock[key] = (buyer.stock[key] || 0) + 1;
  seller.gold += gold;
  buyer.gold -= gold;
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
