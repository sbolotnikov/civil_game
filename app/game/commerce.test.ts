import { finish } from "./engine";
import { expect, it } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { start, unit, city } from "./engine";
import { standard as b } from "./rules";
import { firstContact, setRoute, formal, diagnostics } from "./diplomacy";
import {
  proposeTrade,
  respondTrade,
  validateCommerce,
  dispatchTurn,
  routeFor,
  setupCommerce,
  assessOffer,
} from "./commerce";
import { refreshLanes, makeLane, assignLane } from "./freight";
import { closeLedger, capacityFor } from "./ledger";
import { readGame } from "./save";
import { held, exchange } from "./market";
import { answer, draft, send } from "./accords";
import type { Order } from "../engine/commerce";
const map = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "freight",
});
function fixture() {
  const w = structuredClone(map),
    g = start(w, b);
  for (const n of g.nations) {
    n.gold = 500;
    n.known = ["C9", "T13", "T25", "T59"];
    g.diplomacy.factions[n.factionId].controller = "human";
  }
  const [n, o, p] = g.nations,
    a = n.factionId,
    c = o.factionId;
  firstContact(g, a, c, "intro");
  expect(setRoute(g, a, c, true)).toBe(true);
  n.stock.Iron = 10;
  o.stock.Coal = 10;
  const order: Order = {
    from: 0,
    to: 1,
    key: "Iron",
    qty: 2,
    swap: "",
    units: 0,
    interval: 2,
    count: 1,
    gold: 40,
  };
  function sign(changes: Partial<Order> = {}) {
    const d = proposeTrade(w, g, b, 0, { ...order, ...changes })!;
    expect(d).toBeDefined();
    expect(respondTrade(w, g, b, d.id, 1, "Accept")).toBe(true);
    return d;
  }
  function advance() {
    dispatchTurn(w, g, b);
    for (const m of g.nations) closeLedger(m, g.turn);
    for (const l of g.commerce.routes) l.used = 0;
    g.turn++;
  }
  return { w, g, n, o, p, a, c, order, sign, advance };
}
it("settles a physical barter once and reconciles the gold sink", () => {
  const { g, w, sign, n, o, advance } = fixture(),
    d = sign({ swap: "Coal", units: 1 });
  expect(respondTrade(w, g, b, d.id, 1, "Accept")).toBe(false);
  expect([n.stock.Iron, o.stock.Iron, n.stock.Coal, o.stock.Coal]).toEqual([
    8, 2, 1, 9,
  ]);
  expect(n.gold + o.gold + g.commerce.cargo[0].fee).toBe(1000);
  expect(g.commerce.cargo[0].tariff).toBe(2);
  advance();
  expect(n.ledger.last.Iron.exports).toBe(2);
  expect(o.ledger.last.Coal.exports).toBe(1);
  validateCommerce(w, g);
});
it("preserves in-flight escrow on reload and rejects replayed cargo", () => {
  const { w, g, n, o, sign } = fixture();
  g.commerce.rules.logistics = "Advanced";
  sign();
  expect(n.stock.Iron).toBe(8);
  expect(o.stock.Iron).toBeUndefined();
  expect(n.gold).toBe(500);
  const h = readGame(JSON.parse(JSON.stringify(g)), w, b);
  h.turn = h.commerce.cargo[0].eta;
  dispatchTurn(w, h, b);
  dispatchTurn(w, h, b);
  expect(h.nations[1].stock.Iron).toBe(2);
  expect(h.nations[0].gold).toBe(538);
  h.commerce.cargo.push({ ...h.commerce.cargo[0] });
  expect(() => readGame(h, w, b)).toThrow();
});
it("returns cargo and refunds a payment when war breaks out", () => {
  const { g, w, n, o, a, c, sign } = fixture();
  g.commerce.rules.logistics = "Advanced";
  sign();
  formal(g, a, c, "war");
  dispatchTurn(w, g, b);
  expect(n.stock.Iron).toBe(10);
  expect(o.gold).toBe(500);
  expect(g.commerce.cargo[0].state).toBe("Returned");
  expect(exchange(g, b, 1, "Iron", false)).toBe(false);
});
it("reserves queued and contracted exports without double charging", () => {
  const { n, g, o, sign, advance } = fixture();
  const d = sign({ count: 3 });
  expect(held(g, b, n, "Iron")).toBe(2);
  for (let i = 0; i < 9; i++) advance();
  expect(d.delivered).toBe(3);
  expect(n.stock.Iron).toBe(4);
  expect(o.stock.Iron).toBe(6);
  expect(g.commerce.cargo).toHaveLength(3);
});
it("defaults after grace without creating goods or negative inventories", () => {
  const { n, g, o, sign, advance } = fixture();
  n.stock.Iron = 2;
  const d = sign({ count: 2 });
  for (let i = 0; i < 8; i++) advance();
  expect(d.state).toBe("Defaulted");
  expect(n.stock.Iron).toBe(0);
  expect(o.stock.Iron).toBe(2);
  expect(diagnostics(g)).toEqual([]);
});
it("protects strategic reserves, capacity, cash and undiscovered resources", () => {
  const { w, g, n, o, order } = fixture();
  const tryDeal = () => proposeTrade(w, g, b, 0, order);
  g.commerce.reserves[0] = { Iron: 10 };
  expect(tryDeal()).toBeUndefined();
  g.commerce.reserves[0] = {};
  o.stock.Iron = capacityFor(g, "Iron");
  expect(tryDeal()).toBeUndefined();
  o.stock.Iron = 0;
  o.gold = 1;
  expect(tryDeal()).toBeUndefined();
  o.gold = 500;
  n.known = [];
  expect(tryDeal()).toBeUndefined();
  expect(proposeTrade(w, g, b, 0, { ...order, qty: -1 })).toBeUndefined();
});
it("honors embargo and free trade treaties", () => {
  const { g, w, a, c, sign, order } = fixture();
  expect(send(g, a, c, draft("trade"))).toBe(true);
  expect(answer(g, g.diplomacy.intentions[0].id, c, true)).toBe(true);
  sign();
  expect(g.commerce.cargo[0].tariff).toBe(0);
  g.turn += 25;
  expect(send(g, a, c, draft("embargo"))).toBe(true);
  expect(answer(g, g.diplomacy.intentions.at(-1)!.id, c, true)).toBe(true);
  expect(proposeTrade(w, g, b, 0, order)).toBeUndefined();
});
it("rejects stale offers and handles negotiation changes", () => {
  const { g, w, o, order } = fixture(),
    d = proposeTrade(w, g, b, 0, order)!;
  expect(respondTrade(w, g, b, d.id, 0, "Accept")).toBe(false);
  expect(respondTrade(w, g, b, d.id, 1, "Counter", 45)).toBe(true);
  expect(respondTrade(w, g, b, d.id, 1, "Accept")).toBe(false);
  o.gold = 0;
  expect(respondTrade(w, g, b, d.id, 0, "Accept")).toBe(false);
  expect(d.delivered).toBe(0);
  g.turn = d.deadline;
  dispatchTurn(w, g, b);
  expect(d.state).toBe("Expired");
});
it("connects cities on rail and increases capacity with a caravan", () => {
  const { g, w, n } = fixture();
  for (const t of w.tiles) {
    t.terrain = "Grassland";
    t.relief = "Flatland";
    g.roads[t.id] = "A5";
  }
  const l = routeFor(w, g, b, 0, 1)!;
  expect(l.mode).toBe("Rail");
  n.units.push(unit("U6", l.start, b));
  expect(routeFor(w, g, b, 0, 1)!.capacity).toBeGreaterThanOrEqual(l.capacity);
  n.cities.push(city(l.path[2], "Depot"));
  refreshLanes(w, g, b);
  expect(assignLane(w, g, b, 0, 0, l.start, l.path[2])).toBe(true);
  expect(g.commerce.routes.some((t) => t.a === t.b)).toBe(true);
});
it("tracks naval blockades and restores shipping after peace", () => {
  const { g, w, n, p, a, o } = fixture();
  for (const t of w.tiles) {
    t.terrain = "Coast";
    t.relief = "Flatland";
  }
  const lane = () => makeLane(w, g, b, 0, 1, n.cities[0].at, o.cities[0].at);
  const l = lane();
  expect(l.mode).toBe("Sea");
  firstContact(g, a, p.factionId, "intro");
  formal(g, a, p.factionId, "war");
  p.units = [unit("U56", l.path[2], b)];
  expect(lane().blocked).toBe("Naval blockade");
  formal(g, a, p.factionId, "peace");
  expect(lane().blocked).toBe("");
});
it("lets AI buy real surplus, adjust prices and negotiate", () => {
  const { g, w, o, n, order } = fixture();
  g.diplomacy.factions[o.factionId].controller = "ai";
  const d = proposeTrade(w, g, b, 0, { ...order, gold: 0 })!;
  assessOffer(w, g, b, d);
  expect(d.delivered).toBe(1);
  dispatchTurn(w, g, b);
  const price = g.commerce.prices.Iron;
  g.turn++;
  n.ledger.short.Iron = 3;
  n.cities[0].queue = [
    "U30",
    "U30",
    "U30",
    "U30",
    "U30",
    "U30",
    "U30",
    "U30",
    "U30",
  ];
  dispatchTurn(w, g, b);
  expect(g.commerce.prices.Iron).toBeGreaterThan(price);
});
it("migrates earlier saves and validates scenario supplies", () => {
  const { g, w } = fixture(),
    legacy = JSON.parse(JSON.stringify(g));
  delete legacy.commerce;
  expect(readGame(legacy, w, b).commerce.deals).toEqual([]);
  expect(() =>
    setupCommerce(
      { ...w, cargoSetup: [{ slot: 18, key: "Coal", stock: 1, reserve: 0 }] },
      g,
    ),
  ).toThrow();
});

import { reviseTrade } from "./commerce";
it("renegotiates remaining deliveries without changing past payments", () => {
  const { g, n, w, o, sign } = fixture();
  const d = sign({ count: 3 });
  g.diplomacy.factions[o.factionId].controller = "ai";
  const paid = n.gold;
  expect(reviseTrade(w, g, b, d.id, 0, 5, 4)).toBe(true);
  expect(d.terms.gold).toBe(5);
  expect(n.gold).toBe(paid);
  expect(reviseTrade(w, g, b, d.id, 0, 4000, 3)).toBe(false);
  expect(d.terms.interval).toBe(4);
});
it("sustains repeated demand and supply shocks without exceeding price bounds", () => {
  const { g, w, n } = fixture();
  for (let i = 0; i < 40; i++) {
    n.ledger.short.Coal = 5;
    dispatchTurn(w, g, b);
    g.turn++;
  }
  const high = g.commerce.prices.Coal;
  n.ledger.short = {};
  n.stock.Coal = 30;
  for (let i = 0; i < 40; i++) {
    dispatchTurn(w, g, b);
    g.turn++;
  }
  expect(g.commerce.prices.Coal).toBeLessThan(high);
  expect(g.commerce.prices.Coal).toBeGreaterThan(0);
});

it("excludes an isolated partner until a maritime path opens", () => {
  const { w, g, n, o, order } = fixture();
  n.known = o.known = ["C9", "T25"];
  for (const t of w.tiles)
    if (t.id !== n.cities[0].at && t.id !== o.cities[0].at) {
      t.terrain = "Coast";
      t.relief = "Flatland";
    }
  refreshLanes(w, g, b);
  expect(routeFor(w, g, b, 0, 1)?.blocked).toBe("No accessible path");
  expect(proposeTrade(w, g, b, 0, order)).toBeUndefined();
  expect(exchange(g, b, 1, "Iron", false)).toBe(false);
  n.known = ["C9", "T25", "T13"];
  g.turn++;
  refreshLanes(w, g, b);
  expect(routeFor(w, g, b, 0, 1)?.mode).toBe("Sea");
  expect(exchange(g, b, 1, "Iron", false)).toBe(true);
  expect(g.commerce.cargo[0].state).toBe("Delivered");
});
it("does not accept a lopsided barter merely because gold is zero", () => {
  const { w, g, o, order } = fixture();
  g.diplomacy.factions[o.factionId].controller = "ai";
  const d = proposeTrade(w, g, b, 0, {
    ...order,
    qty: 1,
    swap: "Coal",
    units: 3,
    gold: 0,
  })!;
  assessOffer(w, g, b, d);
  expect(d.state).toBe("Rejected");
  expect(o.stock.Coal).toBe(10);
});

it("recruits a Horseman from delivered Horses without a home pasture", () => {
  const { w, g, n, o, sign } = fixture();
  n.known.push("T19");
  o.known.push("T19");
  n.stock.Horses = 3;
  o.stock.Horses = 0;
  sign({ key: "Horses", qty: 1 });
  expect(o.stock.Horses).toBe(1);
  expect(finish(w, g, b, o, o.cities[0], b.by.U29)).toBe(true);
  expect(o.stock.Horses).toBe(0);
});
