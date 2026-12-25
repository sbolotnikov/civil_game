import { fight, preview } from "./battle";
import { resolveReligion, suggested } from "./spirit";
import { expect, it } from "vitest";
import { defaults } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { getHexDistance } from "../engine/hex";
import { city, start, unit, income, move } from "./engine";
import { standard as b } from "./rules";
import { firstContact, setRoute } from "./diplomacy";
import { dispatchTurn, proposeTrade, respondTrade } from "./commerce";
import {
  advance,
  establish,
  offer,
  manage,
  intercept,
  automate,
  fleet,
} from "./tradeJourneys";
import { slotsFor } from "./freight";
import { readGame } from "./save";
import { postKey } from "./transport";
import { keyOf } from "./condition";
import { turn } from "./turn";
const map = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "freight",
});
function setup(foreign = false) {
  const w = structuredClone(map),
    g = start(w, b),
    [n, o] = g.nations,
    a = n.cities[0],
    u = unit("U5", a.at, b);
  for (const t of w.tiles)
    Object.assign(t, {
      terrain: "Grassland",
      relief: "Flatland",
      features: [],
      wonder: "",
      resource: "",
      river: 0,
    });
  const end = w.tiles.find(
    (t) => getHexDistance(w, w.tiles[a.at], t) === 7,
  )!.id;
  const c = city(end, "Depot");
  n.units = [u];
  n.seen.push(end);
  for (const f of g.nations) {
    f.gold = 500;
    f.known = ["C1", "C9", "T13", "T25", "T59"];
    g.diplomacy.factions[f.factionId].controller = "human";
  }
  if (foreign) {
    o.cities = [c];
    o.units = [];
    firstContact(g, n.factionId, o.factionId, "intro");
    expect(setRoute(g, n.factionId, o.factionId, true)).toBe(true);
  } else n.cities.push(c);
  const begin = (contract = 0) =>
    establish(w, g, b, 0, u, Number(foreign), end, contract);
  function step() {
    const r = fleet(g, 0)[0];
    u.mp = 3;
    advance(w, g, b, r);
    g.turn++;
    return r;
  }
  return { g, w, n, o, u, a, c, begin, step };
}
it("migrates idle traders and counts only operational slots", () => {
  const { g, w, n, u, a } = setup();
  const cap = slotsFor(n, g, b);
  n.units.push(unit("U6", u.at, b));
  expect(slotsFor(n, g, b)).toBe(cap);
  a.built.push("B43");
  expect(slotsFor(n, g, b)).toBe(cap + 1);
  g.damage[keyOf(a.at, "B43")] = { mode: "pillaged", hp: 0 };
  expect(slotsFor(n, g, b)).toBe(cap);
  const raw = JSON.parse(JSON.stringify(g));
  delete raw.commerce.journeys;
  delete raw.nations[0].units[0].caravan;
  expect(readGame(raw, w, b).nations[0].units[0].caravan).toBe(0);
});
it("moves on land, suspends, repeats, builds posts and recalls without teleporting", () => {
  const { g, w, u, a, c, step, begin, n } = setup();
  expect(begin()).toBe(true);
  expect(begin()).toBe(false);
  const r = step();
  expect(u.at).not.toBe(a.at);
  expect(u.at).not.toBe(c.at);
  expect(
    income(w, g, b, n, c).sources.some((x) => x.name.startsWith("Caravan")),
  ).toBe(true);
  const j = u.at;
  manage(g, 0, r.id, "Suspend");
  step();
  expect(u.at).toBe(j);
  expect(move(w, g, b, n, u, r.path[2])).toBe(false);
  manage(g, 0, r.id, "Resume");
  for (let z = 0; z < 16 && r.trips < 2; z++) step();
  expect(g.commerce.posts[postKey(0, c.at)]).toBe(2);
  manage(g, 0, r.id, "Recall");
  expect(u.at).toBe(c.at);
  for (let z = 0; z < 6 && u.caravan; z++) step();
  expect(u.at).toBe(a.at);
  expect(u.caravan).toBe(0);
  expect(u.mp).toBe(0);
});
it("applies roads, rail and damage, reroutes and recovers", () => {
  const { w, g, u, c } = setup(),
    plan = () => offer(w, g, b, 0, u, 0, c);
  const before = plan();
  for (const t of w.tiles) g.roads[t.id] = "A2";
  expect(plan().cost).toBeLessThan(before.cost);
  for (const t of w.tiles) g.roads[t.id] = "A5";
  const rail = plan();
  expect(rail.rail).toBeGreaterThan(0);
  const j = rail.path[3];
  g.damage[keyOf(j, "A5")] = { mode: "pillaged", hp: 0 };
  expect(plan().path).not.toContain(j);
  delete g.damage[keyOf(j, "A5")];
  expect(plan().path).toEqual(rail.path);
});
it("gates ocean trade on both harbors and navigation", () => {
  const { w, g, u, c, n, a } = setup(),
    plan = () => offer(w, g, b, 0, u, 0, c);
  for (const t of w.tiles)
    if (t.id !== a.at && t.id !== c.at) t.terrain = "Ocean";
  expect(plan().reason).toBeTruthy();
  n.known.push("T27", "T48");
  a.built.push("D8");
  expect(plan().reason).toBeTruthy();
  c.built.push("D8");
  expect(plan().sea).toBeGreaterThan(0);
  g.damage[keyOf(c.at, "D8")] = { hp: 0, mode: "pillaged" };
  expect(plan().reason).toBeTruthy();
});
function deal(key = "Iron") {
  const f = setup(true),
    { g, w, n, o, begin } = f;
  n.stock[key] = 10;
  o.stock[key] = 0;
  const d = proposeTrade(w, g, b, 0, {
    from: 0,
    to: 1,
    key,
    qty: 2,
    swap: "",
    units: 0,
    interval: 2,
    count: 1,
    gold: 40,
  })!;
  expect(d).toBeDefined();
  expect(begin(d.id)).toBe(true);
  expect(respondTrade(w, g, b, d.id, 1, "Accept")).toBe(true);
  return { ...f, d };
}
it("escrows once, bypasses scheduled freight and delivers only on physical arrival after reload", () => {
  const { w, g, n, o, step } = deal();
  step();
  expect(n.stock.Iron).toBe(8);
  expect(o.stock.Iron).toBe(0);
  dispatchTurn(w, g, b);
  expect(o.stock.Iron).toBe(0);
  const h = readGame(g, w, b),
    r = h.commerce.journeys[0];
  for (let z = 0; z < 4 && !r.trips; z++) {
    h.nations[0].units[0].mp = 3;
    advance(w, h, b, r);
    advance(w, h, b, r);
    h.turn++;
  }
  expect(h.nations[1].stock.Iron).toBe(2);
  expect(h.commerce.cargo).toHaveLength(1);
  expect(readGame(h, w, b).commerce.deals[0].delivered).toBe(1);
});
it("blocks missing supplies and intercepts exactly once", () => {
  const { g, n, o, u, step } = deal();
  n.stock.Iron = 0;
  expect(step().status).toBe("Delayed");
  n.stock.Iron = 5;
  step();
  const gold = o.gold;
  intercept(g, u, 1);
  expect(o.gold).toBeGreaterThan(gold);
  const paid = o.gold;
  intercept(g, u, 1);
  expect(o.gold).toBe(paid);
  expect(g.commerce.cargo[0].state).toBe("Lost");
  expect(n.stock.Iron).toBe(3);
});
it("stops income during war and resolves reserved cargo", () => {
  const { n, g, step } = deal();
  step();
  n.war.push(1);
  const r = step();
  expect(r.recall).toBe(true);
  expect(g.commerce.cargo[0].state).toBe("Returned");
  expect(n.stock.Iron).toBe(10);
});
it("handles capture and rejects missing commercial access", () => {
  const { n, o, begin, c, step } = setup(true);
  n.routes = [];
  expect(begin()).toBe(false);
  n.routes = [1];
  expect(begin()).toBe(true);
  step();
  o.cities = [];
  n.cities.push(c);
  expect(step().recall).toBe(true);
});
it("respects manual settings and assigns automated traders in turn processing", () => {
  const { g, w, u } = setup();
  expect(automate(w, g, b, 0, u)).toBe(false);
  u.priority = "Growth";
  turn(w, g, b);
  expect(u.caravan).toBeGreaterThan(0);
});
it("selects a safe AI route and enforces capacity", () => {
  const { g, w, u, n, c } = setup();
  expect(automate(w, g, b, 0, u, true)).toBe(true);
  for (let j = 1; j <= slotsFor(n, g, b); j++) {
    const v = unit("U6", u.at, b);
    n.units.push(v);
    expect(establish(w, g, b, 0, v, 0, c.at)).toBe(j < slotsFor(n, g, b));
  }
});

import { spawn, placeable } from "./communities";
import { frontier } from "../engine/frontier";
it("trades with specialized independent cities", () => {
  const { w, g, u, n } = setup();
  g.frontier = frontier.parse({ late: false });
  const j = w.tiles.find(
    (t) => placeable(w, g, t.id) && getHexDistance(w, w.tiles[u.at], t) < 14,
  )!.id;
  const o = spawn(w, g, b, j, {
    type: "Agricultural",
    stage: 3,
    name: "Amber",
  })!;
  if (!o.known.includes("C9")) o.known.push("C9");
  firstContact(g, n.factionId, o.factionId, "citySight");
  n.seen.push(j);
  expect(setRoute(g, n.factionId, o.factionId, true)).toBe(true);
  expect(establish(w, g, b, 0, u, g.nations.indexOf(o), j)).toBe(true);
  expect(fleet(g, 0)[0].food).toBe(1);
});
it("imports luxury goods only after returning home and counts one copy", () => {
  const { w, g, n, o, begin, step, a } = setup(true);
  for (const party of [n, o])
    party.known = b.items.filter((x) => x.kind === "Tech").map((x) => x.id);
  o.stock.Silk = 6;
  n.stock.Silk = 0;
  const d = proposeTrade(w, g, b, 0, {
    from: 1,
    to: 0,
    key: "Silk",
    qty: 2,
    swap: "",
    units: 0,
    interval: 2,
    count: 1,
    gold: 40,
  })!;
  expect(begin(d.id)).toBe(true);
  expect(respondTrade(w, g, b, d.id, 1, "Accept")).toBe(true);
  for (let z = 0; z < 8 && d.state !== "Completed"; z++) {
    const r = step();
    if (r.status !== "Completed") expect(n.stock.Silk).toBe(0);
  }
  expect(n.stock.Silk).toBe(2);
  expect(
    income(w, g, b, n, a).sources.filter((x) => x.name === "Import / Silk"),
  ).toHaveLength(1);
});
it("does not develop broken roads", () => {
  const { g, n, a, begin, step } = setup();
  a.built.push("B43");
  expect(begin()).toBe(true);
  const j = fleet(g, 0)[0].path[1];
  g.roads[j] = "A2";
  g.damage[keyOf(j, "A2")] = { hp: 0, mode: "pillaged" };
  for (let i = 0; i < 15; i++) step();
  expect(g.roads[j]).toBe("A2");
  expect(g.damage[keyOf(j, "A2")]).toBeDefined();
  expect(slotsFor(n, g, b)).toBeGreaterThan(1);
});
it("plans routes on a large map without mutating the game", () => {
  const w = generateWorld({
    ...defaults,
    width: 120,
    height: 80,
    seed: "Commerce",
  });
  const g = start(w, b),
    n = g.nations[0],
    u = unit("U6", n.cities[0].at, b);
  n.units.push(u);
  const c = city(
    w.tiles.find((t) => getHexDistance(w, t, w.tiles[u.at]) === 11)!.id,
    "Target",
  );
  n.cities.push(c);
  const before = JSON.stringify(g);
  offer(w, g, b, 0, u, 0, c);
  expect(JSON.stringify(g)).toBe(before);
}, 20000);

it("resumes when the Market providing the final slot is repaired", () => {
  const { g, w, n, a, c } = setup();
  a.built.push("B43");
  const capacity = slotsFor(n, g, b);
  for (let i = 0; i < capacity; i++) {
    const u = unit("U5", a.at, b);
    n.units.push(u);
    expect(establish(w, g, b, 0, u, 0, c.at)).toBe(true);
  }
  const r = fleet(g, 0).at(-1)!;
  g.damage[keyOf(a.at, "B43")] = { hp: 0, mode: "pillaged" };
  advance(w, g, b, r);
  expect(r.status).toBe("Blocked");
  delete g.damage[keyOf(a.at, "B43")];
  g.turn++;
  advance(w, g, b, r);
  expect(r.status).toBe("Outbound");
});
it("rejects duplicate carrier identities in imported saves", () => {
  const { w, g, n, u, begin } = setup();
  begin();
  n.units.push({ ...u });
  expect(() => readGame(g, w, b)).toThrow();
});

it("counts a pilgrimage only on an earning caravan and suspends it on recall", () => {
  const { w, g, a, begin, step } = setup();
  g.spirit.faiths[0] = {
    ...suggested(g, b, 0),
    holy: a.at,
    turn: g.turn,
    prophet: "Prophet0",
    reformed: 0,
  };
  a.followers = { 0: a.pop };
  begin();
  const r = step();
  resolveReligion(w, g, b);
  expect(g.spirit.cities[a.at].pilgrims).toBe(1);
  r.recall = true;
  g.turn++;
  resolveReligion(w, g, b);
  expect(g.spirit.cities[a.at].pilgrims).toBe(0);
});

it("requires war for light cavalry interception and settles caravan loss once", () => {
  const { w, g, o, n, u, step } = deal();
  const r = step();
  u.hp = 1;
  const horse = unit("U29", r.path[r.path.indexOf(u.at) - 1], b);
  o.units.push(horse);
  o.seen.push(u.at);
  expect(preview(w, g, b, o, horse, u.at)).toBeUndefined();
  o.war = [0];
  n.war = [1];
  expect(
    preview(w, g, b, o, horse, u.at)?.attackMods.map((m) => m.name),
  ).toContain("Caravan interception");
  expect(fight(w, g, b, o, horse, u.at)).toBe(true);
  expect(n.units.includes(u)).toBe(false);
  expect(g.commerce.cargo[0].state).toBe("Lost");
  const paid = o.gold;
  expect(fight(w, g, b, o, horse, u.at)).toBe(false);
  expect(o.gold).toBe(paid);
});
