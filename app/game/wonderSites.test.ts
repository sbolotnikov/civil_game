import { expect, it } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { standard as b } from "./rules";
import {
  choices,
  reason,
  issue,
  finish,
  start,
  territory,
  districtCount,
} from "./engine";
import { readGame } from "./save";
import { sources, views } from "./architecture";
import { defaults as layers } from "./Layers";
import rules from "../../public/rules/wonderSites.json";
import { wonderFits } from "./wonderSites";
const base = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "Stone",
});
function setup() {
  const w = structuredClone(base),
    g = start(w, b),
    n = g.nations[0],
    c = n.cities[0];
  c.border = 250;
  n.known.push("T15", "T18", "T12", "T40");
  const land = territory(w, g, c).filter((j) => j !== c.at);
  for (const j of land)
    Object.assign(w.tiles[j], {
      terrain: "Grassland",
      relief: "Flatland",
      resource: "",
      wonder: "",
      edges: {},
      features: [],
    });
  return { w, g, n, c, land, j: land[0] };
}
it("gives every wonder a terrain rule and enforces coast, upland and river conditions", () => {
  expect(Object.keys(rules).sort()).toEqual(
    b.items
      .filter((d) => d.kind === "Wonder")
      .map((d) => d.id)
      .sort(),
  );
  const { w, j, land } = setup(),
    t = w.tiles[j],
    near = [w.tiles[land[1]]];
  expect(wonderFits(w, t, near, "W6")).toBe(false);
  Object.assign(t, { terrain: "Coast" });
  expect(wonderFits(w, t, near, "W6")).toBe(true);
  Object.assign(t, { terrain: "Grassland", relief: "Hills", edges: {} });
  Object.assign(near[0], { relief: "Mountain" });
  expect(wonderFits(w, t, near, "W14")).toBe(true);
  Object.assign(t, { relief: "Flatland" });
  expect(wonderFits(w, t, near, "W14")).toBe(false);
  for (const tile of w.tiles) tile.edges = {};
  expect(wonderFits(w, t, near, "W3")).toBe(false);
  t.edges[0] = { flow: 1, name: "River", kind: "River", reverse: false };
  expect(wonderFits(w, t, near, "W3")).toBe(true);
});
it("blocks missing terrain and revalidates the chosen site before paying out", () => {
  const { w, g, n, c, j } = setup(),
    d = b.by.W2;
  expect(reason(w, g, b, n, c, d)).toContain("desert");
  expect(finish(w, g, b, n, c, d)).toBe(false);
  w.tiles[j].terrain = "Desert";
  expect(choices(w, g, c, d, b).map((s) => s.j)).toEqual([j]);
  c.queue = ["W2"];
  expect(readGame(g, w, b).nations[0].cities[0].plans.W2).toBe(j);
  c.plans.W2 = j;
  c.queue = ["W2"];
  expect(issue(w, g, c, b.by.D2, j, undefined, b)).toBeTruthy();
  expect(views(w, g, b).get(j)?.building).toBe("W2");
  w.tiles[j].resource = "Gold";
  expect(finish(w, g, b, n, c, d)).toBe(false);
  w.tiles[j].resource = "";
  w.tiles[j].terrain = "Grassland";
  expect(finish(w, g, b, n, c, d)).toBe(false);
  expect(c.built).not.toContain("W2");
});
it("persists a chosen wonder tile, frees losing reservations and preserves district capacity", () => {
  const { w, g, n, c, land } = setup(),
    d = b.by.W1,
    j = land.at(-1)!;
  const rival = g.nations[1].cities[0];
  rival.queue = ["W1"];
  rival.plans.W1 = land[1];
  c.plans.W1 = j;
  c.queue = ["W1"];
  expect(finish(w, g, b, n, c, d)).toBe(true);
  c.queue = [];
  expect(rival.queue).toEqual([]);
  expect(rival.plans).toEqual({});
  const copy = readGame(g, w, b),
    city = copy.nations[0].cities[0];
  expect(city.sites.W1).toBe(j);
  expect(districtCount(city.sites)).toBe(0);
  expect(issue(w, copy, city, b.by.D1, j, undefined, b)).toBeTruthy();
  expect(reason(w, copy, b, copy.nations[0], city, d)).toBeTruthy();
  const index = views(w, copy, b);
  expect(index.get(city.at)?.landmarks).not.toContain("W1");
  expect(sources(index.get(j)!, layers)[0]).toContain("stonehenge.svg");
});
