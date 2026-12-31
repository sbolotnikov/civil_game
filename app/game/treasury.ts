import type { World } from "../engine/model";
import type { Book, Def } from "./rules";
import {
  finish,
  price,
  reason,
  replacement,
  territory,
  type City,
  type Nation,
  type Game,
} from "./engine";
import { military } from "./battle";
import { online, walls } from "./condition";
import { alignment } from "./spirit";
import { collection } from "./heritage";
import { advanced } from "./worship";
import { reconcileWorkers } from "./staff";
import { retire } from "./progression";
import cfg from "../../public/rules/purchases.json";

export type Tender = "Gold" | "Faith";
export const funds = (n: Nation, k: Tender) =>
  k === "Gold" ? n.gold : (n.points.Faith ?? 0);
const active = (g: Game, n: Nation, c: City) =>
  !g.winner && g.nations.includes(n) && n.cities.includes(c);
export function faithPermit(d: Def) {
  if (d.domain === "Faith") return "Clergy";
  if (d.kind === "Unit" && military(d) && d.domain === "Land")
    return "State Religion + Professional Army";
  if (d.kind === "Building" && cfg.culture.includes(d.id))
    return "Sacred Music or Festival Tradition";
  return "";
}

export function quote(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  id: string,
  k: Tender,
) {
  const d = b.by[id];
  const amount = d
    ? Math.ceil(
        price(w, g, b, n, d) *
          (k === "Gold" ? b.balance.purchase : cfg.faithRate),
      )
    : 0;
  const permit = d && faithPermit(d);
  function lock() {
    if (
      !active(g, n, c) ||
      !d ||
      !["Building", "Unit"].includes(d.kind) ||
      !Number.isFinite(amount) ||
      amount <= 0
    )
      return "Unavailable";
    if (k === "Gold") {
      if (d.domain === "Faith") return "Faith only";
      if (!n.known.includes(cfg.currency)) return "Requires Currency";
    } else if (k === "Faith") {
      if (!permit || g.spirit.rules.mode === "Disabled")
        return "Faith purchase unavailable";
      if (id !== "U15" && !n.known.includes(cfg.organized))
        return "Requires Organized Religion civic";
      if (d.domain !== "Faith") {
        if (alignment(g, n, c) === undefined)
          return "Requires an organized religion";
        if (
          d.kind === "Building"
            ? !cfg.beliefs.some((x) => n.beliefs.includes(x))
            : !cfg.policies.every((x) => n.cards.includes(x))
        )
          return "Requires " + permit;
      }
    } else return "Invalid currency";
    const issue = reason(w, g, b, n, c, d);
    if (issue) return issue;
    if (d.kind === "Unit" && !military(d) && replacement(w, g, b, n, c, d))
      return "Obsolete unit";
    for (const x of c.built) {
      if (
        (d.requires.includes(x) ||
          (d.district && b.by[x].name === d.district)) &&
        (!online(g, b, c, x) ||
          n.ledger.off[c.at]?.includes(x) ||
          b.by[x].disabled)
      )
        return "Requires operating " + b.by[x].name;
    }
    if (!(funds(n, k) >= amount))
      return "Need " + Math.ceil(amount - funds(n, k)) + " more " + k;
    return "";
  }
  return { amount, lock: lock() };
}
export function purchase(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  id: string,
  k: Tender,
) {
  const { amount, lock } = quote(w, g, b, n, c, id, k);
  if (lock || !finish(w, g, b, n, c, b.by[id])) return false;
  if (k === "Gold") n.gold -= amount;
  else n.points.Faith -= amount;
  if (b.by[id].kind === "Building") {
    c.queue = c.queue.filter((x) => x !== id);
    c.paid[id] =
      k === "Gold"
        ? amount
        : Math.floor((amount * b.balance.purchase) / cfg.faithRate);
  }
  c.history.push(
    g.turn + " / Bought " + b.by[id].name + " for " + amount + " " + k,
  );
  return true;
}
export function sale(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  id: string,
) {
  const d = b.by[id];
  const value = d
    ? Math.min(
        c.paid[id] ?? Infinity,
        Math.ceil(price(w, g, b, n, d) * b.balance.purchase),
      )
    : 0;
  const refund = Math.floor(value * cfg.refund);
  function lock() {
    if (
      !active(g, n, c) ||
      !d ||
      d.kind !== "Building" ||
      !c.built.includes(id) ||
      walls.includes(id) ||
      cfg.protected.includes(id) ||
      !Number.isFinite(refund) ||
      refund <= 0
    )
      return "Protected infrastructure";
    if (c.saleTurn === g.turn) return "One sale per city each turn";
    if (!online(g, b, c, id))
      return "Repair this building or its district first";
    if (collection(g, c, id).length) return "Relocate stored Great Works first";
    const child = [...c.built, ...c.queue].find(
      (k) =>
        b.by[k].requires.includes(id) ||
        (id === "B2" && k === "B3") ||
        (id === "B3" && (k === "B4" || advanced.includes(k))),
    );
    if (child) return "Required by " + b.by[child].name;
    return "";
  }
  return { refund, lock: lock() };
}
export function sell(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  id: string,
) {
  const { refund, lock } = sale(w, g, b, n, c, id);
  if (lock) return false;
  c.built = c.built.filter((x) => x !== id);
  c.saleTurn = g.turn;
  delete c.paid[id];
  delete c.locks[id];
  // Keep the former assignment until reconciliation so it cannot become a city-center job.
  delete c.sanctuaries[id];
  if (n.ledger.off[c.at])
    n.ledger.off[c.at] = n.ledger.off[c.at].filter((k) => k !== id);
  reconcileWorkers(c, b, g, territory(w, g, c));
  n.gold += refund;
  const text = c.name + " sold " + b.by[id].name + " / +" + refund + " Gold";
  c.history.push(g.turn + " / " + text);
  if (n === g.nations[0]) g.log.push(text);
  return true;
}

export function manageBudget(w: World, g: Game, b: Book, n: Nation) {
  const forces = n.units.filter((u) => military(b.by[u.id]));
  if (n.gold < 0 && !n.war.length && forces.length > n.cities.length * 2) {
    const surplus = forces
      .filter(
        (u) =>
          !u.person &&
          !u.journey &&
          !u.promotions.length &&
          !u.xp &&
          b.by[u.id].maintenance &&
          !n.cities.some((c) => c.at === u.at) &&
          !n.units.some((v) => v !== u && v.at === u.at),
      )
      .sort((a, z) => b.by[a.id].str! - b.by[z.id].str!)[0];
    if (surplus) return retire(g, n, surplus, b.by[surplus.id]);
  }
  if (!n.known.includes(cfg.currency) || n.gold < cfg.reserve) return false;
  const defending = n.war.length && forces.length < 2 * n.cities.length;
  const options = defending
    ? b.items
        .filter((d) => d.kind === "Unit" && d.domain === "Land" && military(d))
        .sort((a, z) => z.str! - a.str!)
    : cfg.invest.map((id) => b.by[id]).filter(Boolean);
  for (const c of n.cities)
    for (const d of options) {
      if (c.queue.includes(d.id)) continue;
      const q = quote(w, g, b, n, c, d.id, "Gold");
      if (!q.lock && n.gold >= q.amount + cfg.reserve)
        return purchase(w, g, b, n, c, d.id, "Gold");
    }
  return false;
}
