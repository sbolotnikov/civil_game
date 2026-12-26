import { it, expect } from "vitest";
import { defaults } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { getNeighbors } from "../engine/hex";
import { standard as b } from "./rules";
import { start, unit, move } from "./engine";
import { readGame } from "./save";
import { fight, preview, openStep, posture } from "./battle";
import { movement, promote } from "./tactics";
import {
  commissionGeneral,
  threshold,
  organize,
  train,
  separate,
  formationLoss,
  manageForces,
  refreshArmies,
  network,
  commandMods,
  validateArmies,
} from "./formations";
const map = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "Command",
});
function setup() {
  const w = structuredClone(map),
    g = start(w, b, "Standard", -1, undefined, "Normal", 2),
    [n, o] = g.nations;

  n.cities[0].at = 520;
  o.cities[0].at = 550;
  for (const t of w.tiles)
    Object.assign(t, {
      terrain: "Grassland",
      features: [],
      edges: {},
      relief: "Flatland",
      river: 0,
    });
  n.war = [1];
  o.war = [0];
  n.seen = w.tiles.map((t) => t.id);
  o.seen = [...n.seen];
  const a = unit("U25", 520, b),
    r = unit("U27", 520, b),
    c = unit("U91", 520, b),
    d = unit("U25", 521, b);
  n.units = [a, r, c];
  o.units = [d];
  const team = () => {
    expect(organize(w, g, b, n, c, a)).toBe(true);
    expect(organize(w, g, b, n, a, r)).toBe(true);
    return n.armies[a.group];
  };
  return { w, g, n, o, a, r, c, d, team };
}
it("requires victories, excludes civilians and raises the command threshold", () => {
  const { w, g, n, a, d } = setup();
  expect(commissionGeneral(g, b, n, 520)).toBe(false);
  d.id = "U1";
  d.hp = 1;
  expect(fight(w, g, b, n, a, 521)).toBe(true);
  expect(n.points.Leadership || 0).toBe(0);
  expect(n.captives[0].unit).toBe(d);
  expect(a.at).toBe(521);
  a.at = 520;
  for (let i = 0; i < 3; i++) {
    a.mp = 3;
    a.hp = 100;
    g.nations[1].units = [{ ...unit("U25", 521, b), hp: 1 }];
    expect(fight(w, g, b, n, a, 521)).toBe(true);
  }
  expect(n.points.Leadership).toBe(24);
  expect(commissionGeneral(g, b, n, 520)).toBe(true);
  expect(threshold(n)).toBe(36);
  expect(commissionGeneral(g, b, n, 520)).toBe(false);
});
it("enforces army slots, same-owner membership, spent movement and round trips", () => {
  const { w, g, n, a, r, c, d, team } = setup();
  const f = team();
  expect(organize(w, g, b, n, a, d)).toBe(false);
  expect(organize(w, g, b, n, a, r)).toBe(false);
  const extra = unit("U28", 520, b);
  n.units.push(extra);
  expect(organize(w, g, b, n, a, extra)).toBe(false);
  n.known.push("C30");
  expect(organize(w, g, b, n, a, extra)).toBe(true);
  expect(n.units).toHaveLength(4);
  expect(preview(w, g, b, n, c, 521)).toBeUndefined();
  const copy = readGame(JSON.parse(JSON.stringify(g)), w, b).nations[0];
  expect(copy.armies[1]).toEqual(f);
  expect(copy.units.map((x) => x.group)).toEqual([1, 1, 1, 1]);
  expect(separate(n, r)).toBe(true);
  expect(r.mp).toBe(0);
  expect(organize(w, g, b, n, a, r)).toBe(false);
  formationLoss(n, c);
  expect(f.lost).toBe(true);
  expect(f.morale).toBeLessThan(20);
  const next = unit("U91", 520, b);
  n.units.push(next);
  expect(organize(w, g, b, n, a, next)).toBe(true);
  expect(f.lost).toBe(false);
  validateArmies(n, b);
  expect(separate(n, a, true)).toBe(true);
  expect(n.units.every((x) => !x.group)).toBe(true);
});
it("uses the slowest step and keeps stacks together across movement and rest", () => {
  const { w, g, n, a, r, c, team } = setup();
  a.id = "U83";
  team();
  w.tiles[519].features = ["Marsh"];
  expect(openStep(w, g, b, n, r, 519)).toBe(false);
  w.tiles[519].features = ["Woods"];
  expect(movement(w, g, b, r, 519).cost).toBe(3);
  expect(move(w, g, b, n, r, 519)).toBe(true);
  expect([a.at, r.at, c.at]).toEqual([519, 519, 519]);
  expect(a.mp).toBe(r.mp);
  refreshArmies(w, g, b, n);
  expect(posture(w, g, b, a, "fortified")).toBe(true);
  expect(r.mp).toBe(0);
});
it("resolves mixed forces with one preview, one attack and individual casualties", () => {
  const { w, g, n, o, a, r, c, d, team } = setup();
  team();
  const other = unit("U91", 521, b),
    bow = unit("U27", 521, b);
  o.units.push(other, bow);
  organize(w, g, b, o, other, d);
  organize(w, g, b, o, d, bow);
  const p = preview(w, g, b, n, r, 521)!;
  expect(p.attackMods.map((x) => x.name)).toContain("Combined arms");
  expect(p.defenseMods.map((x) => x.name)).toContain("Command");
  expect(p.counter).toBe(0);
  expect(fight(w, g, b, n, r, 521)).toBe(true);
  expect(p.defender!.hp).toBe(100 - p.damage);
  expect(c.xp).toBeGreaterThan(0);
  expect(fight(w, g, b, n, a, 521)).toBe(false);
  refreshArmies(w, g, b, n);
  const target = preview(w, g, b, n, a, 521)!.defender!;
  target.hp = 1;
  fight(w, g, b, n, a, 521);
  expect(o.units).not.toContain(target);
  expect(o.units).toHaveLength(2);
  validateArmies(o, b);
});
it("charges a promotion for terrain and command training", () => {
  const { w, n, a, c, team } = setup();
  team();
  a.xp = c.xp = 100;
  expect(train(n, c, "Offensive", b)).toBe(true);
  expect(train(n, c, "Logistics", b)).toBe(false);
  expect(train(n, a, "Desert", b)).toBe(true);
  w.tiles[521].terrain = "Desert";
  expect(
    commandMods(w, n, a, b, 521, true, false).some((x) => x.name === "Desert"),
  ).toBe(true);
  for (let k = 0; k < 3; k++) promote(a, "field");
  expect(promote(a, "field")).toBe(false);
});
it("reroutes military supplies and recovers morale after infrastructure repair", () => {
  const { w, g, n, o, team } = setup();
  const f = team();
  o.units = [];
  n.cities[0].at = 514;
  for (const x of n.units) x.at = 520;
  for (let i = 514; i <= 520; i++) g.roads[i] = "A5";
  expect(network(w, g, b, n, false).get(520)!).toBeLessThanOrEqual(16);
  for (let i = 515; i <= 519; i++)
    g.damage[i + ":A5"] = { hp: 0, mode: "pillaged" };
  for (let i = 0; i < 5; i++) refreshArmies(w, g, b, n);
  expect(f.reserve).toBe(0);
  const low = f.morale;
  for (let i = 514; i <= 520; i++)
    for (const j of getNeighbors(w, w.tiles[i]))
      if (j < 514 || j > 520) g.roads[j] = "A5";
  refreshArmies(w, g, b, n);
  expect(f.connected).toBe(true);
  expect(f.morale).toBeGreaterThan(low);
  g.damage = {};
  expect(network(w, g, b, n, false).get(520)!).toBeLessThanOrEqual(16);
});
it("organizes nearby AI troops and limits fleets and armadas", () => {
  const { w, g, n, a, r, c } = setup();
  manageForces(w, g, b, n);
  expect(a.group).toBeTruthy();
  expect(c.group).toBe(r.group);
  separate(n, a, true);
  const ships = ["U50", "U52", "U54"].map((id) => unit(id, 522, b));
  n.units = ships;
  w.tiles[522].terrain = "Coast";
  const [x, y, z] = ships;
  expect(organize(w, g, b, n, x, y)).toBe(false);
  n.known.push("T27");
  expect(organize(w, g, b, n, x, y)).toBe(true);
  expect(organize(w, g, b, n, x, z)).toBe(false);
  n.known.push("T78");
  expect(organize(w, g, b, n, x, z)).toBe(true);
  validateArmies(n, b);
});
