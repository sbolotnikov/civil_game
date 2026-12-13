import { it, expect } from "vitest";
import {
  defaults,
  deserializeWorld,
  serializeWorld,
  suitable,
  validateWorld,
  water,
} from "./model";
import { generateWorld, regenerateLayer } from "./generate";
import {
  axial,
  index,
  fromPixel,
  pixel,
  getNeighbors,
  getTilesInRadius,
  line,
  getHexDistance,
  findPath,
} from "./hex";
import { vertex } from "./drain";
import { Editor } from "../editor";
const s = { ...defaults, width: 44, height: 28 };
const w = generateWorld(s);
it("round trips pointy coordinates", () => {
  for (const t of w.tiles) {
    const { x, y } = pixel(t);
    expect(index(w, fromPixel(x, y))).toBe(t.id);
  }
});
it("wraps only horizontally", () => {
  const a = axial(0, 8),
    b = axial(43, 8);
  expect(getHexDistance(w, a, b)).toBe(1);
  expect(getNeighbors(w, a)).toContain(index(w, b));
  expect(getNeighbors({ ...w, wrapX: false }, a)).toHaveLength(3);
  expect(index(w, axial(3, -1))).toBe(-1);
  expect(getTilesInRadius(w, a, 3, true)).toHaveLength(18);
  expect(findPath(w, index(w, a), index(w, b))).toEqual(line(w, a, b));
});
it("reproduces identical worlds", () => {
  expect(generateWorld(s)).toEqual(w);
  expect(generateWorld({ ...s, seed: "different" }).tiles).not.toEqual(w.tiles);
});
it("routes rivers along connected edges without loops", () => {
  const next = new Map<number, number>(),
    sea = new Set<number>();
  for (const t of w.tiles) {
    if (water(t)) for (let d = 0; d < 6; d++) sea.add(vertex(w, t, d));
    for (const [d, e] of Object.entries(t.edges)) {
      const a = vertex(w, t, +d),
        b = vertex(w, t, +d + 1);
      next.set(e.reverse ? b : a, e.reverse ? a : b);
    }
  }
  expect(next.size).toBeGreaterThan(0);
  for (let a of next.keys()) {
    const seen = new Set();
    while (next.has(a)) {
      expect(seen.has(a)).toBe(false);
      seen.add(a);
      a = next.get(a)!;
    }
    expect(sea.has(a)).toBe(true);
  }
});
it("places compatible resources and distinct wonders", () => {
  expect(w.tiles.some((t) => t.resource)).toBe(true);
  expect(w.tiles.every((t) => suitable(t, t.resource))).toBe(true);
  const names = w.tiles.map((t) => t.wonder).filter(Boolean);
  expect(new Set(names).size).toBe(s.wonderCount);
  expect(validateWorld(w)).toEqual([]);
});
it("spaces starts", () => {
  const a = w.tiles.filter((t) => t.start);
  expect(a.length).toBe(s.civs + s.towns);
  for (const t of a)
    for (const b of a)
      if (t !== b) expect(getHexDistance(w, t, b)).toBeGreaterThanOrEqual(3);
});
it("serializes and rejects bad data", () => {
  expect(deserializeWorld(serializeWorld(w))).toEqual(w);
  expect(() => deserializeWorld("{}")).toThrow();
});
it("undo, redo and locks", () => {
  const e = new Editor(structuredClone(w));
  e.update(e.w.tiles[0], { name: "A", locks: ["Climate"] });
  e.commit();
  e.history(true);
  expect(e.w.tiles[0].name).toBe("");
  e.history(false);
  expect(e.w.tiles[0].name).toBe("A");
  expect(
    regenerateLayer(e.w, generateWorld({ ...s, heat: 0 }), "Climate")[0]
      .temperature,
  ).toBe(w.tiles[0].temperature);
});
it.each([
  [160, 100],
  [320, 200],
])("generates %i x %i", (width, height) => {
  const a = performance.now();
  const result = generateWorld({ ...defaults, width, height });
  console.log(width, Math.round(performance.now() - a), "ms");
  expect(result.tiles.length).toBe(width * height);
});
