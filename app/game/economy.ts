import { broken, online } from "./condition";
import { held } from "./market";
import {
  commodity,
  compatible,
  improvement,
  commodities,
} from "../engine/commodities";
import { water, fresh, type World } from "../engine/model";
import {
  workedTiles,
  jurisdiction,
  territory,
  stations,
  supplyLine,
  income,
  type Game,
  type Nation,
} from "./engine";
import type { Book } from "./rules";
import { discovered } from "./progression";
import { capacityFor, change, line } from "./ledger";
import {
  pay,
  recipe,
  reservations,
  demand,
  materials,
  type Amounts,
} from "./market";
import industry from "../../public/rules/industry.json";

export function reserves(w: World, g: Game, b: Book, j: number) {
  const d = commodity(w.tiles[j].resource);
  if (!d) return { left: 0, max: 0 };
  const speed = g.economy.speed ? b.balance.speeds[g.speed][0] : 1;
  const scale = g.economy.mapScale
    ? Math.min(2, Math.max(0.75, Math.sqrt(3500 / w.tiles.length)))
    : 1;
  const max = Math.max(
    1,
    Math.round(d.reserves * g.economy.deposit * speed * scale),
  );
  const state = g.deposits[j];
  const regen =
    d.renewable && state ? Math.max(0, g.turn - state.turn) * d.rate : 0;
  return { max, left: state ? Math.min(max, state.left + regen) : max };
}
export function extractionAccess(
  w: World,
  g: Game,
  n: Nation,
  j: number,
  manual = false,
) {
  const holder = jurisdiction(w, g)(j);
  return (
    holder?.n === n || (manual && !holder && !g.tiles[j] && !g.deposits[j])
  );
}
export function outputRate(g: Game, b: Book, n: Nation, key: string) {
  const d = commodity(key);
  if (!d) return 0;

  const boost =
    1 +
    Number(n.known.includes("T60")) * 0.25 +
    Number(n.known.includes("T103")) * 0.5 +
    Number(
      n.cities.some((c) => c.built.includes("B53") && online(g, b, c, "B53")),
    ) *
      0.25;

  return Math.max(1, Math.round(d.rate * boost * g.economy.extraction));
}
export function extract(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  j: number,
  manual = false,
) {
  const t = w.tiles[j],
    d = commodity(t.resource);
  if (
    !d ||
    !discovered(b, n, d.name) ||
    g.deposits[j]?.turn === g.turn ||
    !extractionAccess(w, g, n, j, manual)
  )
    return 0;
  const imp = g.tiles[j];
  if (broken(g, j, imp)) return 0;
  if (manual && g.deposits[j] && !compatible(t.resource, imp, water(t)))
    return 0;
  if (
    !manual &&
    (!compatible(t.resource, imp, water(t)) ||
      !b.by[imp] ||
      b.by[imp].disabled ||
      !b.by[imp].requires.every((id) => n.known.includes(id)))
  )
    return 0;
  const { left } = reserves(w, g, b, j);
  const limited = d.renewable || g.economy.depletion;
  const rate = manual ? 1 : outputRate(g, b, n, d.name);
  const amount = Math.min(
    rate,
    limited ? left : rate,
    capacityFor(g, d.name) - (n.stock[d.name] || 0),
  );
  if (amount <= 0) return 0;
  change(n, d.name, "production", amount);
  g.deposits[j] = { turn: g.turn, left: limited ? left - amount : left };
  return amount;
}
export function sitePower(w: World, land: number[], id: string) {
  if (id === "B97") return land.some((j) => fresh(w, w.tiles[j]));
  if (id === "B102")
    return land.some((j) =>
      w.tiles[j].features.some((f) => /Geothermal|Volcan/.test(f)),
    );
  if (id === "B101") return land.some((j) => water(w.tiles[j]));
  return true;
}
export function operate(w: World, g: Game, b: Book, n: Nation) {
  const l = n.ledger;
  if (l.processed === g.turn || l.turn === g.turn) return;
  l.processed = g.turn;
  l.off = {};
  l.chains = {};
  const snapshots = n.cities.map((c) => ({ c, ...workedTiles(w, g, b, n, c) }));
  for (const { worked } of snapshots)
    for (const j of worked) extract(w, g, b, n, j);
  if (n.cities.some((c) => c.outposts.length)) {
    const served = supplyLine(w, g, n);
    for (const j of stations(w, g, n))
      if (served.has(j)) extract(w, g, b, n, j);
  }
  for (const [key, qty] of Object.entries(l.scrap)) {
    const eff = g.economy.recovery;
    const count = Math.min(
      Math.floor(qty * eff + 1e-8),
      capacityFor(g, key) - (n.stock[key] || 0),
    );
    if (count > 0) {
      change(n, key, "recycling", count);
      l.scrap[key] = Math.max(0, qty - count / eff);
    }
  }
  const rate =
    (g.economy.consumption * g.economy.difficulty) /
    (g.economy.speed ? b.balance.speeds[g.speed][0] : 1);
  const held = reservations(n, b);
  function spend(keys: string[], period = 1, literal = false) {
    const count =
      Math.floor((g.turn * rate) / period + 1e-8) -
      Math.floor(((g.turn - 1) * rate) / period + 1e-8);
    const cost = recipe(
      n,
      Array.from({ length: count }, () => keys).flat(),
      literal,
    );
    if (count === 0) {
      const starved = keys.filter(
        (k) => l.short[k] && !(n.stock[k] > (held[k] || 0)),
      );
      for (const k of starved) line(n, k).unmet = 1;
      return !starved.length;
    }
    if (
      Object.entries(cost).every(
        ([key, v]) => (n.stock[key] || 0) >= (held[key] || 0) + v,
      ) &&
      pay(n, cost)
    )
      return true;
    for (const [k, v] of Object.entries(cost))
      line(n, k).unmet += Math.max(
        0,
        v - Math.max(0, (n.stock[k] || 0) - (held[k] || 0)),
      );
    return false;
  }
  for (const { c, land } of snapshots) {
    const off: string[] = (l.off[c.at] = []);
    for (const [id, key] of Object.entries(industry.fuel)) {
      if (!c.built.includes(id) || !online(g, b, c, id) || b.by[id]?.disabled)
        continue;
      if (!spend([key], 1, true)) off.push(id);
    }
    for (const id of ["B97", "B101", "B102"])
      if (c.built.includes(id) && !sitePower(w, land, id)) off.push(id);
  }
  for (const u of n.units) {
    const key = (industry.upkeep as Record<string, string>)[u.id];
    if (!key) continue;
    const period =
      n.known.includes("T97") && ["Oil", "Coal"].includes(key) ? 8 : 4;
    spend([key], period, true);
  }
  for (const { c } of snapshots) {
    if (
      !industry.chains.some(
        ([id, tech]) => c.built.includes(id) && n.known.includes(tech),
      )
    )
      continue;
    const powered = income(w, g, b, n, c).y.Energy >= 0;
    for (const [plant, tech, product, ...inputs] of industry.chains) {
      if (
        !c.built.includes(plant) ||
        !online(g, b, c, plant) ||
        !n.known.includes(tech) ||
        b.by[plant]?.disabled
      )
        continue;
      if (powered && spend(inputs)) l.chains[c.at + "." + product] = 1;
      else if (powered) l.off[c.at].push(plant);
    }
  }
  for (const k of new Set([
    ...Object.keys(l.short),
    ...Object.keys(l.pending),
  ])) {
    if (l.pending[k]?.unmet) l.short[k] = (l.short[k] || 0) + 1;
    else delete l.short[k];
  }
  for (const u of n.units) {
    const k = (industry.upkeep as Record<string, string>)[u.id];
    if (k && l.short[k] > g.economy.grace) u.mp = Math.max(1, u.mp - 1);
  }
}
export function resourceReport(w: World, g: Game, b: Book, n: Nation) {
  const usesByKey = new Map<string, string[]>();
  for (const x of b.items)
    if (!x.disabled)
      for (const key of materials(x)) {
        if (!usesByKey.has(key)) usesByKey.set(key, []);
        usesByKey.get(key)!.push(x.id);
      }
  const seen = new Set(n.seen);
  const local = new Set(n.cities.flatMap((c) => territory(w, g, c)));
  const posts = new Set(stations(w, g, n)),
    served = posts.size ? supplyLine(w, g, n) : new Set<number>();
  const deposits = new Map<string, number[]>();
  for (const j of seen) {
    const t = w.tiles[j],
      d = t && commodity(t.resource);
    if (!d || !discovered(b, n, d.name)) continue;
    if (!deposits.has(d.name)) deposits.set(d.name, []);
    deposits.get(d.name)!.push(j);
  }
  return [...commodities.values()]
    .filter((d) => discovered(b, n, d.name))
    .map((d) => {
      const key = d.name,
        stock = n.stock[key] || 0,
        row = n.ledger.last[key],
        hold = held(g, b, n, key);
      const production = row?.production || 0,
        consumption = row?.consumption || 0,
        unmet = row?.unmet || 0;
      const available = Math.max(0, stock - hold),
        need = Math.max(0, hold - stock) + unmet;
      const sites = (deposits.get(key) || []).map((j) => ({
        j,
        owned: local.has(j) || posts.has(j),
        improvement: improvement(w.tiles[j].resource, water(w.tiles[j])),
        ...reserves(w, g, b, j),
        active:
          (local.has(j) || !posts.has(j) || served.has(j)) &&
          !broken(g, j, g.tiles[j]) &&
          compatible(w.tiles[j].resource, g.tiles[j], water(w.tiles[j])),
      }));
      const uses = usesByKey.get(key) ?? [];
      const net =
        production +
        (row?.imports || 0) +
        (row?.recycling || 0) -
        consumption -
        (row?.exports || 0) -
        (row?.loss || 0);
      return {
        ...d,
        discovery: b.by[d.id]?.requires ?? d.discovery,
        extraction: b.by[d.improvement]?.requires ?? d.extraction,
        sites,
        stock,
        production,
        consumption,
        net,
        unmet,
        capacity: capacityFor(g, key),
        available,
        opening: row?.opening ?? stock,
        closing: row ? row.opening + net : stock,
        reserved: Math.min(stock, hold),
        imports: row?.imports || 0,
        exports: row?.exports || 0,
        recycled: row?.recycling || 0,
        loss: row?.loss || 0,
        domestic: consumption + unmet,
        exportable: d.tradeable ? available : 0,
        importDemand: need,
        forecast: Math.max(0, need + consumption - production - available),
        importance: demand(n, b, key) * d.scarcity,
        critical: (n.ledger.short[key] || 0) > g.economy.grace,
        alternative: (industry.substitutes as Record<string, string[]>)[key],
        uses,
        facilities: industry.chains
          .filter((x) => x.slice(3).includes(key))
          .map((x) => x[0]),
        partners: n.routes.filter(
          (i) => !n.war.includes(i) && (g.nations[i]?.stock[key] || 0) > 0,
        ),
      };
    });
}
export type ResourceSummary = ReturnType<typeof resourceReport>[number];
export type Delivery = {
  id: string;
  from: number;
  to: number;
  turn: number;
  goods: Amounts;
  payment: Amounts;
  gold: number;
  interval: number;
  remaining: number;
  kind: "exchange" | "gift" | "tribute" | "contract" | "market";
  embargoed: boolean;
};
