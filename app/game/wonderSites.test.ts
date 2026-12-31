import { pool } from "../engine/heritage";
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
  expect(wonderFits(w, t, near, "W14")).toBe(false);
  t.relief = "Mountain";
  expect(wonderFits(w, t, near, "W14")).toBe(true);
  t.features.push("Volcano");
  expect(wonderFits(w, t, near, "W14")).toBe(false);
  t.features = [];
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

import { getNeighbors } from "../engine/hex";
import { income } from "./engine";
import { mountainBenefits } from "./wonderEffects";
import { contributions } from "./WonderReport";
import { network } from "./transport";
import { recruit, activate, venues } from "./heritage";
it("builds on a summit, counts each district edge once across cities and follows ownership", () => {
  const { w, g, n, c, j } = setup(),
    d = b.by.W14;
  n.known.push(...d.requires);
  w.tiles[j].relief = "Mountain";
  expect(choices(w, g, c, d, b).some((x) => x.j === j)).toBe(true);
  c.plans.W14 = j;
  expect(finish(w, g, b, n, c, d)).toBe(true);
  expect(readGame(g, w, b).nations[0].cities[0].sites.W14).toBe(j);
  const rival = g.nations[1],
    second = rival.cities.shift()!;
  n.cities.push(second);
  const around = getNeighbors(w, w.tiles[second.at]);
  for (const k of around) w.tiles[k].relief = "Flatland";
  for (const [i, id] of ["D3", "D6", "D7", "D4"].entries()) {
    second.built.push(id);
    second.sites[id] = around[i];
    for (const k of getNeighbors(w, w.tiles[around[i]]))
      w.tiles[k].relief = "Flatland";
  }
  w.tiles[second.at].relief = "Mountain";
  expect(mountainBenefits(w, g, b, n, second).map((x) => x.value)).toEqual([
    1, 1, 1,
  ]);
  expect(
    income(w, g, b, n, second)
      .sources.filter((x) => x.name.startsWith(d.name))
      .map((x) => x.m.key),
  ).toEqual(["Gold", "Culture", "Production"]);
  g.damage[around[0] + ":D3"] = { hp: 10, mode: "damaged" };
  expect(mountainBenefits(w, g, b, n, second)).toHaveLength(2);
  g.damage[j + ":W14"] = { hp: 10, mode: "damaged" };
  expect(mountainBenefits(w, g, b, n, second)).toHaveLength(0);
  delete g.damage[j + ":W14"];
  rival.cities.push(n.cities.shift()!);
  expect(mountainBenefits(w, g, b, n, second)).toHaveLength(0);
  expect(
    income(w, g, b, rival, c).sources.some(
      (x) => x.name === d.name && x.m.key === "Production",
    ),
  ).toBe(true);
});
it("reports real Tourism for every wonder and extends range for the Canal", () => {
  const { w, g, n, c } = setup(),
    range = network(w, g, b, 0).range;
  for (const d of b.items.filter((x) => x.kind === "Wonder")) {
    c.built.push(d.id);
    const rows = contributions({ w, g, b, n, d }, c);
    expect(
      rows[0]?.changes.some((x) => x.includes("Tourism")),
      d.id,
    ).toBe(true);
    if (d.id === "W26") expect(network(w, g, b, 0).range).toBe(range + 5);
    c.built.pop();
  }
});
it("counts housed works in the active report without changing their ownership", () => {
  const { w, g, n, c } = setup(),
    d = b.by.W12;
  c.built.push(d.id);
  n.known.push("T118");
  g.heritage.pools[0] = pool();
  g.heritage.pools[0].points.Musician = 300;
  expect(venues(n, c).find((x) => x.id === d.id)?.capacity).toBe(2);
  expect(recruit(g, b, 0, "Musician0")).toBe(true);
  expect(activate(w, g, b, 0, "Musician0", c.at, d.id)).toBe(true);
  const report = contributions({ w, g, b, n, d }, c);
  expect(report[0].changes).toContain("+7 Culture");
  expect(g.heritage.works["Musician0-2"].owner).toBe(0);
});

it("relocates queued legacy hill sites while preserving work and completed sites", () => {
  const { w, g, n, c, j, land } = setup();
  n.known.push("T35");
  c.work = 44;
  c.queue = ["W14"];
  c.plans.W14 = j;
  w.tiles[j].relief = "Hills";
  w.tiles[land[1]].relief = "Mountain";
  const restored = readGame(g, w, b).nations[0].cities[0];
  expect(restored.plans.W14).toBe(land[1]);
  expect(restored.work).toBe(44);
  c.queue = [];
  c.plans = {};
  c.built.push("W14");
  c.sites.W14 = j;
  expect(readGame(g, w, b).nations[0].cities[0].sites.W14).toBe(j);
});
it("applies Railway Gold once at an earning domestic endpoint and stops on suspension", () => {
  const { w, g, n, c } = setup(),
    other = g.nations[1].cities[0];
  n.cities.push(other);
  c.built.push("W25");
  const gold = () =>
    contributions({ w, g, b, n, d: b.by.W25 }, c)[0].changes.filter((x) =>
      x.includes("Gold"),
    );
  expect(gold()).toEqual([]);
  g.commerce.journeys.push({
    id: 1,
    owner: 0,
    partner: 0,
    origin: c.at,
    end: other.at,
    path: [],
    back: false,
    status: "Outbound",
    reason: "",
    since: 1,
    last: 1,
    processed: 1,
    trips: 0,
    renew: false,
    recall: false,
    contract: 0,
    shipment: 0,
    safe: true,
    eta: 1,
    cost: 0,
    risk: 0,
    eff: 1,
    sea: 0,
    rail: 0,
    roads: 0,
    food: 0,
    production: 0,
    gold: 1,
    partnerGold: 0,
  });
  expect(gold()).toEqual(["+10 Gold"]);
  g.commerce.journeys[0].status = "Suspended";
  expect(gold()).toEqual([]);
});
