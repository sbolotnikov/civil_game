import { it, expect } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { start, move, unit, finish, type Nation, type Game } from "./engine";
import { standard as b } from "./rules";
import { readGame } from "./save";
import { atlas, milestones, sailed, geography, voyageHint } from "./voyages";
import { assess, explore } from "./planner";
import { sight } from "./architecture";
import { surveyDeposits } from "./Finder";
import { exploredWorld } from "./progression";
import cfg from "../../public/rules/exploration.json";
const original = generateWorld({
  ...defaults,
  width: 32,
  height: 24,
  seed: "ocean",
  wrapX: true,
});
function fixture() {
  const w = structuredClone(original),
    g = start(w, b, "Standard", -1, undefined, "Normal", 2);
  for (const t of w.tiles)
    Object.assign(t, {
      terrain: t.r === 8 || t.r === 9 ? "Ocean" : "Grassland",
      relief: "Flatland",
      features: [],
      resource: "",
      wonder: "",
      edges: {},
    });
  for (const [i, n] of g.nations.entries()) {
    n.cities[0].at = i ? 657 : 68;
    n.units = [unit("U54", 256 + 31, b)];
    n.seen = [];
    n.war = [];
    n.points = {};
    n.gold = 100;
  }
  g.nations[1].units = [];
  function step(v: Game, n: Nation, to: number) {
    const u = n.units[0];
    u.mp = 4;
    expect(move(w, v, b, n, u, to)).toBe(true);
  }
  return { w, g, n: g.nations[0], o: g.nations[1], step };
}
it("requires a noncontractible loop, saves its course and pays each nation only once", () => {
  const { w, g, n, step } = fixture();
  for (const j of [256, 287, 256, 257, 256, 287]) step(g, n, j);
  expect(sailed(g, n)).toBe(false);
  for (let j = 256; j < 271; j++) step(g, n, j);
  const restored = readGame(g, w, b),
    [a, rival] = restored.nations;
  for (let j = 271; j < 287; j++) step(restored, a, j);
  expect(sailed(restored, a)).toBe(false);
  step(restored, a, 287);
  expect(sailed(restored, a)).toBe(true);
  expect(a.gold).toBe(100 + cfg.firstVoyage.Gold);
  expect(a.points.Culture).toBe(cfg.firstVoyage.Culture);
  for (let j = 256; j <= 287; j++) step(restored, a, j);
  expect(a.gold).toBe(100 + cfg.firstVoyage.Gold);
  rival.units.push(unit("U54", 288, b));
  for (let j = 319; j >= 288; j--) step(restored, rival, j);
  expect(rival.gold).toBe(100 + cfg.laterVoyage.Gold);
  expect(milestones(readGame(restored, w, b))).toHaveLength(2);
});
it("does not reward a full span at a different latitude, teleportation, or an unwrapped coast", () => {
  const { w, g, n, step } = fixture();
  for (let j = 256; j <= 286; j++) step(g, n, j);
  step(g, n, 318);
  step(g, n, 319);
  expect(sailed(g, n)).toBe(false);
  n.units[0].at = 277;
  step(g, n, 278);
  expect(Object.keys(n.units[0].voyage!.track)).toHaveLength(2);
  w.wrapX = false;
  step(g, n, 279);
  expect(n.units[0].voyage).toBeUndefined();
  expect(voyageHint(w, g, n, n.units[0])).toContain("wrapping");
  expect(milestones(g)).toHaveLength(0);
});
it("lets the autonomous naval explorer finish the journey", () => {
  const { w, g, n, o } = fixture();
  n.units = [];
  o.units = [unit("U54", 256, b)];
  const plan = assess(w, g, b, o);
  for (let i = 0; i < 80 && !sailed(g, o); i++) {
    o.units[0].mp = 4;
    expect(explore(w, g, b, o, o.units[0], plan, new Set())).toBe(true);
  }
  expect(sailed(g, o)).toBe(true);
  expect(g.log.some((line) => line.includes("First circumnavigation"))).toBe(
    true,
  );
});
it("charts geography for every civilization on successful launch, never revealing intelligence or repeat bonuses", () => {
  const { w, g, n, o } = fixture(),
    j = 600;
  w.tiles[j].resource = "Iron";
  w.tiles[j].wonder = "Uluru";
  o.units = [unit("U25", j, b)];
  n.known = ["T25"];
  o.known = ["T86", "T105"];
  const launch = () => finish(w, g, b, o, o.cities[0], b.by.U65);
  expect(launch()).toBe(false);
  expect(atlas(g)).toBeUndefined();
  expect(geography(w, g, n, j)).toBeUndefined();
  o.stock.Titanium = 5;
  o.stock.Silicon = 5;
  expect(launch()).toBe(true);
  for (const viewer of g.nations) {
    expect(geography(w, g, viewer, j)).toEqual({
      terrain: w.tiles[j].terrain,
      relief: w.tiles[j].relief,
      biome: w.tiles[j].biome,
    });
    expect(viewer.seen).toEqual([]);
  }
  expect(atlas(g).by).toBe(o.factionId);
  expect(launch()).toBe(true);
  expect(o.points.Science).toBe(cfg.spaceflight.Science);
  expect(o.gold).toBe(100 + cfg.spaceflight.Gold);
  expect(n.gold).toBe(100);
  expect(sight(w, g, b).has(j)).toBe(false);
  expect(surveyDeposits(w, g, b).has("Iron")).toBe(false);
  expect(exploredWorld(w, b, o).tiles[j].resource).toBe("");
  expect(g.heritage.discoveries["wonder:Uluru"]).toBeUndefined();
  expect(g.log.filter((x) => x.includes("First spaceflight"))).toHaveLength(1);
  const saved = readGame(g, w, b);
  expect(atlas(saved)).toEqual(atlas(g));
  expect(saved.nations[0].seen).not.toContain(j);
});
