import { city, jurisdiction, domain, supplyLine } from "./engine";
import { build } from "./planner";
import { line, getTilesInRadius } from "../engine/hex";
import { it, expect } from "vitest";
import {
  commodities,
  canonical,
  commodity,
  categories,
} from "../engine/commodities";
import { resources, sites } from "../engine/data";
import { defaults } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { meets, builtinDefinition } from "../engine/catalog";
import { standard as b, restoreRoster } from "./rules";
import { income, start, territory, unit } from "./engine";
import { turn } from "./turn";
import { change, capacityFor, closeLedger } from "./ledger";
import {
  resourceReport,
  extract,
  reserves,
  operate,
  sitePower,
} from "./economy";
import { recipe, exchange, consume, demand, materials } from "./market";
import { readGame, upgradeGame } from "./save";
const map = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  abundance: 65,
});
function setup(key = "Iron") {
  const w = structuredClone(map),
    g = start(w, b),
    n = g.nations[0],
    c = n.cities[0];
  const j = territory(w, g, c).find((j) => j !== c.at)!;
  Object.assign(w.tiles[j], {
    resource: key,
    terrain: "Grassland",
    relief: "Hills",
    features: [],
    wonder: "",
  });
  c.manual = [j];
  n.seen.push(j);
  g.economy.mapScale = false;
  return { w, g, n, c, j };
}
it("classifies every physical asset, resolves inputs and generates only active deposits", () => {
  expect(commodities.size).toBe(42);
  expect(new Set([...commodities.values()].map((x) => x.category))).toEqual(
    new Set(categories),
  );
  for (const k of resources)
    if (!sites.includes(k)) expect(commodity(k)).toBeDefined();
  for (const d of commodities.values()) {
    expect(b.by[d.id].name).toBe(d.name);
    expect(b.by[d.improvement].kind).toBe("Improvement");
    expect(builtinDefinition(d.name)?.category).toBe(d.category);
  }
  for (const x of b.items)
    for (const k of materials(x)) expect(commodity(k)).toBeDefined();
  for (const t of map.tiles)
    if (t.resource) {
      expect(canonical(t.resource)).toBe(t.resource);
      expect(meets(t, builtinDefinition(t.resource)!)).toBe(true);
    }
});
it("does not reveal or work a deposit before discovery and extraction technology", () => {
  const { w, g, n, j } = setup();
  g.tiles[j] = "I3";
  expect(resourceReport(w, g, b, n).some((d) => d.name === "Iron")).toBe(false);
  expect(extract(w, g, b, n, j)).toBe(0);
  n.known.push("T25");
  expect(extract(w, g, b, n, j)).toBe(0);
  n.known.push("T11");
  g.tiles[j] = "I1";
  expect(extract(w, g, b, n, j)).toBe(0);
  g.tiles[j] = "I3";
  expect(extract(w, g, b, n, j)).toBe(2);
  expect(extract(w, g, b, n, j)).toBe(0);
  expect(
    resourceReport(w, g, b, n)
      .find((d) => d.name === "Iron")
      ?.sites.some((s) => s.j === j),
  ).toBe(true);
});
it("caps storage without draining reserves and honors depletion switches", () => {
  const { w, g, n, j } = setup();
  n.known = ["T11", "T25"];
  g.tiles[j] = "I3";
  n.stock.Iron = capacityFor(g, "Iron") - 1;
  g.deposits[j] = { turn: 0, left: 1 };
  expect(extract(w, g, b, n, j)).toBe(1);
  g.turn++;
  change(n, "Iron", "consumption", 2);
  expect(extract(w, g, b, n, j)).toBe(0);
  g.economy.depletion = false;
  expect(extract(w, g, b, n, j)).toBe(2);
  g.turn++;
  expect(extract(w, g, b, n, j)).toBe(0);
  closeLedger(n, g.turn);
});
it("renews only elapsed sustainable yield", () => {
  const { w, g, n, j } = setup("Wheat");
  g.tiles[j] = "I1";
  n.known = ["T07"];
  g.economy.extraction = 3;
  expect(extract(w, g, b, n, j)).toBe(3);
  g.turn++;
  expect(reserves(w, g, b, j).left).toBe(10);
  g.turn += 10;
  expect(reserves(w, g, b, j).left).toBe(12);
});
it("preserves legacy maps, custom goods, old rule IDs and surplus stocks across reload", () => {
  const { w, g, n, j } = setup("Diamonds");
  const old = JSON.parse(JSON.stringify(g));
  delete old.economy;
  delete old.deposits;
  delete old.nations[0].ledger;
  old.nations[0].stock = { Diamonds: 16, Gems: 4, Custom: 7 };
  const next = upgradeGame(readGame(old, w, b));
  expect(next.nations[0].stock).toEqual({ Gems: 20, Custom: 7 });
  expect(readGame(next, w, b)).toEqual(next);
  expect(w.tiles[j].resource).toBe("Diamonds");
  const rules = restoreRoster({
    balance: b.balance,
    items: b.items.filter((x) => !["S88", "S89"].includes(x.id)),
  });
  expect(rules.by.S88.name).toBe("Silicon");
  expect(n.stock).toEqual({});
});
it("reserves queued supplies before trade and accounts for both sides", () => {
  const { g, n, c } = setup(),
    o = g.nations[1];
  n.known = ["C9", "T25"];
  n.routes = [1];
  o.gold = 300;
  n.stock.Iron = 1;
  c.queue = ["U30"];
  expect(exchange(g, b, 1, "Iron", false)).toBe(false);
  c.queue = [];
  expect(exchange(g, b, 1, "Iron", false)).toBe(true);
  expect(n.ledger.pending.Iron.exports).toBe(1);
  expect(o.ledger.pending.Iron.imports).toBe(1);
  closeLedger(n, 1);
  closeLedger(o, 1);
});
it("requires technology and twice the input to replace titanium, with atomic consumption", () => {
  const { n } = setup();
  n.stock.Aluminum = 2;
  expect(recipe(n, ["Titanium"])).toEqual({ Titanium: 1 });
  n.known = ["T94"];
  expect(recipe(n, ["Titanium"])).toEqual({ Aluminum: 2 });
  expect(consume(n, b.by.D18)).toBe(false);
  expect(n.stock.Aluminum).toBe(2);
  n.stock.Silicon = 1;
  expect(consume(n, b.by.D18)).toBe(true);
  expect(n.stock.Aluminum).toBe(0);
  const early = demand(n, b, "Lithium");
  n.known.push("T98");
  expect(demand(n, b, "Lithium")).toBeGreaterThan(early);
});
it("shuts down unfueled plants, uses powered chains once and never burns batteries", () => {
  const { w, g, n, c } = setup();
  n.known = ["T64", "T69", "T98"];
  c.built.push("B95", "B55");
  n.stock = { Lithium: 2, Iron: 2, Coal: 2 };
  operate(w, g, b, n);
  expect(n.ledger.off[c.at]).toContain("B95");
  expect(n.stock.Lithium).toBe(2);
  expect(income(w, g, b, n, c).y.Energy).toBeLessThan(0);
  closeLedger(n, g.turn++);
  n.stock.Oil = 1;
  operate(w, g, b, n);
  operate(w, g, b, n);
  expect(n.stock.Oil).toBe(0);
  expect(n.ledger.chains[c.at + ".Steel"]).toBe(1);
  expect(n.stock.Iron).toBe(1);
  expect(n.stock.Coal).toBe(1);
  expect(sitePower(w, [], "B102")).toBe(false);
});
it("recovers only spent scrap after environmental research", () => {
  const { w, g, n } = setup();
  n.stock.Iron = 10;
  change(n, "Iron", "consumption", 2);
  n.known.push("T91");
  change(n, "Iron", "consumption", 5);
  operate(w, g, b, n);
  expect(n.stock.Iron).toBe(5);
  expect(n.ledger.pending.Iron.recycling).toBe(2);
  closeLedger(n, g.turn++);
  operate(w, g, b, n);
  expect(n.stock.Iron).toBe(5);
});
it("reduces mobility under prolonged supply failure without deleting units", () => {
  const { w, g, n } = setup();
  n.units.push(unit("U41", n.cities[0].at, b));
  g.economy.grace = 0;
  g.turn = 4;
  const u = n.units.at(-1)!;
  u.mp = 5;
  operate(w, g, b, n);
  expect(u.mp).toBe(4);
  expect(n.ledger.pending.Oil.unmet).toBe(1);
});
it("balances every stock flow through deterministic extraction, power and recovery for 60 turns", () => {
  function run() {
    const { w, g, n, c, j } = setup();
    g.nations = [n];
    n.known = ["T11", "T25", "T59", "T64", "T91"];
    g.tiles[j] = "I3";
    n.stock.Coal = 55;
    c.built.push("B55", "B94");
    for (let i = 0; i < 60; i++) {
      turn(w, g, b);
      for (const [k, v] of Object.entries(n.ledger.last)) {
        expect(
          v.opening +
            v.production +
            v.imports +
            v.recycling -
            v.consumption -
            v.exports -
            v.loss,
        ).toBe(n.stock[k] ?? 0);
        expect(n.stock[k] || 0).toBeGreaterThanOrEqual(0);
        expect(n.stock[k] || 0).toBeLessThanOrEqual(capacityFor(g, k));
      }
    }
    expect(g.turn).toBe(61);
    expect(n.stock.Coal).toBe(0);
    expect(n.ledger.short.Coal).toBeGreaterThan(0);
    return g;
  }
  expect(run()).toEqual(run());
});

it("allows expensive late fabrication without creating stock", () => {
  const { w, g, n, c } = setup();
  n.known = ["T117"];
  const ship = b.by.U67;
  expect(consume(n, ship)).toBe(false);
  c.built.push("B59", "B103");
  expect(consume(n, ship)).toBe(true);
  expect(n.stock).toEqual({});
  expect(resourceReport(w, g, b, n).every((r) => r.production === 0)).toBe(
    true,
  );
});
it("reserves fuel for queued ships ahead of power generation", () => {
  const { w, g, n, c } = setup();
  n.stock.Coal = 1;
  n.known = ["T59"];
  c.built.push("B94");
  c.queue = ["U56"];
  operate(w, g, b, n);
  expect(n.stock.Coal).toBe(1);
  expect(n.ledger.off[c.at]).toContain("B94");
});

it("scales fuel use by speed", () => {
  for (const [speed, amount] of [
    ["Blitz", 18],
    ["Standard", 6],
    ["Marathon", 2],
  ] as const) {
    const { w, g, n, c } = setup();
    g.speed = speed;
    g.nations = [n];
    n.stock.Coal = 40;
    n.known = ["T59"];
    c.built.push("B94");
    for (let i = 0; i < 6; i++) turn(w, g, b);
    expect(n.stock.Coal).toBe(40 - amount);
  }
});
it("runs storage, electronics and robotics on clean electricity", () => {
  const { w, g, n, c } = setup();
  n.known = ["T98", "T76", "T103", "T92", "T97", "T107"];
  c.built.push("B54", "B56", "B58", "B99", "B100", "B101", "B103");
  n.stock = { Silicon: 2, Copper: 1, Lithium: 1, "Rare Earth Elements": 1 };
  operate(w, g, b, n);
  expect(Object.keys(n.ledger.chains)).toEqual([
    c.at + ".Electronics",
    c.at + ".Batteries",
    c.at + ".Robotics",
  ]);
  expect(Object.values(n.stock).every((q) => q === 0)).toBe(true);
  expect(income(w, g, b, n, c).y.Energy).toBeGreaterThan(0);
});

function frontierSite(key: string) {
  const { w, g, n, c } = setup();
  const holder = jurisdiction(w, g);
  const j = getTilesInRadius(w, w.tiles[c.at], 5, true).find(
    (j) =>
      !holder(j) &&
      !g.nations.some((o) => o.units.some((u) => u.at === j)) &&
      line(w, w.tiles[c.at], w.tiles[j]).every(
        (i) => i >= 0 && (!holder(i) || holder(i)?.n === n),
      ),
  )!;
  const path = line(w, w.tiles[c.at], w.tiles[j]);
  for (const i of path.slice(1))
    Object.assign(w.tiles[i], {
      terrain: "Grassland",
      relief: "Hills",
      resource: i === j ? key : "",
      features: [],
      wonder: "",
    });
  n.seen.push(...path);
  n.known.push("T08", "T11", "T19", "T59", "T83", "T24", "C1");
  const worker = unit("U2", j, b);
  n.units.push(worker);
  return { w, g, n, c, j, path, worker };
}
it.each([
  ["Horses", "I2"],
  ["Coal", "I3"],
  ["Uranium", "I3"],
])(
  "connects remote %s without a citizen and preserves the claim",
  (key, id) => {
    const { w, g, n, c, j, path, worker } = frontierSite(key);
    expect(build(w, g, b, n, worker, b.by[id])).toBe(true);
    expect(territory(w, g, c)).not.toContain(j);
    expect(domain(w, g, c)).toContain(j);
    expect(supplyLine(w, g, n).has(j)).toBe(false);
    const copy = readGame(g, w, b);
    expect(copy.nations[0].cities[0].outposts).toContain(j);
    for (const i of path.slice(2, -1)) g.roads[i] = "A1";
    expect(supplyLine(w, g, n).has(j)).toBe(true);
    g.damage[path[3] + ":A1"] = { hp: 0, mode: "pillaged" };
    expect(supplyLine(w, g, n).has(j)).toBe(false);
    delete g.damage[path[3] + ":A1"];
    const before = n.stock[key] || 0;
    operate(w, g, b, n);
    expect(n.stock[key]).toBeGreaterThan(before);
  },
);
it("extends influence across gaps without creating more citizen slots", () => {
  const { w, g, n, c, path, j } = frontierSite("");
  n.cities.push(city(j, "East"));
  c.border = 250;
  expect(domain(w, g, c)).not.toContain(path[4]);
  n.cities[1].border = 40;
  expect(domain(w, g, n.cities[1])).toContain(path[4]);
  n.cities.pop();
  c.border = 1000;
  expect(domain(w, g, c)).toContain(j);
  expect(territory(w, g, c)).not.toContain(j);
});
it("requires roads for remote post income and rejects foreign claims", () => {
  const { w, g, n, c, path, j, worker } = frontierSite("");
  expect(build(w, g, b, n, worker, b.by.I10)).toBe(true);
  const gold = income(w, g, b, n, c).y.Gold;
  for (const i of path.slice(2, -1)) g.roads[i] = "A1";
  expect(income(w, g, b, n, c).y.Gold).toBeGreaterThan(gold);
  const o = g.nations[1],
    other = unit("U2", j, b);
  o.units.push(other);
  o.known.push("C1");
  expect(build(w, g, b, o, other, b.by.A1)).toBe(false);
});
