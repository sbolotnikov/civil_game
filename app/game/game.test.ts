import { readGame } from "./save";
import { it, expect } from "vitest";
import { defaults } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { standard as b, registry, apply, plan } from "./rules";
import {
  start,
  growth,
  enqueue,
  slots,
  reason,
  price,
  finish,
  income,
} from "./engine";
import { turn, convert, simulate, victory } from "./turn";
const w = generateWorld({ ...defaults, width: 50, height: 36 });
it("all trees have valid dependency paths", () => {
  expect(b.items.filter((a) => a.kind === "Tech")).toHaveLength(118);
  expect(b.items.filter((a) => a.kind === "Civic")).toHaveLength(58);
  for (const d of b.items) expect(plan(b, d.id, []).at(-1)).toBe(d.id);
  expect(() =>
    registry({
      ...b,
      items: b.items.map((a) =>
        a.id === "T01" ? { ...a, requires: ["T01"] } : a,
      ),
    }),
  ).toThrow();
});
it("queues once in order", () => {
  const n = start(w, b).nations[0];
  enqueue(b, n, "T07");
  enqueue(b, n, "T07");
  expect(n.queue.filter((x) => x === "T07")).toHaveLength(1);
  expect(n.queue.indexOf("T06")).toBeLessThan(n.queue.indexOf("T07"));
});
it("slots use wildcard and refuse excess", () => {
  const n = start(w, b).nations[0];
  expect(slots(b, n, ["P1", "P2"])[5]).toBe(0);
  expect(slots(b, n, ["P1", "P2", "P3"])[5]).toBe(-1);
});
it("conserves followers", () => {
  const c = start(w, b).nations[0].cities[0];
  convert(c, 1);
  convert(c, 0);
  expect(Object.values(c.followers).reduce((a, b) => a + b)).toBe(1);
});
it("checks requirements and rising costs", () => {
  const g = start(w, b),
    n = g.nations[0],
    c = n.cities[0];
  expect(reason(w, g, b, n, c, b.by.B33)).toBe("Writing");
  expect(price(w, g, b, n, b.by.U4)).toBe(90);
  finish(w, g, b, n, c, b.by.U4);
  expect(price(w, g, b, n, b.by.U4)).toBe(115);
});
it("resolves growth", () => {
  const g = start(w, b),
    c = g.nations[0].cities[0];
  expect(growth(b, 1)).toBe(25);
  c.food = 25;
  turn(w, g, b);
  expect(c.pop).toBe(2);
});
it("applies percentages after flat bonuses", () =>
  expect(
    apply(
      10,
      [
        { key: "Food", op: "%", value: 25 },
        { key: "Food", op: "+", value: 2 },
      ],
      [],
      1,
    ),
  ).toBe(15));
it("resumes deterministically", () => {
  const a = start(w, b);
  turn(w, a, b);
  const c = readGame(JSON.parse(JSON.stringify(a)), w, b);
  expect(() => readGame({ ...a, nations: [] }, w, b)).toThrow();
  turn(w, a, b);
  turn(w, c, b);
  expect(c).toEqual(a);
});
it("checks victory", () => {
  const g = start(w, b);
  g.turn = 500;
  expect(victory(g, b, g.nations[0])).toBe("Score");
});
it("runs a long simulation without touching the world", () => {
  const g = start(w, b);
  const r = simulate(w, g, b, 230);
  expect(r.rows.length).toBeGreaterThan(1);
  expect(g.turn).toBe(1);
  expect(
    income(w, g, b, g.nations[0], g.nations[0].cities[0]).y.Science,
  ).toBeGreaterThan(0);
}, 30000);
