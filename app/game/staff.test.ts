import { it, expect } from "vitest";
import { defaults } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { start, income, territory } from "./engine";
import { standard as b } from "./rules";
import { job, assign, automate, toggleWorker } from "./staff";
import { loseCitizen } from "./progression";
import { readGame } from "./save";
const w = generateWorld({ ...defaults, width: 50, height: 36, seed: "jobs" });
function setup() {
  const g = start(w, b),
    n = g.nations[0],
    c = n.cities[0];
  const [one, two] = territory(w, g, c).filter((j) => j !== c.at);
  c.pop = 4;
  c.built.push("D4", "D3", "B33");
  c.sites = { D4: one, D3: two };
  return { g, n, c, one, two };
}
it("produces distinct yields and enforces building slots and population", () => {
  const { g, n, c } = setup();
  c.focus = "Food";
  expect(assign(c, b, "D6", 1)).toBe(false);
  expect(job(c, b, "D4")?.limit).toBe(2);
  expect(assign(c, b, "D4", 1)).toBe(true);
  expect(assign(c, b, "D4", 1)).toBe(true);
  expect(assign(c, b, "D4", 1)).toBe(false);
  assign(c, b, "D3", 1);
  assign(c, b, "city", 1);
  expect(assign(c, b, "city", 1)).toBe(false);
  const result = income(w, g, b, n, c);
  expect(result.worked).toEqual([c.at]);
  expect(
    result.sources
      .filter((s) => s.name.includes("Specialists"))
      .map((s) => [s.m.key, s.m.value]),
  ).toEqual([
    ["Food", 3],
    ["Science", 6],
    ["Gold", 3],
  ]);
  const copy = readGame(g, w, b);
  expect(copy.nations[0].cities[0].staff).toEqual(c.staff);
  loseCitizen(c);
  loseCitizen(c);
  expect(c.staff).toEqual({ D4: 2 });
  expect(c.specialists).toBe(2);
});
it("shares workers with pins and resets jobs", () => {
  const { c, one, two } = setup();
  c.pop = 2;
  toggleWorker(c, one);
  toggleWorker(c, two);
  assign(c, b, "D3", 1);
  expect(c.manual).toEqual([two]);
  automate(c);
  expect(c).toMatchObject({ manual: [], specialists: 0, staff: {} });
});
it("keeps legacy specialists and rejects impossible assignments", () => {
  const { g, c } = setup();
  c.specialists = 2;
  const old = JSON.parse(JSON.stringify(g));
  delete old.nations[0].cities[0].staff;
  expect(job(readGame(old, w, b).nations[0].cities[0], b, "city")?.count).toBe(
    2,
  );
  c.staff.D3 = 2;
  expect(() => readGame(g, w, b)).toThrow();
});
