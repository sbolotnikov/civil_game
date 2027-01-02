import { it, expect } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { standard as b } from "./rules";
import { start, unit, walk, city, finish, deployment } from "./engine";
import {
  endFlights,
  bases,
  returnBase,
  mission,
  airlift,
  aiLift,
  landings,
  lifts,
} from "./aviation";
import { readGame } from "./save";
import { refreshUnits } from "./formations";
import { fight, preview } from "./battle";
import { purchase } from "./treasury";
import { planRoute } from "./reach";
const world = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "aviation",
});
function setup() {
  const w = structuredClone(world),
    g = start(w, b, "Standard", -1, undefined, "Normal", 2),
    [n, o] = g.nations,
    c = n.cities[0],
    d = city(528, "East");
  for (const t of w.tiles)
    Object.assign(t, {
      terrain: "Grassland",
      relief: "Flatland",
      features: [],
      resource: "",
      wonder: "",
    });
  c.at = 520;
  o.cities[0].at = 545;
  n.cities.push(d);
  for (const [town, j] of [
    [c, 521],
    [d, 527],
  ] as const) {
    town.sites.D17 = j;
    town.built.push("D17");
  }
  n.known = b.items
    .filter((t) => t.kind === "Tech")
    .map((t) => t.id)
    .filter((x) => x !== "T101");
  n.gold = 40000;
  n.stock.Aluminum = 10;
  n.stock.Oil = 10;
  n.seen = w.tiles.map((t) => t.id);
  o.units = [];
  const u = unit("U63", 521, b);
  n.units = [u];
  return { w, g, n, o, c, d, u };
}
it("checks local slots before charging gold or completing production", () => {
  const { w, g, n, c } = setup();
  delete c.sites.D17;
  c.built = c.built.filter((x) => x !== "D17");
  const before = n.gold;
  expect(finish(w, g, b, n, c, b.by.U63)).toBe(false);
  expect(purchase(w, g, b, n, c, "U63", "Gold")).toBe(false);
  expect(n.gold).toBe(before);
  g.tiles[519] = "I26";
  expect(deployment(w, g, b, n, c, b.by.U63)).toBe(519);
  expect(finish(w, g, b, n, c, b.by.U63)).toBe(true);
  expect(purchase(w, g, b, n, c, "U63", "Gold")).toBe(true);
  expect(deployment(w, g, b, n, c, b.by.U63)).toBeUndefined();
  expect(n.units.at(-1)?.flight?.base).toBe(519);
});
it("flies over peaks and water, then lands at another airport without restoring actions", () => {
  const { w, g, n, u } = setup();
  w.tiles[522].relief = "Mountains";
  w.tiles[523].terrain = "Ocean";
  expect(walk(w, g, b, n, u, 522)).toBe(true);
  expect(walk(w, g, b, n, u, 523)).toBe(true);
  endFlights(w, g, b, n);
  expect(u.flight?.left).toBe(1);
  refreshUnits(n, b);
  expect(planRoute(w, g, b, n, u, 535).reason).toMatch(/endurance/);
  expect(returnBase(w, g, b, n, u, 527)).toBe(true);
  expect(u.flight).toEqual({ base: 527, left: 2, mission: "Based" });
  expect(u.mp).toBe(4);
  expect(mission(w, g, n, u, "Intercept")).toBe(true);
  expect(returnBase(w, g, b, n, u, 521)).toBe(false);
});
it("forces a landing on turn two and diverts after airport damage", () => {
  const { w, g, n, u } = setup();
  walk(w, g, b, n, u, 522);
  endFlights(w, g, b, n);
  refreshUnits(n, b);
  endFlights(w, g, b, n);
  expect(u.at).toBe(521);
  g.damage["521:D17"] = { mode: "pillaged", hp: 0 };
  expect(landings(w, g, b, n, u).map((x) => x.at)).toEqual([527]);
  endFlights(w, g, b, n);
  expect(u.at).toBe(527);
  g.damage["527:D17"] = { mode: "damaged", hp: 10 };
  endFlights(w, g, b, n);
  endFlights(w, g, b, n);
  expect(n.units).not.toContain(u);
  expect(g.log.at(-1)).toMatch(/Endurance/);
});
it("keeps airlift usage and unit identity across saves without a transport aircraft", () => {
  const { w, g, n } = setup(),
    x = unit("U7", 520, b),
    y = unit("U23", 521, b);
  x.xp = 12;
  x.hp = 82;
  n.units.push(x, y);
  expect(airlift(w, g, b, n, x, 527)).toBe(true);
  expect(x).toMatchObject({ hp: 82, xp: 12, at: 527, mp: 0 });
  x.mp = 2;
  expect(airlift(w, g, b, n, x, 521)).toBe(false);
  expect(airlift(w, g, b, n, y, 527)).toBe(false);
  const saved = readGame(JSON.parse(JSON.stringify(g)), w, b);
  expect(
    lifts(
      saved,
      bases(w, saved, saved.nations[0]).find((z) => z.at === 521)!,
    ),
  ).toBe(0);
});
it("gates heavy airlift and refuses damaged destinations", () => {
  const { w, g, n } = setup(),
    x = unit(b.items.find((d) => d.role === "armor")!.id, 520, b);
  n.units.push(x);
  expect(airlift(w, g, b, n, x, 527)).toBe(false);
  n.known.push("T101");
  g.damage["527:D17"] = { mode: "damaged", hp: 20 };
  expect(airlift(w, g, b, n, x, 527)).toBe(false);
  delete g.damage["527:D17"];
  expect(airlift(w, g, b, n, x, 527)).toBe(true);
});
it("air defense modifies actual attacks and AI reinforces threatened airports", () => {
  const { w, g, n, o, u } = setup();
  n.war = [1];
  o.war = [0];
  const enemy = unit("U23", 523, b),
    guard = unit("U63", 524, b);
  o.units = [enemy, guard];
  o.cities[0].built.push("D17");
  o.cities[0].sites.D17 = 524;
  expect(mission(w, g, o, guard, "Intercept")).toBe(true);
  const p = preview(w, g, b, n, u, 523)!;
  expect(p.defenseMods.some((m) => m.name === "Air interception")).toBe(true);
  expect(fight(w, g, b, n, u, 523)).toBe(true);
  expect(enemy.hp).toBe(100 - p.damage);
  const x = unit("U23", 520, b);
  n.units.push(x);
  o.units = [unit("U23", 528, b)];
  expect(aiLift(w, g, b, n, x)).toBe(true);
});
it("preserves legacy aircraft without infrastructure in reserve until a base opens", () => {
  const { w, g, n } = setup();
  for (const c of n.cities) {
    delete c.sites.D17;
    c.built = c.built.filter((x) => x !== "D17");
  }
  const raw = JSON.parse(JSON.stringify(g));
  delete raw.nations[0].units[0].flight;
  delete raw.airlifts;
  const copy = readGame(raw, w, b),
    a = copy.nations[0],
    u = a.units[0];
  expect(u.flight?.mission).toBe("Reserve");
  expect(u.mp).toBe(0);
  copy.tiles[519] = "I26";
  endFlights(w, copy, b, a);
  expect(u.at).toBe(519);
});

it("spends air support once and never resets movement by rebasing", () => {
  const { w, g, n, o, u } = setup();
  n.war = [1];
  o.war = [0];
  o.units = [unit("U23", 523, b)];
  const infantry = unit("U23", 522, b);
  n.units.push(infantry);
  expect(mission(w, g, n, u, "Ground support")).toBe(true);
  expect(preview(w, g, b, n, infantry, 523)?.support).toContain(u);
  expect(fight(w, g, b, n, infantry, 523)).toBe(true);
  expect(u.supportTurn).toBe(g.turn);
  refreshUnits(n, b);
  const path = landings(w, g, b, n, u).find((x) => x.at === 527)!.path;
  expect(path).not.toContain(523);
  const remaining = u.mp - path.length;
  expect(returnBase(w, g, b, n, u, 527)).toBe(true);
  expect(u.mp).toBe(remaining);
  expect(returnBase(w, g, b, n, u, 521)).toBe(false);
});
