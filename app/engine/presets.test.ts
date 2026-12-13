import { it, expect } from "vitest";
import { defaults, peak } from "./model";
import { generateWorld } from "./generate";
const base = { ...defaults, width: 60, height: 38 };
it("keeps resources off for all starting modes, including multiplayer", () => {
  for (const balance of ["Balanced", "Legendary", "Competitive"]) {
    const w = generateWorld({
      ...base,
      template: 17,
      essential: true,
      balance,
      abundance: 0,
      wonderCount: 0,
    });
    expect(w.tiles.some((t) => t.resource || t.wonder)).toBe(false);
  }
});
it("quick climate and terrain change the requested geography", () => {
  const dry = generateWorld({
    ...base,
    rain: 31,
    humidity: 34,
    rivers: 33,
    lakes: 8,
  });
  const wet = generateWorld({
    ...base,
    rain: 78,
    humidity: 65,
    rivers: 95,
    lakes: 62,
  });
  expect(dry.tiles.reduce((a, t) => a + t.moisture, 0)).toBeLessThan(
    wet.tiles.reduce((a, t) => a + t.moisture, 0),
  );
  const mountains = generateWorld({
    ...base,
    mountains: 65,
    hills: 55,
    activity: 72,
    plains: 46,
  });
  const plains = generateWorld({
    ...base,
    mountains: 6,
    hills: 10,
    activity: 24,
    plains: 90,
  });
  expect(mountains.tiles.filter(peak).length).toBeGreaterThan(
    plains.tiles.filter(peak).length,
  );
  expect(
    plains.tiles.filter((t) => t.terrain === "Plains").length,
  ).toBeGreaterThan(
    mountains.tiles.filter((t) => t.terrain === "Plains").length,
  );
});
it("places a requested count of distinct wonders when sites exist", () => {
  const w = generateWorld({ ...base, wonderCount: 18, spacing: 3 });
  expect(new Set(w.tiles.map((t) => t.wonder).filter(Boolean)).size).toBe(18);
});
