import { it, expect } from "vitest";
import { defaults } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import { generateWorld } from "../engine/generate";
import { standard as b } from "./rules";
import { city, unit, income, start, territory } from "./engine";
import {
  inventory,
  aiAction,
  aiRecovery,
  execute,
  unitOptions,
  cityOrder,
  recover,
} from "./damage";
import { cityEffect, keyOf, online, broken, siegeDamage } from "./condition";
import { readGame } from "./save";
import { resolveView, artStack, entries } from "./architecture";
import { defaults as layers } from "./Layers";
import { fight, defenseStrength } from "./battle";
import { extract } from "./economy";
import { capacityFor } from "./ledger";
import { refreshLanes } from "./freight";
import { travelCost } from "./routes";
import { turn } from "./turn";
const map = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "Recovery",
});
function setup() {
  const w = structuredClone(map),
    g = start(w, b),
    [n, o] = g.nations,
    c = o.cities[0];
  c.border = 250;
  const j = territory(w, g, c).find((j) => j !== c.at)!;
  Object.assign(w.tiles[j], {
    terrain: "Grassland",
    relief: "Flatland",
    features: [],
    resource: "",
    wonder: "",
  });
  n.war = [1];
  o.war = [0];
  n.seen.push(j, c.at);
  const u = unit("U23", j, b);
  n.units = [u];
  o.units = [];
  o.gold = 500;
  o.known.push("T07", "T61");
  c.manual = [j];
  const raid = (id: string) => execute(w, g, b, n, u, keyOf(j, id));
  return { w, g, n, o, c, j, u, raid };
}
it("reserves one target, rejects peace, civilians, guards and repeat raids, and caps healing", () => {
  const { w, g, n, o, c, j, u, raid } = setup();
  g.tiles[j] = "I1";
  g.roads[j] = "A2";
  const before = income(w, g, b, o, c).y.Food;
  n.war = [];
  expect(raid("I1")).toBe(false);
  n.war = [1];
  for (const id of ["U15", "U1", "U2"]) {
    u.id = id;
    expect(raid("I1")).toBe(false);
  }
  u.id = "U23";
  u.hp = 92;
  u.mp = 0;
  expect(raid("I1")).toBe(false);
  u.mp = 1;
  o.units = [unit("U23", j, b)];
  expect(raid("I1")).toBe(false);
  o.units = [];
  expect(raid("I1")).toBe(true);
  expect(u.hp).toBe(100);
  expect(u.mp).toBe(0);
  expect(g.tiles[j]).toBe("I1");
  expect(broken(g, j, "A2")).toBe(false);
  expect(income(w, g, b, o, c).y.Food).toBeLessThan(before);
  u.mp = 2;
  expect(raid("I1")).toBe(false);
  expect(cityOrder(w, g, b, o, c, keyOf(j, "I1"), true)).toBe(false);
  n.units = [];
  const worker = unit("U2", j, b);
  o.units = [worker];
  expect(aiAction(w, g, b, o, worker)).toBe(true);
  expect(g.damage[keyOf(j, "I1")].mode).toBe("repairing");
  const saved = readGame(g, w, b);
  expect(saved.damage).toEqual(g.damage);
  worker.mp = 2;
  expect(execute(w, g, b, o, worker, keyOf(j, "I1"))).toBe(true);
  expect(income(w, g, b, o, c).y.Food).toBe(before);
});
it.each([
  ["D3", "Gold"],
  ["D4", "Science"],
  ["D5", "Faith"],
  ["D6", "Culture"],
])(
  "pays for %s once, suspends benefits and restores with production",
  (id, k) => {
    const { w, g, n, o, c, j, u, raid } = setup();
    c.sites[id] = j;
    c.built.push(id);
    const points = () => (k === "Gold" ? n.gold : n.points[k] || 0),
      before = points();
    const item = unitOptions(w, g, b, n, u).find((x) => x.t.id === id)!;
    expect(raid(id)).toBe(true);
    expect(points() - before).toBe(item.loot!.amount);
    expect(online(g, b, c, id)).toBe(false);
    expect(
      income(w, g, b, o, c).sources.some((x) => x.name === b.by[id].name),
    ).toBe(false);
    n.units = [];
    aiRecovery(w, g, b, o, c);
    expect(c.repair).toBe(item.t.key);
    expect(recover(w, g, b, o, c, 2)).toBe(0);
    expect(recover(w, g, b, o, c, 999)).toBeGreaterThan(0);
    expect(online(g, b, c, id)).toBe(true);
    expect(c.built).toContain(id);
  },
);
it("keeps buildings separate and disables their district benefits", () => {
  const { w, g, n, o, c, j, raid } = setup();
  c.sites.D4 = j;
  c.built.push("D4", "B33");
  g.damage[keyOf(j, "D4")] = { hp: 0, mode: "pillaged" };
  expect(raid("B33")).toBe(false);
  delete g.damage[keyOf(j, "D4")];
  expect(raid("B33")).toBe(true);
  expect(online(g, b, c, "D4")).toBe(true);
  expect(online(g, b, c, "B33")).toBe(false);
  n.units = [];
  expect(cityOrder(w, g, b, o, c, keyOf(j, "B33"), true)).toBe(true);
  expect(online(g, b, c, "B33")).toBe(true);
  g.damage[keyOf(j, "D4")] = { hp: 0, mode: "pillaged" };
  expect(online(g, b, c, "B33")).toBe(false);
});
it("limits discovered mine loot and stops extraction without destroying stock", () => {
  const { w, g, n, o, j, raid } = setup();
  w.tiles[j].resource = "Iron";
  g.tiles[j] = "I3";
  n.known = o.known = b.items.filter((x) => x.kind === "Tech").map((x) => x.id);
  n.stock.Iron = capacityFor(g, "Iron") - 1;
  o.stock.Iron = 5;
  expect(raid("I3")).toBe(true);
  expect(n.stock.Iron).toBe(capacityFor(g, "Iron"));
  expect(extract(w, g, b, o, j)).toBe(0);
  expect(o.stock.Iron).toBe(5);
});
it("reroutes freight over another connection and requires engineers for rail", () => {
  const { w, g, n, o, c, u } = setup();
  const a = c.at;
  const [p, q] = getNeighbors(w, w.tiles[a]);
  const dest = getNeighbors(w, w.tiles[p]).find(
    (k) => k !== a && getNeighbors(w, w.tiles[q]).includes(k),
  )!;
  for (const j of [p, q, dest]) {
    Object.assign(w.tiles[j], {
      terrain: "Grassland",
      relief: "Flatland",
      features: [],
    });
    g.roads[j] = "A5";
  }
  o.cities.push(city(dest, "West"));
  refreshLanes(w, g, b);
  const lane = () => g.commerce.routes.find((l) => l.a === 1 && l.b === 1)!;
  const j = lane().path[1];
  u.at = j;
  expect(travelCost(g, b, a, j)).toBeLessThan(1);
  expect(execute(w, g, b, n, u, keyOf(j, "A5"))).toBe(true);
  expect(lane().path).not.toContain(j);
  expect(lane().path.length).toBeGreaterThan(1);
  expect(travelCost(g, b, a, j)).toBe(Infinity);
  n.units = [];
  const x = unit("U2", j, b);
  o.units = [x];
  expect(execute(w, g, b, o, x, keyOf(j, "A5"))).toBe(false);
  x.id = "U7";
  for (let i = 0; i < 4 && broken(g, j, "A5"); i++) {
    x.mp = 2;
    expect(execute(w, g, b, o, x, keyOf(j, "A5"))).toBe(true);
  }
  expect(travelCost(g, b, a, j)).toBeLessThan(1);
  expect(g.roads[j]).toBe("A5");
});
it("captures a city and resolves fire, smoke and unrest independently across saves", () => {
  const { w, g, n, c, u } = setup();
  u.at = getNeighbors(w, w.tiles[c.at])[0];
  c.hp = 1;
  Object.assign(w.tiles[u.at], {
    terrain: "Grassland",
    relief: "Flatland",
    features: [],
  });
  expect(fight(w, g, b, n, u, c.at)).toBe(true);
  expect(n.cities).toContain(c);
  expect(c.hp).toBe(50);
  expect(c.unrest).toBeGreaterThan(0);
  const arts = () =>
    artStack(resolveView(w, g, b, n, c, "city", c.at), layers, 60).flatMap(
      (x) => x.urls,
    );
  expect(arts()).toContain(entries.damage);
  g.turn++;
  expect(arts()).toContain("/game/smoke.svg");
  expect(cityOrder(w, g, b, n, c, keyOf(c.at, "Center"), true)).toBe(true);
  expect(c.unrest).toBeGreaterThan(0);
  expect(arts()).not.toContain(entries.damage);
  const copy = readGame(g, w, b);
  expect(copy.nations[0].cities[1].hp).toBe(100);
  c.hp = 32;
  c.unrest = 0;
  turn(w, g, b);
  expect(c.hp).toBeGreaterThan(32);
  expect(c.unrest).toBe(0);
  expect(cityEffect(100)).toBe("clear");
});
it("preserves walls and legacy saves", () => {
  const { w, g, c, j } = setup();
  c.built.push("B18", "B33");
  c.hp = 30;
  siegeDamage(g, b, c, 100);
  expect(inventory(w, g, b, c).some((x) => x.id === "B18")).toBe(false);
  expect(defenseStrength(w, b, c.at, undefined, c).fort).toBe(5);
  expect(defenseStrength(w, b, j).fort).toBe(0);
  const raw = JSON.parse(JSON.stringify(g));
  delete raw.damage;
  delete raw.nations[1].cities[0].hitTurn;
  expect(readGame(raw, w, b).damage).toEqual({});
});
it("AI chooses food when hurt and preserves imminent conquests", () => {
  const { w, g, n, c, u, j } = setup();
  g.tiles[j] = "I1";
  g.roads[j] = "A5";
  u.hp = 45;
  c.hp = 15;
  expect(aiAction(w, g, b, n, u)).toBe(false);
  c.hp = 90;
  expect(aiAction(w, g, b, n, u)).toBe(true);
  expect(u.hp).toBe(70);
});

it("allows light cavalry to leave a repairable raid but never raid twice", () => {
  const { g, j, u, raid } = setup();
  u.id = "U29";
  u.mp = 5;
  g.tiles[j] = "I1";
  g.roads[j] = "A2";
  expect(raid("I1")).toBe(true);
  expect(u.mp).toBe(3);
  expect(raid("A2")).toBe(false);
  expect(broken(g, j, "I1")).toBe(true);
});
