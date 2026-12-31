import { forecast } from "./CombatReport";
import { modernizeVeteran, stageSupport } from "./fieldOrders";
import { military } from "./battle";
import { weapons, superiority } from "./tactical";
import { replacement } from "./engine";
import { offers, settleCaptive } from "./captives";
import { reconcile, activate } from "./heritage";
import { refit } from "./engine";
import { branch } from "./cavalry";
import { mountedPriority, planTurn } from "./planner";
import { reachable, itinerary, march } from "./reach";
import { travelCost, price as buildPrice } from "./routes";
import { spoils, award } from "./rewards";
import { output } from "./Layers";
import { debate, contest, advance, preach, tend, renew } from "./faith";
import { it, expect } from "vitest";
import { defaults } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import { generateWorld } from "../engine/generate";
import { turn } from "./turn";
import {
  start,
  choices,
  contract,
  finish,
  issue,
  capacity,
  territory,
  move,
  unit,
} from "./engine";
import { movement, riverRoute, promote, level } from "./tactics";
import { restoreRoster } from "./rules";
import {
  condemn,
  condemnTarget,
  openStep,
  passable,
  fight,
  preview,
  posture,
} from "./battle";
import { standard as b } from "./rules";
import { order } from "./orders";
import { readGame } from "./save";
const w = generateWorld({ ...defaults, width: 50, height: 36 });
function setup() {
  const g = start(w, b),
    [n, o] = g.nations,
    u = n.units[1],
    j = getNeighbors(w, w.tiles[u.at])[0];
  n.war = [1];
  o.war = [0];
  o.units = [unit("U23", j, b)];
  return { g, n, o, u, j };
}
it("shows a deterministic exchange and spends the attacker's movement", () => {
  const { g, n, o, u, j } = setup(),
    p = preview(w, g, b, n, u, j)!;
  expect(p.counter).toBeGreaterThan(0);
  expect(move(w, g, b, n, u, j)).toBe(true);
  expect(o.units[0].hp).toBe(100 - p.damage);
  expect(u.hp).toBe(100 - p.counter);
  expect(preview(w, g, b, n, u, j)).toBeUndefined();
  expect(g.log.at(-1)).toContain("Tribal Guard");
});
it("excludes civilians, faith units and peaceful targets", () => {
  const { g, n, u, j } = setup();
  for (const id of ["U1", "U15", "U51"])
    expect(preview(w, g, b, n, unit(id, u.at, b), j)).toBeUndefined();
  n.war = [];
  expect(move(w, g, b, n, u, j)).toBe(false);
});
it("protects garrisons and captures damaged cities", () => {
  const { g, n, o, u, j } = setup();
  o.cities[0].at = j;
  o.cities[0].hp = 1;
  expect(preview(w, g, b, n, u, j)?.defender).toBe(o.units[0]);
  o.units = [];
  expect(move(w, g, b, n, u, j)).toBe(true);
  expect(n.cities).toHaveLength(2);
  expect(readGame(g, w, b).nations[0].cities[1].hp).toBe(50);
});
it("lets ranged units strike at range without retaliation", () => {
  const { g, n, o, u } = setup(),
    a = unit("U27", u.at, b);
  const j = n.seen.find(
    (i) =>
      i !== u.at &&
      !getNeighbors(w, w.tiles[u.at]).includes(i) &&
      getNeighbors(w, w.tiles[u.at]).some((k) =>
        getNeighbors(w, w.tiles[k]).includes(i),
      ),
  )!;
  o.units[0].at = j;
  expect(preview(w, g, b, n, a, j)?.counter).toBe(0);
});
it("uses remaining moves for a gather order", () => {
  const { g, n } = setup(),
    u = n.units[0];
  u.at = w.tiles.find((t) => t.resource)!.id;
  n.known = b.items
    .find((d) => d.kind === "Supply" && d.name === w.tiles[u.at].resource)!
    .requires.slice();
  order(w, g, n, u)?.run();
  expect(n.stock[w.tiles[u.at].resource]).toBe(1);
  expect(order(w, g, n, u)?.ready).toBe(false);
});

it("requires war and an unguarded city, then recovers faster under a garrison", () => {
  const { g, n, o, u, j } = setup(),
    c = o.cities[0],
    hp = u.hp;
  c.at = j;
  expect(fight(w, g, b, n, u, j, true)).toBe(false);
  o.units = [];
  n.war = [];
  expect(fight(w, g, b, n, u, j, true)).toBe(false);
  n.war = [1];
  expect(fight(w, g, b, n, u, j, true)).toBe(true);
  expect(u.hp).toBe(hp);
  expect(u.at).toBe(j);
  expect(c.unrest).toBe(75);
  expect(readGame(g, w, b).nations[0].cities[1].unrest).toBe(75);
  turn(w, g, b);
  expect(c.unrest).toBe(65);
});
it("reserves a non-default district through a save and rechecks terrain", () => {
  const { g, n } = setup(),
    c = n.cities[0],
    map = structuredClone(w);
  c.border = 250;
  expect(capacity(c)).toBe(3);
  for (const j of territory(map, g, c))
    Object.assign(map.tiles[j], {
      terrain: "Grassland",
      resource: "",
      wonder: "",
    });
  const d = b.by.D1,
    j = choices(map, g, c, d)[1].j;
  c.plans.D1 = j;
  c.queue.push("D1");
  expect(issue(map, g, c, b.by.D2, j)).toBeTruthy();
  const v = readGame(g, map, b),
    a = v.nations[0],
    s = a.cities[0];
  map.tiles[j].resource = "Cotton";
  expect(finish(map, v, b, a, s, d)).toBe(false);
  map.tiles[j].resource = "";
  map.tiles[j].terrain = "Ocean";
  expect(finish(map, v, b, a, s, d)).toBe(false);
  map.tiles[j].terrain = "Grassland";
  expect(finish(map, v, b, a, s, d)).toBe(true);
  expect(s.sites.D1).toBe(j);
  expect(s.plans).toEqual({});
});
it("funds compatible work on a remote resource only after Engineering", () => {
  const { g, n } = setup(),
    c = n.cities[0],
    map = structuredClone(w);
  c.border = 250;
  const j = territory(map, g, c).find(
    (i) => i !== c.at && !getNeighbors(map, map.tiles[c.at]).includes(i),
  )!;
  Object.assign(map.tiles[j], {
    terrain: "Grassland",
    relief: "Flatland",
    resource: "Wheat",
    wonder: "",
  });
  n.gold = 100;
  n.known = ["T07"];
  expect(contract(map, g, b, j, "I1")).toBe(false);
  n.known.push("T26");
  expect(issue(map, g, c, b.by.I2, j)).toBeTruthy();
  expect(contract(map, g, b, j, "I1")).toBe(true);
  expect(contract(map, g, b, j, "I1")).toBe(false);
  expect(n.gold).toBe(70);
});

function arena() {
  const s = setup(),
    map = structuredClone(w),
    a = map.tiles[520],
    t = map.tiles[521];
  for (const tile of map.tiles) tile.edges = {};
  for (const tile of [a, t])
    Object.assign(tile, {
      terrain: "Grassland",
      relief: "Flatland",
      features: [],
    });
  // Isolate siege rewards from any discovery bonus earned at the generated capital.
  s.n.points.Science = 0;
  s.u.at = a.id;
  s.o.units[0].at = t.id;
  s.n.seen.push(a.id, t.id);
  return { ...s, map, a, t, j: t.id, def: s.o.units[0] };
}
const river = { kind: "River", flow: 1, name: "", reverse: false };
it("discounts continuous banks in both directions and penalizes attacks across rivers", () => {
  const { map, g, n, u, a, t, j, o } = arena();
  const open = preview(map, g, b, n, u, j)!;
  a.edges[1] = river;
  expect(riverRoute(map, a.id, j)).toBeUndefined();
  t.edges[2] = river;
  expect(riverRoute(map, j, a.id)).toBe("bank");
  expect(movement(map, g, b, u, j).cost).toBe(0.5);
  a.edges[0] = river;
  expect(movement(map, g, b, u, j).cost).toBe(1);
  expect(preview(map, g, b, n, u, j)!.damage).toBeLessThan(open.damage);
  delete a.edges[0];
  o.units = [];
  const before = u.mp;
  expect(move(map, g, b, n, u, j)).toBe(true);
  expect(u.mp).toBe(before - 0.5);
});
it("shows cover, marsh, walls and fortified garrison effects in the actual exchange", () => {
  const { map, g, n, u, t, j, o, def } = arena();
  const p = () => preview(map, g, b, n, u, j)!;
  const open = p().damage;
  t.features = ["Marsh"];
  expect(p().damage).toBeGreaterThan(open);
  t.features = ["Woods"];
  t.relief = "Hills";
  const covered = p().damage;
  expect(covered).toBeLessThan(open);
  o.cities[0].at = j;
  o.cities[0].built.push("B18");
  const walled = p().damage;
  expect(walled).toBeLessThan(covered);
  expect(posture(map, g, b, def, "fortified")).toBe(true);
  expect(def.mp).toBe(0);
  const expected = p();
  expect(expected.damage).toBeLessThan(walled);
  fight(map, g, b, n, u, j);
  expect(def.hp).toBe(100 - expected.damage);
  expect(def.xp).toBe(3);
  expect(u.xp).toBe(5);
});
it("retains fortification until an action and rests for one turn", () => {
  const { map, g, n, u, j } = arena();
  expect(posture(map, g, b, n.units[0], "fortified")).toBe(false);
  expect(posture(map, g, b, u, "resting")).toBe(false);
  expect(posture(map, g, b, u, "fortified")).toBe(true);
  expect(readGame(g, map, b).nations[0].units[1].stance).toBe("fortified");
  u.mp = 2;
  fight(map, g, b, n, u, j);
  expect(u.stance).toBe("ready");
  n.war = [];
  g.nations[1].war = [];
  u.hp = 40;
  u.mp = 2;
  expect(posture(map, g, b, u, "resting")).toBe(true);
  turn(map, g, b);
  expect(u.hp).toBe(65);
  expect(u.stance).toBe("ready");
});
it("spends one choice per rank and applies only relevant specialties", () => {
  const { map, g, n, u, j, o } = arena();
  expect(promote(u, "field")).toBe(false);
  u.xp = 10;
  const p = () => preview(map, g, b, n, u, j)!;
  const before = p().damage;
  expect(promote(u, "field")).toBe(true);
  expect(promote(u, "guard")).toBe(false);
  expect(p().damage).toBeGreaterThan(before);
  o.cities[0].at = j;
  expect(p().attackMods.some((m) => m.name === "Field attacks")).toBe(false);
  u.xp = 85;
  expect(level(u)).toBe(4);
  expect(promote(u, "assault")).toBe(true);
  expect(p().attackMods.some((m) => m.name === "City attacks")).toBe(true);
  expect(readGame(g, map, b).nations[0].units[1].promotions).toEqual([
    "field",
    "assault",
  ]);
});

it("fires from a keep without crossing a river or occupying a city", () => {
  const { map, g, n, u, a, j, def, o } = arena();
  u.id = "U27";
  const p = () => preview(map, g, b, n, u, j)!;
  const exposed = p().power;
  a.edges[0] = river;
  expect(p().power).toBe(exposed);
  expect(p().counter).toBe(0);
  n.cities[0].at = a.id;
  n.cities[0].built.push("B18");
  expect(p().power).toBeGreaterThan(exposed);
  const unprepared = p().damage;
  def.stance = "fortified";
  expect(p().damage).toBeLessThan(unprepared);
  o.units = [];
  o.cities[0].at = j;
  o.cities[0].hp = 4;
  expect(p().capture).toBe(false);
  expect(fight(map, g, b, n, u, j, true)).toBe(false);
  expect(fight(map, g, b, n, u, j)).toBe(true);
  expect(o.cities[0].hp).toBe(1);
  expect(u.at).toBe(a.id);
});
it("distinguishes class movement, matchups and terrain", () => {
  const { map, g, n, u, a, t, j, def } = arena();
  u.id = "U29";
  const p = () => preview(map, g, b, n, u, j)!;
  const open = p().power;
  a.features = ["Woods"];
  expect(p().power).toBeLessThan(open);
  def.id = "U28";
  expect(p().defenseMods.some((x) => x.value === 40)).toBe(true);
  t.features = ["Marsh"];
  expect(passable(map, n, b.by.U29, j)).toBe(true);
  expect(passable(map, n, b.by.U23, j)).toBe(true);
  expect(p()).toBeDefined();
  t.terrain = "Ocean";
  t.features = [];
  expect(passable(map, n, b.by.U50, j)).toBe(false);
  expect(passable(map, n, b.by.U59, j)).toBe(true);
});
it("upgrades old rosters with late-era branches and artillery city bonuses", () => {
  const { map, g, n, u, j, o } = arena();
  const old = structuredClone(b);
  old.items = old.items.filter(
    (d) => d.kind !== "Unit" || Number(d.id.slice(1)) < 68,
  );
  old.items.forEach((d) => delete d.role);
  const book = restoreRoster(old);
  expect(book.by.U27.upgrade).toBe("U35");
  expect(book.by.U29.upgrade).toBe("U85");
  expect(book.by.U72.range).toBe(4);
  u.id = "U72";
  const field = preview(map, g, book, n, u, j)!;
  o.cities[0].at = j;
  expect(preview(map, g, book, n, u, j)!.power).toBeGreaterThan(field.power);
  for (const d of book.items.filter(
    (x) => x.kind === "Unit" && x.str && x.domain !== "Faith",
  )) {
    expect(d.role).toBeTruthy();
    if (d.upgrade) expect(book.by[d.upgrade].era).toBeGreaterThanOrEqual(d.era);
  }
});

it("transfers actual treasury funds, learns one eligible tech and prevents repeat rewards", () => {
  const { map, g, n, o, u, j } = arena(),
    city = o.cities[0];
  o.units = [];
  city.at = j;
  o.gold = 123;
  n.gold = 10;
  o.known = ["T118", "T02"];
  n.queue = ["T02", "C1"];
  expect(spoils(g, b, n, o, city).gold).toBe(24);
  expect(fight(map, g, b, n, u, j, true)).toBe(true);
  expect(o.gold).toBe(99);
  expect(n.gold).toBe(34);
  expect(n.known).toContain("T02");
  expect(n.known).not.toContain("T118");
  expect(n.queue).toEqual(["C1"]);
  const saved = readGame(g, map, b);
  const [a, r] = saved.nations;
  award(saved, b, a, r, a.cities[1]);
  expect(a.gold).toBe(34);
  expect(r.gold).toBe(99);
  expect(a.points.Science || 0).toBe(0);
});
it("earns science for a siege without available tech or funds", () => {
  const { map, g, n, o, u, j } = arena(),
    city = o.cities[0];
  city.at = j;
  city.hp = 1;
  city.pop = 3;
  o.gold = -10;
  o.units = [];
  const cash = n.gold;
  expect(fight(map, g, b, n, u, j)).toBe(true);
  expect(n.gold).toBe(cash);
  expect(o.gold).toBe(-10);
  expect(n.points.Science).toBe(30);
});
it("includes tile improvements in output", () => {
  const { g, t } = arena();
  const base = output(t, g, b);
  g.tiles[t.id] = "I3";
  expect(output(t, g, b).production).toBe(base.production + 2);
});

it("debates at peace, retreats without HP loss and wins a nearby follower", () => {
  const { map, g, n, o, u, j, a, def } = arena();
  n.war = [];
  o.war = [];
  n.known.push("R3");
  u.id = "U16";
  n.cities[0].at = a.id;
  expect(debate(map, g, b, n, u, j)).toBeUndefined();
  def.id = "U20";
  def.resolve = 1;
  expect(debate(map, g, b, n, u, j)?.win).toBe(true);
  expect(contest(map, g, b, n, u, j)).toBe(true);
  expect(def.at).toBe(o.cities[0].at);
  expect(def.hp).toBe(100);
  expect(n.cities[0].followers[0]).toBe(1);
  expect(u.mp).toBe(0);
  expect(u.xp).toBe(4);
  expect(readGame(g, map, b).nations[0].units[1].resolve).toBe(u.resolve);
  expect(n.war).toEqual([]);
});
it("advances a priest through a branch and renews charges", () => {
  const { map, g, n, u, a } = arena();
  u.id = "U16";
  u.xp = 6;
  n.points.Faith = 500;
  n.cities[0].at = a.id;
  expect(advance(g, b, n, u, b.by.U18)).toBe(false);
  n.known.push("R3", "R4", "R6");
  expect(advance(g, b, n, u, b.by.U20)).toBe(false);
  expect(advance(g, b, n, u, b.by.U18)).toBe(false);
  n.cities[0].sites.D5 = a.id;
  n.cities[0].built.push("D5", "B2", "B3");
  expect(advance(g, b, n, u, b.by.U18)).toBe(true);
  expect(u.xp).toBe(6);
  expect(n.points.Faith).toBe(400);
  const ally = unit("U17", u.at, b);
  n.units.push(ally);
  ally.resolve = 40;
  u.mp = 3;
  expect(tend(map, g, b, n, u)).toBe(true);
  expect(ally.resolve).toBe(75);
  u.mp = 3;
  expect(renew(map, g, b, n, u)).toBe(true);
  expect(u.charges).toBe(4);
  u.mp = 3;
  u.xp = 12;
  expect(advance(g, b, n, u, b.by.U20)).toBe(true);
  u.mp = 3;
  n.cities[0].pop = 3;
  expect(preach(map, g, b, n, u, n.cities[0])).toBe(true);
  expect(n.cities[0].followers[0]).toBe(2);
});

it("requires continuous routes, limits mixed links and credits upgrades", () => {
  const { g, n, u, j } = setup();
  g.nations.forEach((o) => (o.cities = []));
  g.roads[j] = "A5";
  expect(movement(w, g, b, u, j).cost).toBeGreaterThan(0.25);
  g.roads[u.at] = "A3";
  expect(travelCost(g, b, u.at, j)).toBe(0.6);
  expect(travelCost(g, b, j, u.at)).toBe(0.6);
  expect(buildPrice(g, b, u.at, b.by.A5)).toBe(30);
  delete g.roads[u.at];
  n.cities.push({ ...start(w, b).nations[0].cities[0], at: u.at });
  expect(movement(w, g, b, u, j).cost).toBe(0.25);
});

it("moves through four railway tiles in one order and stops at zero moves", () => {
  const { map, g, n, u, o } = arena();
  o.units = [];
  n.seen = [520, 521, 522, 523, 524, 525];
  for (const i of n.seen) {
    Object.assign(map.tiles[i], {
      terrain: "Grassland",
      relief: "Flatland",
      features: [],
    });
    g.roads[i] = "A5";
  }
  u.mp = 1;
  const options = reachable(map, g, b, u);
  expect(options.has(525)).toBe(false);
  expect(options.get(524)?.cost).toBe(1);
  expect(itinerary(options, 524)).toEqual([521, 522, 523, 524]);
  expect(march(map, g, b, u, itinerary(options, 524))).toBe(true);
  expect(u.at).toBe(524);
  expect(u.mp).toBe(0);
  expect(reachable(map, g, b, u).size).toBe(0);
});
it("routes around enemy units without attacking or exploring hidden paths", () => {
  const { map, g, n, u, def } = arena();
  n.seen = [520, 521, 522, 570, 571, 572];
  for (const i of n.seen) {
    Object.assign(map.tiles[i], {
      terrain: "Grassland",
      relief: "Flatland",
      features: [],
    });
    g.roads[i] = "A5";
  }
  u.mp = 2;
  const options = reachable(map, g, b, u);
  expect(options.has(521)).toBe(false);
  expect(options.has(519)).toBe(false);
  expect(itinerary(options, 522)).toEqual([570, 571, 522]);
  expect(march(map, g, b, u, [521])).toBe(false);
  expect(def.hp).toBe(100);
  expect(u.at).toBe(520);
  def.at = 572;
  delete g.roads[521];
  expect(itinerary(reachable(map, g, b, u), 522)).toEqual([570, 571, 522]);
});

it("lets every unit use its full budget on clear terrain or coast", () => {
  const { map, g, n } = arena();
  g.nations = [n];
  n.cities[0].at = 500;
  const defs = b.items.filter((d) => d.kind === "Unit");
  expect(defs).toHaveLength(99);
  for (const d of defs) {
    const u = unit(d.id, 500, b);
    expect(u.mp, d.name).toBeGreaterThanOrEqual(3);
    n.units = [u];
    n.seen = Array.from({ length: u.mp + 2 }, (_, i) => 500 + i);
    for (const i of n.seen)
      Object.assign(map.tiles[i], {
        terrain: d.domain === "Sea" ? "Coast" : "Grassland",
        features: [],
        relief: "Flatland",
      });
    const options = reachable(map, g, b, u);
    const end = u.at + u.mp;
    expect(options.has(end + 1), d.name).toBe(false);
    expect(options.get(end)?.cost, d.name).toBe(u.mp);
    expect(march(map, g, b, u, itinerary(options, end)), d.name).toBe(true);
    expect(u.mp, d.name).toBe(0);
    expect(u.at, d.name).toBe(end);
  }
});
it("keeps a second step in woods and lets scouts cross three rough tiles", () => {
  const { map, g, n, u } = arena();
  g.nations = [n];
  n.seen = [520, 521, 522, 523];
  for (const i of n.seen)
    Object.assign(map.tiles[i], {
      terrain: "Grassland",
      features: ["Woods"],
      relief: "Hills",
    });
  expect(reachable(map, g, b, u).has(522)).toBe(true);
  expect(reachable(map, g, b, u).has(523)).toBe(false);
  u.id = "U26";
  expect(reachable(map, g, b, u).get(523)?.cost).toBe(3);
});

it("separates military movement from wartime condemnation and protects clergy at peace", () => {
  const { map, g, n, o, u, j, def, a } = arena();
  def.id = "U17";
  n.war = [];
  o.war = [];
  expect(preview(map, g, b, n, u, j)).toBeUndefined();
  expect(fight(map, g, b, n, u, j)).toBe(false);
  expect(reachable(map, g, b, u).has(j)).toBe(true);
  expect(move(map, g, b, n, u, j)).toBe(true);
  u.mp = 2;
  expect(condemn(g, b, n, u)).toBe(false);
  expect(def.hp).toBe(100);
  n.war = [1];
  o.war = [0];
  u.at = a.id;
  expect(preview(map, g, b, n, u, j)).toBeUndefined();
  expect(preview(map, g, b, n, unit("U27", a.id, b), j)).toBeUndefined();
  expect(condemnTarget(g, b, n, u)).toBeUndefined();
  expect(move(map, g, b, n, u, j)).toBe(true);
  expect(o.units).toContain(def);
  u.mp = 0;
  expect(condemn(g, b, n, u)).toBe(false);
  u.mp = 1;
  expect(condemnTarget(g, b, n, u)?.rival).toBe(def);
  expect(condemn(g, b, n, u)).toBe(true);
  expect(o.units).not.toContain(def);
  expect(u.mp).toBe(0);
});
it("keeps rival faith units distinct from a military stack", () => {
  const { map, g, n, o, u, j, def } = arena();
  const visitor = unit("U17", j, b);
  o.units.unshift(visitor);
  expect(preview(map, g, b, n, u, j)?.defender).toBe(def);
  n.war = [];
  o.war = [];
  n.known.push("R3");
  u.id = "U16";
  expect(openStep(map, g, b, n, u, j)).toBe(false);
  expect(debate(map, g, b, n, u, j)?.rival).toBe(visitor);
  u.id = "U17";
  expect(debate(map, g, b, n, u, j)).toBeUndefined();
  o.units.shift();
  expect(openStep(map, g, b, n, u, j)).toBe(true);
  o.cities[0].at = j;
  expect(openStep(map, g, b, n, u, j)).toBe(false);
});

it("keeps early branches independent and trains only through operating Stables", () => {
  const { map, g, n } = arena(),
    c = n.cities[0];
  n.known = ["T19"];
  n.stock.Horses = 4;
  const build = (id: string) => finish(map, g, b, n, c, b.by[id]);
  expect(build("U83")).toBe(false);
  expect(build("U84")).toBe(false);
  expect(build("U29")).toBe(true);
  c.sites.D10 = 520;
  c.built.push("D10", "B104");
  n.known.push("T16", "T04", "T20");
  expect(build("U83")).toBe(true);
  expect(n.units.at(-1)?.xp).toBe(3);
  g.damage["520:B104"] = { hp: 0, mode: "pillaged" };
  expect(build("U84")).toBe(true);
  expect(n.units.at(-1)?.xp).toBe(0);
  expect(build("U29")).toBe(true);
  expect(build("U84")).toBe(false);
  n.known.push("C21", "T36");
  n.stock.Horses = 1;
  expect(build("U34")).toBe(false);
  n.stock.Iron = 1;
  expect(build("U34")).toBe(true);
});
it("maintains branch identity, spends gold and materials atomically and preserves veterans", () => {
  const { map, g, n, u } = arena(),
    c = n.cities[0];
  u.id = "U83";
  u.xp = 19;
  u.hp = 64;
  u.promotions = ["field"];
  n.known = ["T19", "T25"];
  n.gold = 1000;
  n.stock.Horses = 1;
  expect(refit(map, g, b, n, c, u)).toBe(false);
  expect(n.gold).toBe(1000);
  expect(n.stock.Horses).toBe(1);
  n.stock.Iron = 1;
  expect(refit(map, g, b, n, c, u)).toBe(true);
  expect(u).toMatchObject({
    id: "U31",
    hp: 64,
    mp: 0,
    promotions: ["field"],
    xp: 19,
  });
  expect(n.gold).toBeLessThan(1000);
  expect(n.stock.Iron + n.stock.Horses).toBe(0);
  for (const id of ["U83", "U29", "U84"]) {
    let d = b.by[id];
    const seen = new Set();
    while (d.upgrade) {
      expect(seen.has(d.id)).toBe(false);
      seen.add(d.id);
      d = b.by[d.upgrade];
      expect(branch(d.id)).toBe(branch(id));
      if (d.role === "armor") expect(d.resource).not.toBe("Horses");
    }
    expect(d.role).toBe("armor");
  }
});
it("previews conditional shock, flanks, rough approaches, pikes, fortifications and city walls", () => {
  const { map, g, n, o, u, a, t, j, def } = arena();
  u.id = "U83";
  u.mp = 4;
  const p = () => preview(map, g, b, n, u, j)!;
  const mods = () => p().attackMods.map((x) => x.name);
  const damage = p().damage;
  expect(mods()).toContain("Shock attack");
  u.mp = 1;
  expect(p().damage).toBeLessThan(damage);
  u.mp = 4;
  def.id = "U28";
  expect(mods()).not.toContain("Shock attack");
  def.id = "U23";
  def.stance = "fortified";
  expect(mods()).not.toContain("Shock attack");
  def.stance = "ready";
  t.features = ["Woods"];
  expect(mods()).not.toContain("Shock attack");
  expect(movement(map, g, b, u, j).cost).toBe(3);
  g.roads[a.id] = g.roads[j] = "A5";
  expect(movement(map, g, b, u, j).cost).toBeLessThan(1);
  expect(mods()).not.toContain("Shock attack");
  g.damage[j + ":A5"] = { hp: 0, mode: "pillaged" };
  u.id = "U29";
  expect(movement(map, g, b, u, j).cost).toBe(1.5);
  t.features = [];
  expect(mods()).not.toContain("Coordinated flank");
  Object.assign(map.tiles[j + 1], {
    terrain: "Grassland",
    relief: "Flatland",
    features: [],
  });
  n.units.push(unit("U25", j + 1, b));
  expect(mods()).toContain("Coordinated flank");
  o.cities[0].at = j;
  o.cities[0].built.push("B18");
  expect(p().fort).toBeGreaterThan(0);
  expect(mods()).toContain("City assault");
  expect(mods()).not.toContain("Coordinated flank");
});
it("allows only affordable withdrawal after firing, including across a reload", () => {
  const { map, g, n, u, j, def, a } = arena();
  u.id = "U84";
  u.mp = 5;
  const before = preview(map, g, b, n, u, j)!;
  expect(before.retreat).toBe(1);
  expect(before.counter).toBe(0);
  expect(fight(map, g, b, n, u, j)).toBe(true);
  expect(def.hp).toBe(100 - before.damage);
  expect(u.at).toBe(a.id);
  expect(u.mp).toBe(1);
  expect(preview(map, g, b, n, u, j)).toBeUndefined();
  const z = readGame(g, map, b),
    owner = z.nations[0],
    archer = owner.units[1];
  expect(fight(map, z, b, owner, archer, j)).toBe(false);
  const to = a.id - 1;
  owner.seen.push(to);
  Object.assign(map.tiles[to], {
    terrain: "Grassland",
    features: ["Woods"],
    relief: "Flatland",
  });
  expect(reachable(map, z, b, archer).has(to)).toBe(false);
  expect(move(map, z, b, owner, archer, to)).toBe(false);
  map.tiles[to].features = [];
  expect(reachable(map, z, b, archer).has(to)).toBe(true);
  expect(move(map, z, b, owner, archer, to)).toBe(true);
  expect(archer.mp).toBe(0);
});
it("migrates a recent custom roster only once and chooses affordable cavalry in open country", () => {
  const old = structuredClone(b);
  old.items = old.items.filter((d) => !/^U(8[3-9]|90)$/.test(d.id));
  old.by.U29.upgrade = "U34";
  old.by.U29.cost = 88;
  const updated = restoreRoster(old);
  expect(updated.by.U29.upgrade).toBe("U85");
  expect(updated.by.U29.cost).toBe(88);
  expect(restoreRoster(updated).items).toHaveLength(updated.items.length);
  const { map, g, n } = arena(),
    c = n.cities[0];
  n.known = ["T19", "T16"];
  n.units = [];
  n.gold = 500;
  n.stock.Horses = 1;
  const around = getNeighbors(map, map.tiles[c.at]);
  for (const i of around)
    Object.assign(map.tiles[i], {
      terrain: "Grassland",
      features: [],
      relief: "Flatland",
    });
  const priority = () => mountedPriority(map, g, b, n, c.at, b.by.U83);
  const open = priority();
  for (const i of around) map.tiles[i].features = ["Woods"];
  expect(priority()).toBeLessThan(open);
  for (const i of around) map.tiles[i].features = [];
  planTurn(
    map,
    g,
    { ...b, items: b.items.filter((d) => d.id === "U83" || d.id === "U29") },
    n,
  );
  expect(["U83", "U29"]).toContain(c.queue[0]);
});

it("uses a safe AI withdrawal after a mounted shot", () => {
  const { map, g, n, u, a, j, def, o } = arena();
  n.units = [u];
  u.id = "U84";
  u.mp = 5;
  def.hp = 100;
  def.mp = 0;
  o.units = [def];
  const to = a.id - 1;
  Object.assign(map.tiles[to], {
    terrain: "Grassland",
    relief: "Flatland",
    features: [],
  });
  n.seen = [a.id, j, to, n.cities[0].at];
  turn(map, g, b, true);
  expect(def.hp).toBeLessThan(100);
  expect(u.at).toBe(to);
  expect(u.struck).toBe(false);
});

it("captures an exposed stack alive, preserves charges and settles only once", () => {
  const { map, g, n, o, u, j } = arena();
  const worker = unit("U2", j, b),
    settler = unit("U4", j, b),
    engineer = unit("U7", j, b);
  o.units = [worker, settler, engineer];
  o.gold = 300;
  expect(preview(map, g, b, n, u, j)).toMatchObject({
    seize: true,
    damage: 0,
    counter: 0,
  });
  expect(move(map, g, b, n, u, j)).toBe(true);
  expect(u.at).toBe(j);
  expect(u.mp).toBe(0);
  expect(u.xp).toBe(0);
  expect(n.captives.map((p) => p.unit)).toEqual([worker, settler, engineer]);
  expect(o.units).toHaveLength(0);
  const [a, d, e] = n.captives;
  expect(settleCaptive(map, g, b, n, a, 0)).toBe(true);
  expect(n.units).toContain(worker);
  expect(worker.mp).toBe(0);
  const before = n.gold;
  expect(settleCaptive(map, g, b, n, d, 1)).toBe(true);
  expect(settleCaptive(map, g, b, n, d, 1)).toBe(false);
  expect(o.gold).toBe(190);
  expect(n.gold).toBe(before + 110);
  expect(o.units).toContain(settler);
  expect(settleCaptive(map, g, b, n, e, 1, true)).toBe(true);
  expect(o.gold).toBe(190);
  expect(n.captives).toHaveLength(0);
});
it("prevents kidnapping at range, in peace and behind an escort", () => {
  const { map, g, n, o, u, j, def } = arena();
  const settler = unit("U4", j, b);
  o.units.push(settler);
  expect(preview(map, g, b, n, u, j)?.seize).toBe(false);
  expect(preview(map, g, b, n, u, j)?.defender).toBe(def);
  o.units = [settler];
  n.war = [];
  expect(preview(map, g, b, n, u, j)).toBeUndefined();
  n.war = [1];
  u.id = "U27";
  u.at = 519;
  expect(preview(map, g, b, n, u, j)).toBeUndefined();
  expect(o.units).toContain(settler);
});
it("keeps historical identity and remaining work charges through detention, reload and recruitment", () => {
  const { map, g, n, o, u, j } = arena();
  const person = unit("U97", j, b);
  person.person = "Writer0";
  person.charges = 1;
  g.heritage.hall.Writer0 = { turn: 1, left: 1, owner: 1, history: ["Iliad"] };
  g.heritage.works["Writer0-2"] = {
    creator: "Writer0",
    title: "Iliad",
    turn: 1,
    owner: 1,
    origin: 1,
    era: 1,
    role: "Writer",
    history: [],
  };
  o.units = [person];
  expect(move(map, g, b, n, u, j)).toBe(true);
  reconcile(g);
  const saved = readGame(g, map, b),
    owner = saved.nations[0],
    p = owner.captives[0];
  expect(saved.heritage.hall.Writer0.left).toBe(1);
  expect(settleCaptive(map, saved, b, owner, p, 0)).toBe(true);
  expect(saved.heritage.hall.Writer0.owner).toBe(0);
  p.unit.at = owner.cities[0].at;
  expect(activate(map, saved, b, 0, "Writer0", p.unit.at)).toBe(true);
  expect(saved.heritage.works["Writer0-1"].title).toBe("Odyssey");
  expect(readGame(saved, map, b).heritage.works["Writer0-2"].owner).toBe(1);
});
it("takes civilians with an occupied city and disallows unfunded ransoms", () => {
  const { map, g, n, o, u, j } = arena();
  o.cities[0].at = j;
  o.units = [unit("U3", j, b)];
  expect(fight(map, g, b, n, u, j, true)).toBe(true);
  expect(n.captives[0].unit.id).toBe("U3");
  expect(
    offers(map, g, b, n, n.captives[0]).find((x) => x.i === 1),
  ).toBeUndefined();
  expect(settleCaptive(map, g, b, n, n.captives[0], 1)).toBe(false);
});

function fieldBattle() {
  const s = arena();
  for (const tile of s.map.tiles)
    Object.assign(tile, {
      terrain: "Grassland",
      relief: "Flatland",
      features: [],
    });
  s.n.units = [s.u];
  s.u.id = "U25";
  s.def.id = "U30";
  const around = getNeighbors(s.map, s.t).filter((at) => at !== s.u.at);
  const battle = () => preview(s.map, s.g, b, s.n, s.u, s.j)!;
  return { ...s, around, battle };
}
it("counts each threatening direction once and caps cavalry flanks", () => {
  const { n, around, battle, u, def } = fieldBattle();
  const bonus = () =>
    battle().attackMods.find((m) => m.name === "Coordinated flank")?.value;
  const spent = unit("U25", around[2], b);
  spent.mp = 0;
  n.units.push(
    spent,
    unit("U25", u.at, b),
    ...["U4", "U91", "U17"].map((id) => unit(id, around[1], b)),
  );
  expect(bonus()).toBeUndefined();
  n.units.push(unit("U25", around[0], b), unit("U25", around[0], b));
  expect(bonus()).toBe(5);
  u.id = "U29";
  expect(bonus()).toBe(8);
  n.units.push(unit("U28", around[1], b));
  expect(bonus()).toBe(15);
  def.id = "U79";
  expect(bonus()).toBeUndefined();
});
it("uses a separate support allowance, persists it, and permits a direct shot", () => {
  const { map, g, n, u, j, def, battle } = fieldBattle();
  const gun = unit("U68", 519, b),
    bow = unit("U27", 519, b),
    second = unit("U25", 520, b);
  n.units.push(gun, bow, second);
  const spare = unit("U68", 519, b);
  n.units.push(spare);
  const p = battle();
  expect(p.support).toEqual([gun, bow]);
  expect(p.fireContributions).toEqual([10, 5]);
  n.units.pop();
  expect(p.attackMods).toContainEqual({ name: "Supporting fire", value: 15 });
  expect(gun.supportTurn).toBe(0);
  expect(fight(map, g, b, n, u, j)).toBe(true);
  expect(def.hp).toBe(100 - p.damage);
  const copy = readGame(g, map, b),
    owner = copy.nations[0];
  expect(preview(map, copy, b, owner, owner.units[3], j)?.support).toEqual([]);
  expect(fight(map, copy, b, owner, owner.units[1], j)).toBe(true);
  g.turn++;
  expect(preview(map, g, b, n, second, j)?.support).toEqual([gun, bow]);
});
it("blocks supporting fire when obstructed, resting, out of range or spent", () => {
  const { n, map, battle } = fieldBattle(),
    gun = unit("U68", 518, b);
  n.units.push(gun);
  expect(battle().support).toEqual([]);
  gun.at = 519;
  map.tiles[520].features = ["Woods"];
  expect(battle().support).toEqual([]);
  map.tiles[519].relief = "Hills";
  expect(battle().support).toEqual([gun]);
  gun.id = "U27";
  expect(battle().support).toEqual([gun]);
  map.tiles[520].relief = "Mountains";
  expect(battle().support).toEqual([]);
  map.tiles[520].relief = "Flatland";
  gun.stance = "resting";
  expect(battle().support).toEqual([]);
  gun.stance = "ready";
  gun.mp = 0;
  expect(battle().support).toEqual([]);
});
it("caps adjacent defenders without replacing city fortification", () => {
  const { o, around, battle, j, def } = fieldBattle();
  def.stance = "fortified";
  o.cities[0].at = j;
  o.cities[0].built.push("B18");
  const base = battle();
  o.units.push(...around.slice(0, 3).map((at) => unit("U28", at, b)));
  expect(battle().fort).toBe(base.fort);
  expect(battle().defenseMods).toEqual(
    expect.arrayContaining([
      ...base.defenseMods,
      { name: "Defensive support", value: 10 },
    ]),
  );
});
it("classifies the roster and avoids a second tech bonus for wide strength gaps", () => {
  for (const d of b.items.filter((d) => d.kind === "Unit" && military(d)))
    expect(weapons(d), d.id).toBeDefined();
  const { u, def, battle } = fieldBattle();
  u.id = "U38";
  for (const id of ["U30", "U79"]) {
    def.id = id;
    expect(superiority(b.by.U38, b.by[id])).toBe(0);
    expect(battle().power).toBeGreaterThan(battle().resistance * 1.3);
  }
  u.id = "U40";
  def.id = "U41";
  expect(battle().defenseMods).toContainEqual({
    name: "Weapon advantage",
    value: superiority(b.by.U41, b.by.U40),
  });
});
it("retargets obsolete orders without spending production or changing deployed units", () => {
  const { map, g, n, u } = fieldBattle(),
    c = n.cities[0];
  n.known = ["T02", "T25", "T73"];
  c.queue = ["U25", "U80"];
  c.work = 26;
  expect(finish(map, g, b, n, c, b.by.U25)).toBe(false);
  expect(replacement(map, g, b, n, c, b.by.U80)).toBeUndefined();
  const restored = readGame(g, map, b).nations[0];
  expect(restored.cities[0].queue).toEqual(["U40", "U80"]);
  expect(restored.cities[0].work).toBe(26);
  expect(restored.units[0]).toEqual(u);
});

it("updates a live order after research and pauses for missing iron", () => {
  const { map, g, n, u } = fieldBattle(),
    c = n.cities[0];
  n.known = ["T02", "T17", ...b.by.T25.requires];
  n.queue = ["T25"];
  n.points.Science = 99999;
  n.stock.Iron = 0;
  c.queue = ["U25"];
  c.work = 1;
  turn(map, g, b);
  expect(c.queue[0]).toBe("U30");
  expect(c.work).toBeGreaterThanOrEqual(1);
  const saved = c.work;
  turn(map, g, b);
  expect(c.work).toBe(saved);
  expect(c.queue[0]).toBe("U30");
  expect(u.id).toBe("U25");
});

it("stages a battery behind the AI front and leaves its shot available", () => {
  const { map, g, o, def } = fieldBattle();
  o.seen = map.tiles.map((t) => t.id);
  const gun = unit("U68", 523, b);
  o.units.push(gun);
  stageSupport(map, g, b, o);
  expect(gun.at).toBe(522);
  expect(gun.mp).toBeGreaterThan(0);
  expect(gun.supportTurn).toBe(0);
  expect(preview(map, g, b, o, def, 520)?.support).toContain(gun);
  expect(fight(map, g, b, o, def, 520)).toBe(true);
  expect(gun.supportTurn).toBe(g.turn);
  expect(gun.mp).toBeGreaterThan(0);
});
it("moves an AI reserve into a distinct flanking position", () => {
  const { map, g, o, def } = fieldBattle();
  o.seen = map.tiles.map((t) => t.id);
  const reserve = unit("U29", 518, b);
  o.units.push(reserve);
  stageSupport(map, g, b, o);
  expect(reserve.at).toBe(519);
  expect(preview(map, g, b, o, def, 520)?.attackMods).toContainEqual({
    name: "Coordinated flank",
    value: 8,
  });
});
it("upgrades AI veterans only with spare resources and outside immediate danger", () => {
  const { map, g, n, o, def } = fieldBattle();
  def.id = "U25";
  def.xp = 40;
  def.promotions = ["field"];
  def.hp = 70;
  o.known = ["T25"];
  o.gold = 1000;
  o.stock.Iron = 1;
  o.seen = [520, 521];
  expect(modernizeVeteran(map, g, b, o)).toBeUndefined();
  o.war = [];
  o.cities[0].queue = ["U30"];
  expect(modernizeVeteran(map, g, b, o)).toBeUndefined();
  o.cities[0].queue = [];
  expect(modernizeVeteran(map, g, b, o)).toBe(def);
  expect(def).toMatchObject({
    id: "U30",
    hp: 70,
    xp: 40,
    promotions: ["field"],
    mp: 0,
  });
  expect(o.stock.Iron).toBe(0);
  expect(o.gold).toBeLessThan(1000);
  n.known = ["T25"];
  n.stock.Iron = 2;
  n.gold = 1000;
  n.war = [];
  expect(modernizeVeteran(map, g, b, n)).toBeUndefined();
});
it("explains a lethal forecast from the same strength and damage as combat", () => {
  const { map, g, n, u, def, j, battle } = fieldBattle();
  u.id = "U38";
  def.hp = 12;
  const p = battle();
  expect(forecast(p, u)).toMatchObject({
    headline: "Defender falls",
    edge: expect.stringContaining("Base strength"),
  });
  expect(p.base).toBe(62);
  expect(p.defBase).toBe(32);
  expect(fight(map, g, b, n, u, j)).toBe(true);
  expect(u.hp).toBe(100 - p.counter);
  expect(def.hp).toBe(0);
});
