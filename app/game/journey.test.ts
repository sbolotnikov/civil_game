import { alpineAI, alpineBuild } from "./tunnels";
import { income, workedTiles, issue } from "./engine";
import { makeLane } from "./freight";
import { transport, network } from "./transport";
import { it, expect } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import { standard as b } from "./rules";
import { unit, start, finish, move, deployment } from "./engine";
import { issueMarch, planRoute, continueOrders, reachable } from "./reach";
import { openStep, passable } from "./battle";
import { movement } from "./tactics";
import { turn } from "./turn";
import { readGame } from "./save";
import { refreshUnits } from "./formations";
import { tunnel } from "./tunnels";
const map = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "Long march",
});
function setup() {
  const w = structuredClone(map),
    g = start(w, b, "Standard", -1, undefined, "Normal", 2),
    [n, o] = g.nations,
    c = n.cities[0];
  c.at = 520;
  o.cities[0].at = 545;
  for (const t of w.tiles)
    Object.assign(t, {
      terrain: "Grassland",
      relief: t.id >= 520 && t.id <= 530 ? "Flatland" : "Mountains",
      features: [],
      edges: {},
      resource: "",
      wonder: "",
    });
  const u = unit("U68", 520, b);
  n.units = [u];
  o.units = [];
  n.seen = w.tiles.map((t) => t.id);
  n.known = ["T26", "T02"];
  n.gold = 500;
  return { w, g, n, o, u, c };
}
it("deploys artillery in stacked hill cities and charges rough ground without banning it", () => {
  const { w, g, n, u, c } = setup();
  w.tiles[520].relief = "Hills";
  expect(finish(w, g, b, n, c, b.by.U68)).toBe(true);
  expect(n.units[1].at).toBe(c.at);
  for (const feature of ["Woods", "Rainforest", "Jungle", "Marsh"]) {
    w.tiles[521].features = [feature];
    for (const id of ["U68", "U29", "U41", "U25", "U7"])
      expect(openStep(w, g, b, n, unit(id, 520, b), 521)).toBe(true);
    expect(movement(w, g, b, u, 521).cost).toBe(3);
  }
  expect(move(w, g, b, n, u, 521)).toBe(true);
  expect(u.mp).toBe(0);
});
it("refuses trapped land deployment and selects a free naval launch", () => {
  const { w, g, n, o, c } = setup();
  w.tiles[521].relief = "Mountains";
  expect(finish(w, g, b, n, c, b.by.U68)).toBe(false);
  expect(n.units.length).toBe(1);
  n.known.push("T13");
  const [a, z] = getNeighbors(w, w.tiles[c.at]);
  for (const j of [a, z])
    Object.assign(w.tiles[j], { terrain: "Coast", relief: "Flatland" });
  o.units = [unit("U50", a, b)];
  expect(deployment(w, g, b, n, c, b.by.U50)).toBe(z);
  expect(finish(w, g, b, n, c, b.by.U50)).toBe(true);
  expect(n.units.at(-1)?.at).toBe(z);
});
it("holds invested production when the exit closes", () => {
  const { w, g, c } = setup();
  c.queue = ["U68"];
  c.work = 30;
  w.tiles[521].relief = "Mountains";
  turn(w, g, b);
  expect(c.queue[0]).toBe("U68");
  expect(c.work).toBe(30);
});
it("restores a destination and advances through real turns without losing leftover movement", () => {
  const { w, g, n, u } = setup();
  const route = planRoute(w, g, b, n, u, 528);
  expect(route.stops).toEqual([523, 526]);
  expect(issueMarch(w, g, b, n, u, 528)).toBe(true);
  expect([u.at, u.mp]).toEqual([523, 0]);
  const restored = readGame(g, w, b),
    v = restored.nations[0].units[0];
  expect(v.journey?.to).toBe(528);
  turn(w, restored, b);
  expect(v.at).toBe(526);
  turn(w, restored, b);
  expect(v.at).toBe(528);
  expect(v.mp).toBe(1);
  expect(v.journey).toBeUndefined();
});
it("waits with no moves, changes destination and cancels on manual movement", () => {
  const { w, g, n, u } = setup();
  u.mp = 0;
  expect(issueMarch(w, g, b, n, u, 529)).toBe(true);
  expect(issueMarch(w, g, b, n, u, 524)).toBe(true);
  refreshUnits(n, b);
  continueOrders(w, g, b, n);
  expect(u.at).toBe(523);
  refreshUnits(n, b);
  expect(move(w, g, b, n, u, 522)).toBe(true);
  expect(u.journey).toBeUndefined();
});
it("pauses for an occupied destination without attacking and resumes only on request", () => {
  const { w, g, n, o, u } = setup();
  issueMarch(w, g, b, n, u, 526);
  n.war = [1];
  o.war = [0];
  const guard = unit("U25", 526, b);
  o.units.push(guard);
  refreshUnits(n, b);
  continueOrders(w, g, b, n);
  expect(u.journey?.paused).toContain("occupies");
  expect(guard.hp).toBe(100);
  o.units = [];
  continueOrders(w, g, b, n);
  expect(u.at).toBe(523);
  expect(issueMarch(w, g, b, n, u, 526)).toBe(true);
  expect(u.at).toBe(526);
});
it("avoids new hostile borders while still allowing deliberate moves in war", () => {
  const { w, g, n, o, u } = setup();
  issueMarch(w, g, b, n, u, 526);
  o.cities[0].at = 527;
  n.war = [1];
  o.war = [0];
  refreshUnits(n, b);
  continueOrders(w, g, b, n);
  expect(u.journey?.paused).toMatch(/hostile/);
  expect(openStep(w, g, b, n, { ...u, at: 525 }, 526)).toBe(true);
});
it("replans a detour around a fresh blocker and never attacks it", () => {
  const { w, g, n, o, u } = setup();
  issueMarch(w, g, b, n, u, 526);
  for (const i of [573, 574, 575]) w.tiles[i].relief = "Flatland";
  o.units = [unit("U25", 524, b)];
  n.war = [1];
  refreshUnits(n, b);
  continueOrders(w, g, b, n);
  expect(u.at).not.toBe(523);
  expect(u.at).not.toBe(524);
  expect(o.units[0].hp).toBe(100);
});
it("checks tunnels, damage and repairs on each route", () => {
  const { w, g, n, u } = setup();
  w.tiles[521].relief = "Mountains";
  const engineer = unit("U7", 521, b);
  n.units.push(engineer);
  n.known.push("T61");
  n.stock.Iron = 5;
  expect(passable(w, n, b.by.U68, 521, g)).toBe(false);
  expect(tunnel(w, g, b, n, engineer, 521)).toBe(true);
  expect(reachable(w, g, b, u).has(521)).toBe(true);
  u.mp = 0;
  issueMarch(w, g, b, n, u, 525);
  g.damage["521:A5"] = { mode: "pillaged", hp: 0 };
  refreshUnits(n, b);
  continueOrders(w, g, b, n);
  expect(u.journey?.paused).toBeTruthy();
  expect(tunnel(w, g, b, n, engineer, 521)).toBe(true);
  expect(issueMarch(w, g, b, n, u, 525)).toBe(true);
  expect(u.at).toBeGreaterThan(521);
});
it("recomputes rail arrival times and honors embarkation", () => {
  const { w, g, n, u } = setup();
  for (let i = 521; i <= 529; i++) g.roads[i] = "A5";
  expect(planRoute(w, g, b, n, u, 529).turns).toBe(1);
  g.damage["524:A5"] = { mode: "pillaged", hp: 0 };
  expect(planRoute(w, g, b, n, u, 529).turns).toBeGreaterThan(1);
  w.tiles[525].terrain = "Coast";
  expect(planRoute(w, g, b, n, u, 525).reason).toContain("Sailing");
  n.known.push("T13");
  expect(planRoute(w, g, b, n, u, 525).reason).toBe("");
});

function slope() {
  const a = setup(),
    e = unit("U7", 520, b);
  a.n.units.push(e);
  a.n.known.push("T61");
  a.n.stock.Iron = 5;
  a.w.tiles[521].relief = "Mountains";
  return { ...a, e };
}
it("resorts use Flight, exclude tunnels and add passive tourism and happiness", () => {
  const { w, g, n, c, e } = slope();
  const build = () => alpineBuild(w, g, b, n, e, 521, "I19");
  expect(build()).toBe(false);
  n.known.push("T71");
  c.management = "Manual";
  c.manual = [];
  const before = income(w, g, b, n, c).y;
  expect(build()).toBe(true);
  const after = income(w, g, b, n, c).y;
  expect(after.Tourism - before.Tourism).toBeCloseTo(5);
  expect(after.Happiness - before.Happiness).toBeCloseTo(1);
  expect(passable(w, n, b.by.U68, 521, g)).toBe(false);
  e.at = 521;
  e.mp = 3;
  expect(tunnel(w, g, b, n, e, 521)).toBe(false);
  expect(readGame(g, w, b).tiles[521]).toBe("I19");
});
it("Inca work terraces on slopes with bounded adjacency and no military access", () => {
  const { w, g, n, c, e } = slope();
  n.known.push("T30");
  expect(alpineBuild(w, g, b, n, e, 521, "I11")).toBe(false);
  n.profile.ability = "Andean";
  w.tiles[521].relief = "Hills";
  expect(issue(w, g, c, b.by.I11, 521)).toBe("");
  w.tiles[521].relief = "Mountains";
  expect(alpineAI(w, g, b, n, e)).toBe(true);
  expect(g.tiles[521]).toBe("I11");
  c.manual = [521];
  c.management = "Manual";
  expect(workedTiles(w, g, b, n, c).worked).toContain(521);
  expect(
    income(w, g, b, n, c).sources.find((s) => s.name === "Terrace adjacency")?.m
      .value,
  ).toBe(3);
  expect(passable(w, n, b.by.U68, 521, g)).toBe(false);
  expect(readGame(g, w, b).nations[0].profile.ability).toBe("Andean");
});
it("caravans and freight drop a damaged tunnel from cached routes", () => {
  const { w, g, n, c, e } = slope();
  const end = { ...c, at: 525 };
  n.cities.push(end);
  expect(alpineAI(w, g, b, n, e)).toBe(true);
  if (!g.roads[521]) {
    refreshUnits(n, b);
    expect(alpineAI(w, g, b, n, e)).toBe(true);
  }
  const net = network(w, g, b, 0),
    route = () =>
      transport(w, g, b, 0, unit("U5", 520, b), c, end, 520, 525, false, net);
  const lane = makeLane(w, g, b, 0, 0, 520, 525);
  expect(lane.path).toContain(521);
  expect(route().path).toContain(521);
  g.damage["521:A5"] = { mode: "pillaged", hp: 0 };
  expect(route().path).toEqual([]);
  expect(makeLane(w, g, b, 0, 0, 520, 525, lane).path).toEqual([]);
  e.mp = 2;
  expect(alpineAI(w, g, b, n, e)).toBe(true);
  expect(route().path).toContain(521);
});

it("rejects dead ends and opens a surveyed ridge segment by segment", () => {
  const { w, g, n, e } = slope();
  expect(tunnel(w, g, b, n, e, 521)).toBe(false);
  e.at = 521;
  n.seen = [520, 521, 522];
  w.tiles[522].relief = "Mountains";
  expect(tunnel(w, g, b, n, e, 521)).toBe(false);
  n.seen.push(523);
  expect(tunnel(w, g, b, n, e, 521)).toBe(true);
  expect(passable(w, n, b.by.U68, 522, g)).toBe(false);
  e.mp = 3;
  expect(move(w, g, b, n, e, 522)).toBe(true);
  e.mp = 3;
  expect(tunnel(w, g, b, n, e, 522)).toBe(true);
  expect(planRoute(w, g, b, n, n.units[0], 523).path).toEqual([521, 522, 523]);
  expect(readGame(g, w, b).roads[522]).toBe("A5");
});

it("uses the same climb price for orders and steps, including saved unfinished crossings", () => {
  const { w, g, n, e } = slope();
  w.tiles[522].relief = "Mountains";
  for (const id of ["U2", "U3", "U23", "U94"])
    expect(passable(w, n, b.by[id], 521, g)).toBe(false);
  for (const id of ["U7", "U13"])
    expect(passable(w, n, b.by[id], 521, g)).toBe(true);
  expect(movement(w, g, b, e, 521).cost).toBe(3);
  expect(issueMarch(w, g, b, n, e, 522)).toBe(true);
  expect(e.at).toBe(521);
  const restored = readGame(JSON.parse(JSON.stringify(g)), w, b),
    a = restored.nations[0],
    worker = a.units.find((v) => v.id === "U7")!;
  refreshUnits(a, b);
  continueOrders(w, restored, b, a);
  expect(worker.at).toBe(522);
  refreshUnits(a, b);
  expect(move(w, restored, b, a, worker, 523)).toBe(true);
});
it("allows evacuation and sends a new engineer to repair a damaged crossing", () => {
  const { w, g, n, e, u } = slope();
  g.roads[521] = "A5";
  g.damage["521:A5"] = { mode: "pillaged", hp: 0 };
  u.at = 521;
  expect(move(w, g, b, n, u, 522)).toBe(true);
  expect(passable(w, n, b.by[u.id], 521, g)).toBe(false);
  expect(alpineAI(w, g, b, n, e)).toBe(true);
  expect(e.at).toBe(521);
  refreshUnits(n, b);
  expect(alpineAI(w, g, b, n, e)).toBe(true);
  expect(passable(w, n, b.by[u.id], 521, g)).toBe(true);
});
it("requires Railroads and a free domestic or unclaimed site before charging the successor", () => {
  const { w, g, n, e, o } = slope();
  e.at = 521;
  e.id = "U13";
  e.charges = 2;
  const build = () => tunnel(w, g, b, n, e, 521),
    gold = n.gold;
  n.known = n.known.filter((k) => k !== "T61");
  expect(build()).toBe(false);
  n.known.push("T61");
  o.cities[0].at = 522;
  n.cities[0].at = 529;
  expect(build()).toBe(false);
  o.cities[0].at = 545;
  expect(n.gold).toBe(gold);
  expect(build()).toBe(true);
  expect(e.charges).toBe(1);
});

it("AI opens a two-peak corridor one occupied segment at a time", () => {
  const { w, g, n, e } = slope();
  w.tiles[522].relief = "Mountains";
  n.seen = [520, 521, 522, 523];
  for (let i = 0; i < 4; i++) {
    refreshUnits(n, b);
    expect(alpineAI(w, g, b, n, e)).toBe(true);
  }
  expect(g.roads[521]).toBe("A5");
  expect(g.roads[522]).toBe("A5");
});
