import { it, expect } from "vitest";
import { createDefinition, footprint, rotate } from "./catalog";
import {
  defaults,
  deserializeWorld,
  parseSettings,
  serializeWorld,
} from "./model";
import { generateWorld, regenerateRegion } from "./generate";
import { enclosure, pastePlan } from "./selection";
import { dirs, index } from "./hex";
import { network } from "./analysis";
import { Editor, set } from "../editor";
const s = { ...defaults, width: 32, height: 20, wonderCount: 0 };
it("migrates missing v1 settings", () => {
  const w = generateWorld(s);
  const old = JSON.parse(serializeWorld(w));
  delete old.radius;
  delete old.custom;
  expect(deserializeWorld(JSON.stringify(old))).toEqual(w);
  expect(() => parseSettings({ ...w, width: -1 })).toThrow();
});
it("moves and deletes a rotated multi-hex wonder as one object", () => {
  const d = createDefinition("Reef", "Wonder");
  d.terrain = ["Ocean"];
  d.minTemp = -80;
  d.footprint.push({ q: 1, r: 0 });
  const w = generateWorld({ ...s, custom: [d], template: 19 });
  expect(rotate({ q: 1, r: 0 }, 1, false)).toEqual({ q: 0, r: 1 });
  const e = new Editor(w);
  set({ tool: "Wonder", item: "Reef", turn: 1, mirror: false });
  e.paint(w.tiles[33], 0, false);
  e.commit();
  expect(w.tiles.filter((t) => t.wonder)).toHaveLength(2);
  e.paint(w.tiles[100], 0, false);
  e.commit();
  expect(w.tiles[33].wonder).toBe("");
  const group = footprint(w, w.tiles[100], d, 1);
  expect(group.ids.every((i) => w.tiles[i].wonder === "Reef")).toBe(true);
  set({ tool: "Eraser", item: "Wonder", radius: 0 });
  e.paint(w.tiles[100], 0, false);
  e.commit();
  expect(w.tiles.filter((t) => t.wonder)).toHaveLength(0);
  e.history(true);
  expect(w.tiles.filter((t) => t.wonder)).toHaveLength(2);
});
it("limits region patches and respects locked values", () => {
  const a = generateWorld(s),
    b = generateWorld({ ...s, heat: 85 });
  a.tiles[1].locks = ["Climate"];
  const p = regenerateRegion(a, b, ["Climate"], new Set([0, 1]));
  expect(p[1]).toEqual(a.tiles[1]);
  expect(p[0].temperature).toBe(b.tiles[0].temperature);
  expect(p).toHaveLength(2);
});
it("maps a height field and selects across the seam", () => {
  const h = new Float32Array(640).fill(-0.6);
  h[80] = 0.9;
  const w = generateWorld(s, undefined, undefined, false, h);
  expect(w.tiles[80].relief).toBe("Mountains");
  const ids = enclosure(w, [w.tiles[31], w.tiles[65]], true);
  expect(ids).toContain(32);
  expect(
    pastePlan(w, [w.tiles[31], w.tiles[0]], w.tiles[5], 0, false)[1].target.id,
  ).toBe(6);
});
it("detects a directed river cycle", () => {
  const w = generateWorld({ ...s, rivers: 0 });
  const t = w.tiles[100];
  dirs.forEach(([q, r], d) => {
    const a = d < 3 ? t : w.tiles[index(w, { q: t.q + q, r: t.r + r })];
    a.edges[d % 3] = { kind: "River", flow: 1, reverse: d >= 3, name: "" };
  });
  expect(network(w).issues.some((a) => a.message === "River loop")).toBe(true);
});
