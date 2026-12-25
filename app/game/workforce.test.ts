import { town } from "../engine/religion";
import { establish, advance, manage } from "./tradeJourneys";
import { unit } from "./engine";
import { it, expect } from "vitest";
import { defaults } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { standard as b } from "./rules";
import {
  start,
  city,
  territory,
  income,
  constructionRate,
  growth,
} from "./engine";
import { job, assign, reconcileWorkers } from "./staff";
import { setWorker, preview, prepareWorkers, optimize } from "./citizens";
import { keyOf } from "./condition";
import { readGame } from "./save";
import { earn } from "./heritage";
import { turn } from "./turn";
import { loseCitizen } from "./progression";
const map = generateWorld({ ...defaults, seed: "jobs", width: 50, height: 36 });
function setup() {
  const w = structuredClone(map),
    g = start(w, b),
    n = g.nations[0],
    c = n.cities[0];
  c.pop = 5;
  c.border = 100;
  const land = territory(w, g, c).filter((j) => j !== c.at);
  const build = (id: string) => {
    c.built.push(id);
    if (id.startsWith("D")) c.sites[id] = land[Object.keys(c.sites).length];
  };
  const result = () => income(w, g, b, n, c);
  return { w, g, n, c, land, build, result };
}
it("accounts for idle residents, pins, center and territory without overlaps", () => {
  const { w, g, n, c, land, result } = setup();
  c.management = "Manual";
  c.manual = [land[0], land[0], -1, c.at];
  expect(result().unassigned).toBe(4);
  expect(result().worked).toEqual([c.at, land[0]]);
  const other = city(land[1], "Two");
  n.cities.push(other);
  other.pop = 8;
  c.management = "Tiles";
  expect(
    result().worked.filter((j) => income(w, g, b, n, other).worked.includes(j)),
  ).toEqual([]);
});
it("conserves food consumption when assigning professions", () => {
  const { c, g, result } = setup();
  c.built.push("B15");
  expect(assign(c, b, "B15", 1, g)).toBe(true);
  const a = result();
  expect(a.economy.consumption).toBe(10);
  expect(a.y.Food).toBeCloseTo(a.economy.gross - 10);
  expect(a.worked.length - 1 + a.staff.count + a.unassigned).toBe(c.pop);
  expect(assign(c, b, "B15", 1, g)).toBe(false);
});
it.each([
  ["D1", "Food", 3],
  ["D7", "Production", 3],
  ["D3", "Gold", 3],
  ["D4", "Science", 3],
  ["D6", "Culture", 3],
  ["D11", "Happiness", 4],
  ["D5", "Faith", 3],
  ["D9", "Stability", 5],
  ["D13", "Health", 4],
] as const)("counts %s once", (id, key, amount) => {
  const { c, g, n, result, build } = setup();
  build(id);
  if (id === "D13") {
    expect(assign(c, b, id, 1, g)).toBe(false);
    n.known.push("T29");
  }
  if (id === "D5") c.built.push("B2");
  expect(assign(c, b, id, 1, g)).toBe(true);
  expect(
    result()
      .sources.filter((s) => s.name.includes("Specialists"))
      .map((s) => [s.m.key, s.m.value]),
  ).toEqual([[key, amount]]);
});
it("loses building jobs before district jobs and restores capacity after repairs", () => {
  const { c, g, build, result, land } = setup();
  build("D4");
  build("B33");
  assign(c, b, "D4", 1, g);
  assign(c, b, "D4", 1, g);
  expect(job(c, b, "B33", g)).toBeUndefined();
  g.damage[keyOf(c.sites.D4, "B33")] = { hp: 0, mode: "pillaged" };
  expect(result().staff.count).toBe(1);
  reconcileWorkers(c, b, g, land);
  expect(c.specialists).toBe(1);
  g.damage[keyOf(c.sites.D4, "D4")] = { hp: 30, mode: "damaged" };
  expect(result().staff.count).toBe(0);
  g.damage = {};
  expect(job(c, b, "D4", g)?.limit).toBe(2);
});
it("previews direct and indirect gains without collecting rewards", () => {
  const { w, g, n, c, result, build } = setup();
  build("D11");
  c.management = "Manual";
  c.pop = 4;
  const old = JSON.stringify(g),
    before = result();
  const a = preview(w, g, b, n, c, (x) => assign(x, b, "D11", 1, g)).account;
  expect(JSON.stringify(g)).toBe(old);
  assign(c, b, "D11", 1, g);
  expect(a.economy).toEqual(result().economy);
  expect(a.y.Happiness).toBeCloseTo(before.y.Happiness + 4);
  expect(a.economy.production).toBeGreaterThan(before.economy.production);
});
it("keeps resistance and health independent, halves unstable construction once and bounds stacked penalties", () => {
  const { c, n, build, g, result } = setup();
  c.unrest = 65;
  n.pollution = 500;
  c.hp = 100;
  const a = result(),
    e = a.economy;
  expect(a.y.Health).toBeLessThan(0);
  expect(e.vitality).toBeLessThan(1);
  expect(e.stability).toBe(0.5);
  expect(e.morale).toBeLessThan(1);
  expect(constructionRate(a.y)).toBeCloseTo(
    e.baseProduction * Math.max(0.2, e.morale * e.unrest * 0.5),
  );
  build("D9");
  assign(c, b, "D9", 1, g);
  expect(c.unrest).toBe(65);
  expect(c.hp).toBe(100);
});
it("never multiplies a food deficit and corrects starvation at full housing", () => {
  const { g, w, c, result } = setup();
  c.management = "Manual";
  c.pop = 18;
  c.food = 0;
  const a = result();
  expect(a.economy.housing).toBe(0);
  expect(a.y.Food).toBeLessThan(0);
  expect(a.economy.growthFood).toBe(a.y.Food);
  turn(w, g, b);
  expect(c.pop).toBe(17);
});
it("protects locked workers and jobs during optimization, growth and loss", () => {
  const { g, w, c, n, land, build, result } = setup();
  build("D4");
  build("D7");
  c.management = "Automatic";
  assign(c, b, "D4", 1, g);
  c.locks.D4 = 1;
  setWorker(c, land[0]);
  c.focus = "Production";
  c.food = 1;
  optimize(w, g, b, n, c);
  expect(c.food).toBe(1);
  expect(result().worked).toContain(land[0]);
  expect(c.staff.D4).toBe(1);
  loseCitizen(c);
  expect(c.staff.D4).toBe(1);
  const copy = readGame(g, w, b);
  expect(copy.nations[0].cities[0].pins).toEqual([land[0]]);
  c.pop = 3;
  c.food = growth(b, 3) + 10;
  turn(w, g, b);
  expect(c.pop).toBe(4);
  expect(result().unassigned).toBe(0);
});
it("adds professional points during economic processing only", () => {
  const { g, c, result, build } = setup();
  build("D4");
  const a = result();
  earn(g, b, 0, c, a.y, a.land);
  const prev = g.heritage.pools[0].points.Scientist;
  assign(c, b, "D4", 1, g);
  result();
  result();
  expect(g.heritage.pools[0].points.Scientist).toBe(prev);
  earn(g, b, 0, c, a.y, a.land);
  expect(g.heritage.pools[0].points.Scientist).toBeGreaterThan(prev * 2);
});
it("uses AI priorities and honors constraints", () => {
  const { w, g, n, c, result, build } = setup();
  build("D4");
  c.pop = 3;
  n.profile.primary = "science";
  prepareWorkers(w, g, b, n, c, true);
  expect(c.management).toBe("Automatic");
  expect(c.staff.D4).toBe(1);
  expect(result().y.Food).toBeGreaterThanOrEqual(0);
});

it("retains diverse stockpile benefits across interruptions and loses them on depletion", () => {
  const { n, c, w, g, result, land } = setup();
  n.known = b.items.filter((x) => x.kind === "Tech").map((x) => x.id);
  n.stock.Silk = 6;
  n.stock.Wine = 1;
  c.management = "Manual";
  c.manual = land.slice(0, 2);
  for (const j of c.manual) w.tiles[j].resource = "Silk";
  const luxury = () =>
    result().sources.filter(
      (s) => s.m.key === "Happiness" && s.name.includes("Silk"),
    );
  expect(luxury()).toHaveLength(1);
  for (const j of c.manual) {
    g.tiles[j] = "I4";
    g.damage[keyOf(j, "I4")] = { hp: 0, mode: "pillaged" };
  }
  expect(luxury().map((x) => x.name)).toEqual(["Stock / Silk"]);
  n.stock.Silk = 0;
  expect(luxury()).toHaveLength(0);
  expect(
    result().sources.filter((s) => s.name === "Stock / Wine"),
  ).toHaveLength(1);
});
it("suspends trade food immediately and leaves stock untouched", () => {
  const { n, c, w, g, land } = setup(),
    dest = city(land[0], "Port"),
    u = unit("U5", c.at, b);
  n.cities.push(dest);
  n.units.push(u);
  n.stock.Silk = 1;
  for (const t of w.tiles) {
    t.terrain = "Grassland";
    t.relief = "Flatland";
  }
  expect(establish(w, g, b, 0, u, 0, dest.at)).toBe(true);
  const r = g.commerce.journeys[0];
  advance(w, g, b, r);
  const food = () => income(w, g, b, n, dest).y.Food;
  const before = food();
  manage(g, 0, r.id, "Suspend");
  expect(food()).toBeLessThan(before);
  expect(n.stock.Silk).toBe(1);
});
it("uses actual festival and religious tension once", () => {
  const { c, g, result } = setup(),
    a = town();
  g.spirit.cities[c.at] = a;
  const baseline = result().y.Happiness;
  a.festival = g.turn + 1;
  expect(result().y.Happiness).toBeCloseTo(baseline + 2);
  a.tension = 1;
  expect(result().y.Happiness).toBeCloseTo(baseline + 1);
});
it("retains valid tile locks before unlocked jobs on population loss", () => {
  const { c, g, build, land } = setup();
  c.pop = 2;
  build("D4");
  setWorker(c, land[1]);
  assign(c, b, "D4", 1, g);
  loseCitizen(c);
  expect(c.pins).toEqual([land[1]]);
  expect(c.specialists).toBe(0);
});
it("balances a large empire deterministically without modifying accumulated resources", () => {
  const w = generateWorld({
      ...defaults,
      width: 110,
      height: 78,
      seed: "Urban",
    }),
    g = start(w, b),
    n = g.nations[0];
  for (let i = 1; i <= 15; i++) {
    const c = city(i * 439, "City " + i);
    c.pop = 8;
    c.border = 100;
    c.built = ["B15", "B23", "B14"];
    n.cities.push(c);
  }
  const gold = n.gold;
  for (const c of n.cities) {
    prepareWorkers(w, g, b, n, c, true);
    const a = income(w, g, b, n, c);
    expect(a.staff.count + a.worked.length - 1 + a.unassigned).toBe(c.pop);
  }
  expect(n.gold).toBe(gold);
}, 15000);
