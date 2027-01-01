import { it, expect } from "vitest";
import { axial, pixel } from "../engine/hex";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import {
  miniPoint,
  miniWindows,
  miniSize,
  miniPan,
  paintMini,
} from "../minimap";
import { control, political, flag } from "./mapIntel";
import { start } from "./engine";
import { standard as b } from "./rules";
import { views } from "./architecture";
import { exploredWorld } from "./progression";
const w = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "Compass",
});
it("projects staggered rows and splits the viewport at a wrapped edge", () => {
  const size = miniSize(w);
  for (const r of [0, 3, 5, 35]) {
    const t = axial(17, r),
      p = miniPoint(t),
      center = miniPan(w, p.x / size.width, p.y / size.height);
    expect(center.x).toBeCloseTo(pixel(t).x);
    expect(center.y).toBeCloseTo(pixel(t).y);
  }
  for (const wrapX of [true, false]) {
    const windows = miniWindows({ ...w, wrapX }, { x: 0, y: 10 }, 10, 8);
    expect(windows.length).toBe(wrapX ? 2 : 1);
    if (wrapX)
      expect(
        miniWindows(
          { ...w, wrapX },
          { x: -w.width * Math.sqrt(3), y: 10 },
          10,
          8,
        ),
      ).toEqual(windows);
  }
});
it("reports claims and changes owner without exposing unsighted rivals", () => {
  const world = structuredClone(w),
    g = start(world, b),
    [n, r] = g.nations;
  g.nations = [n, r];
  const a = 510,
    j = a + 1,
    k = a + 2;
  for (const i of [a, j, k, 702]) world.tiles[i].relief = "Flatland";
  n.cities[0].at = a;
  r.cities[0].at = k;
  const visible = new Set([a, j, k, 702]);
  expect(control(world, g, a, visible).status).toBe("Friendly");
  expect(control(world, g, j, visible).status).toBe("Contested");
  expect(control(world, g, k, visible).status).toBe("Foreign");
  expect(control(world, g, 702, visible).status).toBe("Unclaimed");
  const data = () => political(world, g, visible, views(world, g, b, visible));
  expect(data().land.get(k)?.color).toBe(flag(g, r));
  visible.delete(k);
  g.observed = {};
  expect(control(world, g, k, visible).row).toBeUndefined();
  expect(data().land.has(k)).toBe(false);
  expect(data().cities.has(k)).toBe(false);
  n.cities.push(r.cities.shift()!);
  expect(data().land.get(k)?.color).toBe(flag(g, n));
  expect(control(world, g, k, visible).status).toBe("Friendly");
});
it("keeps technology-gated deposits off the map and limits terrain drawing to explored cells", () => {
  const world = structuredClone(w),
    n = start(world, b).nations[0];
  world.tiles[11].resource = "Iron";
  n.known = [];
  expect(exploredWorld(world, b, n).tiles[11].resource).toBe("");
  const iron = b.items.find((x) => x.kind === "Supply" && x.name === "Iron")!;
  n.known.push(...iron.requires);
  expect(exploredWorld(world, b, n).tiles[11].resource).toBe("Iron");
  let fills = 0;
  const ctx = {
    fillRect() {},
    beginPath() {},
    lineTo() {},
    closePath() {},
    fill() {
      fills++;
    },
  };
  const canvas = { getContext: () => ctx } as unknown as HTMLCanvasElement;
  const large = {
    ...world,
    width: 400,
    height: 250,
    tiles: Array.from({ length: 100000 }, (_, id) => ({
      ...world.tiles[0],
      id,
      ...axial(id % 400, Math.floor(id / 400)),
    })),
  };
  paintMini(canvas, large, new Set([11, 23]));
  expect(fills).toBe(2);
  paintMini(canvas, large);
  expect(fills).toBe(100002);
  for (let i = 0; i < 1000; i++)
    miniWindows(large, { x: i, y: i % 250 }, 32, 16);
  expect(fills).toBe(100002);
});
