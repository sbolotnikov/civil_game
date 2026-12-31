import { it, expect } from "vitest";
import { defaults } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { getNeighbors } from "../engine/hex";
import { standard as b } from "./rules";
import { start, unit, move, reason } from "./engine";
import { readGame } from "./save";
import { fight, preview, posture } from "./battle";
import { promote } from "./tactics";
import {
  commissionGeneral,
  threshold,
  train,
  commandMods,
  commander,
  positionGeneral,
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
  return { w, g, n, o, a, r, c, d };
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
it("charges a promotion for terrain and command training", () => {
  const { w, n, a, c } = setup();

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

it("imports a crowded old army as independent units at the original hex", () => {
  const { w, g, n, a, c } = setup();
  a.hp = 62;
  a.xp = 90;
  a.promotions = ["field"];
  c.training = "Logistics";
  c.xp = 80;
  for (const j of getNeighbors(w, w.tiles[a.at]))
    w.tiles[j].relief = "Mountains";
  const old = structuredClone(g);
  Object.assign(old.nations[0], {
    armies: {
      1: { sea: false, morale: 44, reserve: 3, connected: true, lost: false },
    },
  });
  for (const u of old.nations[0].units) Object.assign(u, { group: 1 });
  const loaded = readGame(old, w, b),
    owner = loaded.nations[0];
  expect(owner.units).toEqual(n.units);
  expect(owner).not.toHaveProperty("armies");
  expect(posture(w, loaded, b, owner.units[0], "resting")).toBe(true);
  expect(owner.units[1]).toEqual(n.units[1]);
  expect(readGame(loaded, w, b).nations[0].units).toEqual(owner.units);
});
it("recalculates reach from the firing unit and moves escorts independently", () => {
  const { w, g, n, a, c } = setup();
  c.at = 518;
  expect(commander(w, n, a, b, true)).toBe(c);
  expect(move(w, g, b, n, c, 517)).toBe(true);
  expect(a.at).toBe(520);
  expect(commander(w, n, a, b, true)).toBeUndefined();
  c.training = "Logistics";
  expect(commander(w, n, a, b, true)).toBe(c);
  expect(commander(w, n, unit("U50", 520, b), b, true)).toBeUndefined();
  expect(commander(w, n, unit("U2", 520, b), b, true)).toBeUndefined();
});
it("uses the strongest command per side once for preview, damage and command XP", () => {
  const { w, g, n, o, a, d, c } = setup();
  const chief = unit("U91", 519, b),
    guard = unit("U91", 522, b);
  chief.training = "Offensive";
  guard.training = "Defensive";
  n.units.push(chief);
  o.units.push(guard);
  const p = preview(w, g, b, n, a, 521)!;
  expect(p.attackMods.filter((m) => m.name === "Great General")).toEqual([
    { name: "Great General", value: 15 },
  ]);
  expect(p.defenseMods).toContainEqual({ name: "Great General", value: 15 });
  expect(fight(w, g, b, n, a, 521)).toBe(true);
  expect(d.hp).toBe(100 - p.damage);
  expect(a.hp).toBe(100 - p.counter);
  expect([chief.xp, c.xp, guard.xp]).toEqual([2, 0, 1]);
});
it("blocks production and attacks, protects escorted Generals and captures exposed ones", () => {
  const { w, g, n, o, c, d, a } = setup();
  expect(reason(w, g, b, n, n.cities[0], b.by.U91)).toBeTruthy();
  expect(preview(w, g, b, n, c, 521)).toBeUndefined();
  n.cities[0].at = 510;
  n.units = [a, c];
  expect(preview(w, g, b, o, d, 520)?.defender).toBe(a);
  a.at = 519;
  expect(fight(w, g, b, o, d, 520)).toBe(true);
  expect(n.units).not.toContain(c);
  expect(o.units).toContain(c);
});
it("moves AI command from an exposed hex to an escorted front", () => {
  const { w, g, n, c, a, r } = setup();
  c.at = 519;
  a.at = r.at = 520;
  positionGeneral(w, g, b, n, c);
  expect(c.at).toBe(a.at);
});

it("uses the AI nation's paths and does not move the player's General", () => {
  const { w, g, n, o, c, d } = setup();
  const ai = unit("U91", 522, b);
  o.units.push(ai);
  n.seen = [];
  positionGeneral(w, g, b, o, ai);
  expect(ai.at).toBe(d.at);
  expect(c.at).toBe(520);
});
