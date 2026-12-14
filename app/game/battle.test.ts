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
import { passable, fight, preview, posture } from "./battle";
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
  expect(passable(map, n, b.by.U29, j)).toBe(false);
  expect(passable(map, n, b.by.U23, j)).toBe(true);
  expect(p()).toBeUndefined();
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
  expect(book.by.U29.upgrade).toBe("U31");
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
