import { it, expect, afterEach } from "vitest";
import { catalog, meets, resourceIssue } from "./catalog";
import { generateWorld, regenerateRegion } from "./generate";
import {
  defaults,
  placeResource,
  suitable,
  validateWorld,
  Tile,
} from "./model";
import { Editor, set } from "../editor";
import { templates } from "./data";
const settings = {
  ...defaults,
  width: 32,
  height: 20,
  civs: 0,
  towns: 0,
  wonderCount: 0,
};
const w = generateWorld(settings);
function field(patch: Partial<Tile> = {}): Tile {
  return {
    ...w.tiles[0],
    terrain: "Grassland",
    temperature: 20,
    moisture: 60,
    features: [],
    relief: "Flatland",
    biome: "Temperate Forest",
    resource: "",
    ...patch,
  };
}
afterEach(() => set({ sandbox: false }));
it("keeps edible and agricultural resources out of snow, including warm painted snow", () => {
  for (const temperature of [-12, 20]) {
    const snow = field({ terrain: "Snow", temperature, features: ["Woods"] });
    for (const name of [
      "Cotton",
      "Truffles",
      "Wheat",
      "Potatoes",
      "Bananas",
      "Grapes",
      "Rice",
      "Timber",
      "Cocoa",
      "Cattle",
      "Elephants",
      "Honey",
      "Sugar",
      "Wine",
      "Tea",
      "Spices",
    ]) {
      expect(suitable(snow, name), name).toBe(false);
      expect(placeResource(snow, name), name).toBe(false);
    }
    expect(placeResource(snow, "Iron")).toBe(true);
  }
  expect(
    placeResource(field({ terrain: "Tundra", temperature: -7 }), "Reindeer"),
  ).toBe(true);
});
it("distinguishes warm open fields and temperate woodland", () => {
  const cotton = field(),
    trees = field({ terrain: "Plains", features: ["Woods"] });
  expect(placeResource(cotton, "Cotton")).toBe(true);
  expect(placeResource(cotton, "Truffles")).toBe(false);
  expect(placeResource(trees, "Cotton")).toBe(false);
  expect(placeResource(trees, "Truffles")).toBe(true);
  expect(suitable(field({ temperature: 5 }), "Cotton")).toBe(false);
  expect(suitable(field({ moisture: 8 }), "Cotton")).toBe(false);
  expect(
    suitable(field({ features: ["Woods"], temperature: -10 }), "Truffles"),
  ).toBe(false);
  expect(suitable(field({ terrain: "Lake" }), "Whales")).toBe(false);
  expect(suitable(field({ terrain: "Ocean" }), "Whales")).toBe(true);
});
it("enforces the same constraints for the inspector, paint, undo and locked layers", () => {
  const ed = new Editor(structuredClone(w));
  ed.w.tiles[0] = field({ terrain: "Snow" });
  set({
    sandbox: false,
    tool: "Resource",
    item: "Cotton",
    radius: 0,
    strength: 100,
  });
  ed.paint(ed.w.tiles[0], 0, false);
  expect(ed.w.tiles[0].resource).toBe("");
  ed.update(ed.w.tiles[0], { resource: "Truffles" });
  expect(ed.w.tiles[0].resource).toBe("");
  ed.w.tiles[0] = field({ resource: "Cotton" });
  ed.update(ed.w.tiles[0], { terrain: "Snow" });
  ed.commit();
  expect(ed.w.tiles[0].resource).toBe("");
  ed.history(true);
  expect(ed.w.tiles[0].resource).toBe("Cotton");
  ed.w.tiles[0] = field({ resource: "Truffles", features: ["Woods"] });
  ed.update(ed.w.tiles[0], { features: [] });
  expect(ed.w.tiles[0].resource).toBe("");
  ed.w.tiles[0] = field({ resource: "Cotton", locks: ["Resources"] });
  ed.update(ed.w.tiles[0], { temperature: -1 });
  expect(ed.w.tiles[0].temperature).toBe(20);
});
it("flags legacy or sandbox resources and reconciles partial regeneration", () => {
  const old = structuredClone(w),
    next = structuredClone(w);
  old.tiles[0] = field({ resource: "Cotton" });
  next.tiles[0] = field({ terrain: "Snow", resource: "Cotton" });
  expect(
    validateWorld(next).some((a) => a.id === 0 && a.message.includes("Cotton")),
  ).toBe(true);
  expect(regenerateRegion(old, next, ["Geography"])[0].resource).toBe("");
  old.tiles[0].locks = ["Resources"];
  expect(regenerateRegion(old, next, ["Geography"])[0].terrain).toBe(
    "Grassland",
  );
  const d = catalog.find((a) => a.name === "Cotton")!;
  expect(meets(next.tiles[0], { ...d, terrain: ["Snow"] })).toBe(false);
});
it("checks every resource across all map templates, including special starts", () => {
  for (let template = 0; template < templates.length; template++) {
    const map = generateWorld({
      ...settings,
      template,
      seed: "snow-" + template,
      abundance: 100,
      civs: 5,
      essential: true,
      balance: "Legendary",
    });
    const bad = map.tiles.filter((t) => resourceIssue(map, t));
    expect(bad, templates[template]).toHaveLength(0);
  }
});
