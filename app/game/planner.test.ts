import { expect, it } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { standard as b } from "./rules";
import { start, income, price, reason, contract, unit, slots } from "./engine";
import { readGame } from "./save";
import { turn } from "./turn";
import { assess, planTurn } from "./planner";
import {
  record,
  setRoute,
  firstContact,
  formal,
  relation,
  actionable,
  respond,
  diagnostics,
} from "./diplomacy";
import { create, pair, bonus, focuses, type Identity } from "./profile";
const w = generateWorld({ ...defaults, width: 50, height: 36 });
const x: Identity = {
  name: "Auriga",
  leader: "Iona",
  flag: "A",
  color: "#9900cc",
  primary: "science",
  secondary: "industry",
  style: "Cautious",
};
it("accepts all distinct pairs and rejects duplicate or invalid settings", () => {
  for (const primary of focuses)
    for (const secondary of focuses) {
      if (primary === secondary)
        expect(() => create("x", 0, { primary, secondary })).toThrow();
      else
        expect(create("x", 0, { primary, secondary })).toMatchObject({
          primary,
          secondary,
        });
    }
  expect(() => start(w, b, "Standard", -1, [{ ...x, name: " " }])).toThrow();
  expect(pair("a", 2)).toEqual(pair("a", 2));
  expect(new Set([0, 1, 2, 3].map((i) => pair("a", i).primary)).size).toBe(4);
});
it("applies actual modifiers and capped era steps to human and computer alike", () => {
  const g = start(w, b, "Standard", -1, [x, { ...x, name: "B" }], "Expert");
  for (const n of g.nations.slice(0, 2)) {
    const c = n.cities[0],
      before = income(w, g, b, n, c).y.Science,
      cost = price(w, g, b, n, b.by.D1);
    expect(bonus(n, "science", 0)).toBe(15);
    expect(bonus(n, "industry", 0)).toBe(5);
    expect(bonus(n, "industry", 50)).toBe(9);
    n.profile = create("test", 0, {
      primary: "expansion",
      secondary: "military",
    });
    expect(income(w, g, b, n, c).y.Science).toBeCloseTo(before / 1.15);
    expect(price(w, g, b, n, b.by.D1)).toBeGreaterThan(cost);
    expect(price(w, g, b, n, b.by.U4)).toBeLessThan(90);
    expect(price(w, g, b, n, b.by.U23)).toBeLessThan(b.by.U23.cost);
  }
});
it("preserves manual settings, personality, assignments and arbitrary valid queues", () => {
  const g = start(
    w,
    b,
    "Standard",
    -1,
    [x, { ...x, name: "B", style: "Bold" }],
    "Hard",
  );
  turn(w, g, b);
  const o = g.nations[1];
  expect(o.profile.behavior.aggression).toBe(80);
  expect(o.units[0].assignment).toBeDefined();
  const loaded = readGame(JSON.parse(JSON.stringify(g)), w, b);
  expect(loaded.nations[1].profile).toEqual(o.profile);
  expect(loaded.difficulty).toBe("Hard");
  expect(loaded.nations[1].units).toEqual(o.units);
  expect(loaded.diplomacy.factions).toEqual(g.diplomacy.factions);
  const old = JSON.parse(JSON.stringify(g));
  delete old.difficulty;
  for (const n of old.nations) delete n.profile;
  const one = readGame(old, w, b),
    two = readGame(old, w, b);
  expect(one).toEqual(two);
  expect(one.nations[1].cities).toEqual(o.cities);
  expect(one.nations[0].name).toBe("Auriga");
  expect(create("a", 1, x).behavior).not.toEqual(create("b", 1, x).behavior);
});
it("reacts to visible threats and returns to ordinary priorities after peace", () => {
  const g = start(w, b),
    [, n, o] = g.nations;
  firstContact(g, n.factionId, o.factionId, "intro");
  formal(g, o.factionId, n.factionId, "war");
  const tile = n.seen.find((j) => j !== n.cities[0].at)!;
  o.units = [unit("U23", tile, b)];
  expect(assess(w, g, b, n).danger.length).toBe(1);
  const saved = n.seen;
  n.seen = [];
  expect(assess(w, g, b, n).danger).toHaveLength(0);
  n.seen = saved;
  planTurn(w, g, b, n);
  expect(n.profile.objective).toBe("military");
  expect(n.profile.emergency).toBe("defense");
  formal(g, n.factionId, o.factionId, "peace");
  g.turn++;
  planTurn(w, g, b, n);
  expect(n.profile.emergency).not.toBe("defense");
});
it("rejects premature contracts, reconsiders resource-blocked builds and avoids double execution", () => {
  const g = start(w, b),
    n = g.nations[1],
    c = n.cities[0];
  expect(contract(w, g, b, c.at, "I1", n)).toBe(false);
  n.gold = 0;
  c.queue = ["U67"];
  n.queue = [];
  planTurn(w, g, b, n);
  expect(n.profile.emergency).toBe("budget");
  expect(c.queue).not.toContain("U67");
  if (c.queue[0]) expect(reason(w, g, b, n, c, b.by[c.queue[0]])).toBe("");
  expect(slots(b, n, n.cards)[5]).toBeGreaterThanOrEqual(0);
  expect(n.queue.length).toBe(3);
  const state = structuredClone(g);
  expect(planTurn(w, g, b, n)).toBeUndefined();
  expect(g).toEqual(state);
});
it("initiates AI-to-AI commerce and respects cooldowns", () => {
  const g = start(w, b),
    [, n, o] = g.nations;
  n.known.push("C9");
  o.known.push("C9");
  o.profile.behavior.trust = 90;
  firstContact(g, n.factionId, o.factionId, "intro");
  planTurn(w, g, b, n);
  expect(relation(g, n.factionId, o.factionId)?.route).toBe(true);
  g.turn++;
  planTurn(w, g, b, o);
  expect(g.diplomacy.intentions).toHaveLength(1);
});
it("requires player consent for a route and rejects replay", () => {
  const g = start(w, b),
    [n, o] = g.nations;
  n.known.push("C9");
  o.known.push("C9");
  firstContact(g, n.factionId, o.factionId, "intro");
  planTurn(w, g, b, o);
  expect(n.routes).toEqual([]);
  const id = actionable(g, n.factionId)[0].id;
  expect(respond(g, n.factionId, id, true)).toBe(true);
  expect(n.routes).toEqual([1]);
  expect(respond(g, n.factionId, id, true)).toBe(false);
});
it("replays autonomous development identically with legal construction and discovery", () => {
  function run() {
    const g = start(w, b);
    for (let i = 0; i < 35; i++) turn(w, g, b, true);
    return g;
  }
  const g = run();
  expect(g).toEqual(run());
  expect(diagnostics(g)).toEqual([]);
  expect(g.nations.some((n) => n.cities.length > 1)).toBe(true);
  expect(
    g.nations.some((n) => n.cities.some((c) => Object.keys(c.sites).length)),
  ).toBe(true);
  expect(
    g.nations.every(
      (n) =>
        n.known.length > 3 && n.seen.length > 40 && Number.isFinite(n.gold),
    ),
  ).toBe(true);
  expect(Object.keys(g.tiles).length).toBeGreaterThan(0);
}, 60000);

it("recognizes a discovered shortage and requests resources without moving stock", () => {
  const g = start(w, b),
    [, n, o] = g.nations;
  firstContact(g, n.factionId, o.factionId, "intro");
  n.ledger.short.Iron = 2;
  expect(assess(w, g, b, n).needs).not.toContain("Iron");
  n.known.push("T25", "C9");
  o.known.push("C9");
  o.stock.Iron = 7;
  expect(setRoute(g, n.factionId, o.factionId, true)).toBe(true);
  planTurn(w, g, b, n);
  expect(n.profile.needs).toContain("Iron");
  expect(n.profile.emergency).toBe("supplies");
  expect(g.diplomacy.intentions.at(-1)).toMatchObject({
    kind: "requestResources",
    terms: { resource: "Iron" },
    status: "pending",
  });
  expect(o.stock.Iron).toBe(7);
  expect(n.stock.Iron).toBeUndefined();
});
it("can declare war over grievances and then accept a justified peace", () => {
  const g = start(w, b),
    [, n, o] = g.nations;
  firstContact(g, n.factionId, o.factionId, "intro");
  record(g, o.factionId, n.factionId, "adjustment", {
    source: "dispute",
    delta: { grievances: 90, opinion: -90 },
  });
  n.profile.behavior.aggression = 90;
  planTurn(w, g, b, n);
  expect(n.war).toContain(2);
  expect(o.war).toContain(1);
  g.turn += 18;
  n.profile.behavior.flexibility = 90;
  planTurn(w, g, b, o);
  expect(relation(g, n.factionId, o.factionId)?.state).toBe("peace");
  expect(diagnostics(g)).toEqual([]);
});
it("keeps a plan until the review date unless conditions change", () => {
  const g = start(w, b),
    n = g.nations[1];
  planTurn(w, g, b, n);
  const { since, next, objective } = n.profile;
  g.turn++;
  planTurn(w, g, b, n);
  expect(n.profile).toMatchObject({ since, next, objective });
  g.turn++;
  n.gold = 0;
  planTurn(w, g, b, n);
  expect(n.profile.emergency).toBe("budget");
  expect(n.profile.objective).toBe("commerce");
});
