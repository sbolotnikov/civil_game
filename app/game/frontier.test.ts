import { offers, settleCaptive } from "./captives";
import { it, expect } from "vitest";
import { defaults, water } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { getNeighbors } from "../engine/hex";
import { frontier } from "../engine/frontier";
import { start, unit, city, income } from "./engine";
import { standard as b } from "./rules";
import { turn, victory } from "./turn";
import { fight } from "./battle";
import { readGame } from "./save";
import {
  register,
  diagnostics,
  firstContact,
  formal,
  record,
  relation,
} from "./diplomacy";
import {
  campaignStart,
  spawn,
  placeable,
  coast,
  deal,
  actions,
  advanceCommunity,
  tier,
  minors,
  factionOf,
  capacityForWorld,
} from "./communities";
import { majorRelations, prepareMinor, raid } from "./frontierTurn";
import { partnership } from "./cooperation";
import R from "../../public/rules/frontier.json";
const w = generateWorld({ ...defaults, seed: "valley", width: 50, height: 36 });
function fixture(stage = 0) {
  const g = start(w, b),
    n = g.nations[0];
  g.frontier = frontier.parse({ late: false });
  const j = w.tiles.find(
    (t) =>
      placeable(w, g, t.id) &&
      !coast(w, t.id) &&
      getNeighbors(w, t).some((x) => placeable(w, g, x)),
  )!.id;
  const o = spawn(w, g, b, j, { type: "Agricultural", stage, name: "Cairn" })!,
    m = o.minor!,
    c = o.cities[0],
    a = n.factionId,
    z = o.factionId;
  n.gold = 500;
  n.seen.push(j);
  firstContact(g, a, z, "citySight");
  return { g, n, o, j, c, m, a, z, f: factionOf(g, o) };
}
it("seeds reproducible sparse sites, respects spacing, terrain and hard limits", () => {
  const g = campaignStart(w, b),
    again = campaignStart(w, b);
  expect(g).toEqual(again);
  expect(minors(g).length).toBeGreaterThan(0);
  expect(minors(g).length).toBeLessThanOrEqual(capacityForWorld(w, g));
  for (const o of minors(g)) expect(placeable(w, g, o.minor!.home)).toBe(false);
  expect(spawn(w, g, b, w.tiles.find(water)!.id)).toBeUndefined();
  expect(
    minors(
      campaignStart(w, b, "Standard", -1, undefined, "Normal", {
        density: "Disabled",
      }),
    ),
  ).toHaveLength(0);
  expect(
    minors(
      campaignStart(w, b, "Standard", -1, undefined, "Normal", { maximum: 1 }),
    ),
  ).toHaveLength(1);
  const h = start(w, b);
  h.frontier = frontier.parse({});
  const at = w.tiles.find((t) => placeable(w, h, t.id) && !coast(w, t.id))!.id;
  expect(
    spawn(w, h, b, at, { type: "Maritime", stage: 4, name: "Port" }),
  ).toBeUndefined();
  h.nations[0].known.push("T114");
  expect(factionOf(h, spawn(w, h, b, at)!).stage).toBe(2);
});
it("places a mature independent civilization directly and preserves it across round trips", () => {
  const { j } = fixture(),
    map = structuredClone(w);
  map.tiles[j].outpost = {
    type: "Merchant",
    stage: 4,
    name: "Dawnwatch",
    pop: 7,
    school: "Commercial",
  };
  const g = campaignStart(map, b),
    o = minors(g)[0];
  expect(o.name).toBe("Dawnwatch");
  expect(o.cities[0].pop).toBe(7);
  expect(victory(g, b, o)).toBe("");
  const save = readGame(JSON.parse(JSON.stringify(g)), map, b);
  expect(save.nations[4].minor).toEqual(o.minor);
  expect(diagnostics(save)).toEqual([]);
  const raw = JSON.parse(JSON.stringify(g));
  raw.nations[4].minor.home = 0;
  expect(() => readGame(raw, map, b)).toThrow();
  const old = JSON.parse(JSON.stringify(start(w, b)));
  delete old.frontier;
  expect(readGame(old, w, b).nations).toHaveLength(4);
});
it("maintains identity, food, contacts and memory throughout gated development", () => {
  const { g, n, o, m, f, a, z, c } = fixture(),
    guard = o.units[0];
  o.gold = 200;
  expect(deal(g, b, n, o, "gift")).toBe(true);
  const r = relation(g, a, z)!;
  m.progress = 100;
  advanceCommunity(g, o);
  expect(f.stage).toBe(0);
  c.pop = 6;
  c.built.push("B12", "D1");
  c.sites.D1 = getNeighbors(w, w.tiles[c.at])[0];
  g.frontier.evolution = "Disabled";
  advanceCommunity(g, o);
  expect(f.stage).toBe(0);
  g.frontier.evolution = "Balanced";
  for (let i = 1; i <= 4; i++) {
    g.turn += 35;
    m.progress = 100;
    advanceCommunity(g, o);
    expect(f.stage).toBe(i);
  }
  expect(f.id).toBe(z);
  expect(o.units[0]).toBe(guard);
  expect(f.history).toHaveLength(5);
  expect(relation(g, a, z)).toBe(r);
  expect(r.history.some((e) => e.context.action === "gift")).toBe(true);
  expect(
    income(w, g, b, o, c).sources.some((s) => s.name === "Fertile Valley"),
  ).toBe(true);
});
it("applies shortages, regression and the same population engine", () => {
  const { g, c, m, o } = fixture(1);
  c.pop = 4;
  c.food = -90;
  m.progress = 9;
  o.gold = -50;
  turn(w, g, b);
  expect(c.pop).toBe(3);
  expect(m.progress).toBeLessThan(9);
  prepareMinor(w, g, b, o);
  const snap = structuredClone(o);
  prepareMinor(w, g, b, o);
  expect(o).toEqual(snap);
});
it("blocks duplicate aid and transfers one paid existing mercenary", () => {
  const { g, n, o, j, c, m } = fixture(2);
  const total = o.gold + n.gold;
  expect(deal(g, b, n, o, "aid")).toBe(true);
  expect(deal(g, b, n, o, "gift")).toBe(false);
  expect(m.progress).toBe(4);
  expect(deal(g, b, n, o, "hire")).toBe(false);
  const guard = o.units[0];
  o.units.push(unit("U23", j, b));
  expect(deal(g, b, n, o, "hire")).toBe(true);
  expect(o.units).toHaveLength(1);
  expect(n.units).toContain(guard);
  expect(guard.mp).toBe(0);
  expect(deal(g, b, n, o, "hire")).toBe(false);
  expect(o.gold + n.gold).toBe(total);
  m.request = { kind: "Food", amount: 10, expires: g.turn + 1 };
  n.cities[0].food = 10;
  expect(deal(g, b, n, o, "quest")).toBe(true);
  expect(c.food).toBe(10);
  expect(deal(g, b, n, o, "quest")).toBe(false);
});
it("raids real undefended treasuries, honors paid peace and handles breach", () => {
  const { g, n, o, a, z, m } = fixture();
  const u = o.units[0],
    home = n.cities[0].at;
  o.seen.push(home);
  u.at = getNeighbors(w, w.tiles[home])[0];
  formal(g, z, a, "war");
  expect(raid(w, g, b, o, u, n)).toBe(false);
  n.units = [];
  const total = o.gold + n.gold;
  expect(raid(w, g, b, o, u, n)).toBe(true);
  u.mp = 2;
  expect(raid(w, g, b, o, u, n)).toBe(false);
  expect(deal(g, b, n, o, "tribute")).toBe(true);
  expect(relation(g, a, z)?.state).toBe("peace");
  expect(m.tribute[a]).toBe(g.turn + R.duration);
  expect(o.gold + n.gold).toBe(total);
  formal(g, a, z, "war");
  expect(m.tribute[a]).toBeUndefined();
  expect(
    relation(g, a, z)?.history.some((e) => e.context.action === "Broke pact"),
  ).toBe(true);
});
it("awards nonexclusive partnership benefits and requires consent to integrate", () => {
  const { g, n, o, c, m, a, z } = fixture(4);
  record(g, a, z, "adjustment", {
    source: "trust",
    delta: { influence: 100, trust: 55, opinion: 60 },
  });
  expect(tier(g, n, o)).toBe("Preferred partner");
  expect(partnership(g, n, o)).toBe(1);
  expect(
    income(w, g, b, n, n.cities[0]).sources.some((x) =>
      x.name.includes("Fertile Valley"),
    ),
  ).toBe(true);
  expect(actions(g, b, n, o)).not.toContain("integrate");
  g.turn = 30;
  n.cities.push(city(n.seen[1], "Vale"));
  m.independence = 90;
  o.gold = 180;
  expect(deal(g, b, n, o, "integrate")).toBe(false);
  g.frontier.independence = "Willing";
  expect(deal(g, b, n, o, "integrate")).toBe(true);
  expect(n.cities).toContain(c);
  expect(o.cities).toHaveLength(0);
  expect(diagnostics(g)).toEqual([]);
});
it("clears a camp, annexes a city and restores the original faction", () => {
  for (const stage of [0, 4]) {
    const { g, n, o, c, j, a, z, f } = fixture(stage);
    o.units = [];
    const u = n.units[1];
    u.at = getNeighbors(w, w.tiles[j]).find((x) =>
      placeable(w, start(w, b), x),
    )!;
    formal(g, a, z, "war");
    expect(fight(w, g, b, n, u, j, true)).toBe(true);
    expect(f.status).toBe("eliminated");
    expect(n.cities.includes(c)).toBe(stage === 4);
    expect(deal(g, b, n, o, "liberate")).toBe(stage === 4);
    if (stage) {
      expect(f.status).toBe("active");
      expect(o.cities[0]).toBe(c);
      expect(relation(g, a, z)?.state).toBe("peace");
      expect(readGame(g, w, b).nations[4].factionId).toBe(z);
    }
    expect(diagnostics(g)).toEqual([]);
  }
});
it("allows another major to compete for a request and prevents duplicate rewards", () => {
  const { g, o, n, m, z } = fixture(4),
    ai = g.nations[1];
  firstContact(g, ai.factionId, z, "intro");
  ai.gold = 300;
  m.request = { kind: "Gold", amount: 30, expires: 10 };
  majorRelations(g, b, ai);
  expect(m.request.completed).toBe(ai.factionId);
  expect(deal(g, b, n, o, "quest")).toBe(false);
});
it("funds recruitment and infrastructure over real turns and caps population of factions", () => {
  const g = campaignStart(w, b, "Standard", -1, undefined, "Normal", {
    maximum: 3,
    mature: 1,
    evolution: "Rapid",
    aggression: "Peaceful",
  });
  for (let i = 0; i < 65 && !g.winner; i++) turn(w, g, b, true);
  expect(minors(g).length).toBeLessThanOrEqual(3);
  expect(
    minors(g).some((o) => o.cities[0].built.length > 0 && o.units.length >= 2),
  ).toBe(true);
  expect(
    minors(g).filter((o) => factionOf(g, o).stage === 4).length,
  ).toBeLessThanOrEqual(1);
  expect(diagnostics(readGame(g, w, b))).toEqual([]);
}, 60000);

it("binds legacy sites once and keeps contacts, stock and troops", () => {
  const g = start(w, b),
    at = fixture().j;
  register(g, {
    id: "oldCamp",
    kind: "camp",
    name: "Old",
    color: "#bb8833",
    flag: "O",
    created: 1,
    units: [unit("U23", at, b)],
    territory: [at],
    stock: { Iron: 3 },
  });
  firstContact(g, g.nations[0].factionId, "oldCamp", "citySight");
  const h = readGame(readGame(g, w, b), w, b),
    o = minors(h)[0];
  expect(minors(h)).toHaveLength(1);
  expect(o.stock.Iron).toBe(3);
  expect(o.units).toHaveLength(1);
  expect(o.factionId).toBe("oldCamp");
  expect(relation(h, h.nations[0].factionId, "oldCamp")).toBeDefined();
});

it("assigns one first-contact envoy even when another major arrives later", () => {
  const { g, a, z } = fixture(4);
  expect(g.heritage.discoveries["state:" + z]?.by).toBe(a);
  expect(relation(g, a, z)?.views[z].influence).toBeGreaterThanOrEqual(18);
  const rival = g.nations[1].factionId;
  firstContact(g, rival, z, "citySight");
  expect(relation(g, rival, z)?.views[z].influence).toBeLessThan(18);
  expect(g.heritage.discoveries["state:" + z].by).toBe(a);
});

it("accepts a funded city-state ransom and transfers the prisoner to its city", () => {
  const { g, n, o, c } = fixture(4);
  o.gold = 30;
  const worker = unit("U2", n.cities[0].at, b);
  worker.mp = 0;
  const p = { from: 1, unit: worker, turn: g.turn };
  n.captives.push(p);
  const i = g.nations.indexOf(o);
  expect(offers(w, g, b, n, p).some((a) => a.i === i)).toBe(true);
  o.gold = 0;
  expect(settleCaptive(w, g, b, n, p, i)).toBe(false);
  o.gold = 30;
  expect(settleCaptive(w, g, b, n, p, i)).toBe(true);
  expect(o.units).toContain(worker);
  expect(worker.at).toBe(c.at);
  expect(n.gold + o.gold).toBe(530);
});
