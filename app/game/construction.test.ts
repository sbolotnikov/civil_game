import { expect, it } from "vitest";
import { defaults } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { commodity, improvement } from "../engine/commodities";
import { standard as b, restoreRoster } from "./rules";
import {
  unit,
  start,
  territory,
  airbase,
  reason,
  refit,
  modernizeQueues,
} from "./engine";
import { extract } from "./economy";
import { previewBuild, build, assess, explore } from "./planner";
import { execute, unitOptions } from "./damage";
import { readGame } from "./save";
const map = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "Engineering",
});
function setup(id = "U7", resource = "") {
  const w = structuredClone(map),
    g = start(w, b),
    n = g.nations[0],
    c = n.cities[0],
    j = territory(w, g, c).find((k) => k !== c.at)!;
  Object.assign(w.tiles[j], {
    resource,
    terrain: "Grassland",
    relief: "Flatland",
    features: [],
    wonder: "",
  });
  n.seen.push(j);
  n.gold = 10000;
  const u = unit(id, j, b);
  n.units = [u];
  return { w, g, n, c, j, u };
}
for (const id of ["U3", "U7"])
  it.each([
    "Aluminum",
    "Lithium",
    "Copper",
    "Iron",
    "Niter",
    "Coal",
    "Oil",
    "Uranium",
    "Rubber",
    "Silicon",
    "Rare Earth Elements",
  ])(id + " develops %s once after discovery", (key) => {
    const { w, g, n, j, u } = setup(id, key),
      d = b.by[improvement(key)];
    n.known = [...d.requires];
    const tech = b.by[commodity(key)!.id].requires;
    if (tech.some((k) => !n.known.includes(k)))
      expect(build(w, g, b, n, u, d)).toBe(false);
    n.known.push(...tech);
    expect(previewBuild(w, g, b, n, u, d).reason).toBe("");
    expect(build(w, g, b, n, u, d)).toBe(true);
    expect(u.mp).toBe(id === "U7" ? 1 : 0);
    expect(extract(w, g, b, n, j)).toBeGreaterThan(0);
    expect(extract(w, g, b, n, j)).toBe(0);
    expect(extract(w, g, b, g.nations[1], j)).toBe(0);
  });
it("reserves rail and airstrips for engineers and tracks aircraft basing across saves", () => {
  const { w, g, n, j, u } = setup("U3");
  n.stock.Iron = 3;
  n.known = ["T61", "T71"];
  for (const id of ["I26", "A5"])
    expect(build(w, g, b, n, u, b.by[id])).toBe(false);
  u.id = "U7";
  n.known = ["T61"];
  expect(build(w, g, b, n, u, b.by.I26)).toBe(false);
  n.known.push("T71");
  expect(build(w, g, b, n, u, b.by.I26)).toBe(true);
  const plane = unit("U63", j, b);
  n.units.push(plane);
  const restored = readGame(JSON.parse(JSON.stringify(g)), w, b);
  expect(restored.nations[0].units[1].flight?.base).toBe(j);
  const key = j + ":I26";
  g.damage[key] = { hp: 0, mode: "pillaged" };
  expect(airbase(w, g, n, j)).toBe(false);
  u.id = "U3";
  u.mp = 3;
  expect(execute(w, g, b, n, u, key)).toBe(false);
  u.id = "U13";
  for (let i = 0; i < 8 && g.damage[key]; i++) {
    u.mp = 5;
    expect(execute(w, g, b, n, u, key)).toBe(true);
  }
  expect(airbase(w, g, n, j)).toBe(true);
});
it("scales construction and repair and keeps offshore requirements", () => {
  const { w, g, n, j, u } = setup("U13", "Oil");
  n.known = ["T69", "T13"];
  w.tiles[j].terrain = "Coast";
  expect(build(w, g, b, n, u, b.by.I14)).toBe(false);
  expect(build(w, g, b, n, u, b.by.I15)).toBe(false);
  n.known.push("T68");
  expect(build(w, g, b, n, u, b.by.I15)).toBe(true);
  expect(u.mp).toBe(3.5);
  expect(u.charges).toBe(9);
  g.damage[j + ":I15"] = { mode: "pillaged", hp: 0 };
  expect(
    ["U3", "U7", "U13"].map((id) => {
      u.id = id;
      const o = unitOptions(w, g, b, n, u)[0];
      expect(o.reason).toBe("");
      return o.power;
    }),
  ).toEqual([8, 12, 16]);
});
it("restores the construction chain, keeps old workers and upgrades in place", () => {
  const { w, g, n, c, u } = setup("U2");
  n.known = ["T02", "C7", "T34", "T103"];
  n.stock.Silicon = 10;
  n.stock["Rare Earth Elements"] = 10;
  u.xp = 12;
  c.queue = ["U2"];
  modernizeQueues(w, g, b, n);
  expect(c.queue).toEqual(["U13"]);
  expect(u.id).toBe("U2");
  for (const id of ["U3", "U7", "U13"]) {
    expect(reason(w, g, b, n, c, b.by[u.id])).toBeTruthy();
    expect(refit(w, g, b, n, c, u)).toBe(true);
    expect(u.id).toBe(id);
    expect(u.xp).toBe(12);
  }
  expect(u.charges).toBe(10);
  const old = restoreRoster({
    balance: b.balance,
    items: b.items
      .filter((d) => d.id !== "I26")
      .map((d) => (d.id === "U7" ? { ...d, upgrade: undefined } : d)),
  });
  expect(old.by.I26.name).toBe("Airstrip");
  expect(old.by.U7.upgrade).toBe("U13");
});
it("AI directs an engineer to extract strategic resources", () => {
  const { w, g, n, c, u, j } = setup("U7", "Lithium");
  n.known = ["T98", "T11"];
  c.manual = [j];
  const a = assess(w, g, b, n);
  expect(explore(w, g, b, n, u, a, new Set())).toBe(true);
  expect(g.tiles[j]).toBe("I3");
});
