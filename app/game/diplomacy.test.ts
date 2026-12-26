import { it, expect } from "vitest";
import { defaults } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import { generateWorld } from "../engine/generate";
import { start, move, unit } from "./engine";
import { standard as b } from "./rules";
import { readGame } from "./save";
import { stages, treaty } from "./factions";
import {
  diplomaticView,
  discover,
  crossing,
  economicDisclosure,
  sharedAccess,
} from "./contacts";
import {
  register,
  updateFaction,
  firstContact,
  known,
  formal,
  relation,
  attitude,
  record,
  develop,
  deactivate,
  capabilities,
  diagnostics,
  tickDiplomacy,
  validTreaty,
  propose,
  setRoute,
} from "./diplomacy";
const w = generateWorld({ ...defaults, width: 50, height: 36 });
function setup() {
  const g = start(w, b),
    [n, o, p] = g.nations;
  return { g, n, o, p, a: n.factionId, z: o.factionId, d: p.factionId };
}
const camp = {
  id: "river",
  kind: "camp",
  name: "River",
  flag: "R",
  created: 1,
  color: "#445566",
} as const;
it("retains assets, identity and memories through development and integration", () => {
  const { g, a, n } = setup(),
    f = register(g, { ...camp, units: [unit("U23", n.cities[0].at, b)] });
  expect(() => register(g, camp)).toThrow();
  expect(capabilities(g, f.id).has("cities")).toBe(false);
  expect(firstContact(g, a, f.id, "intro")).toBe(true);
  expect(develop(g, f.id, "cityState")).toBe(false);
  for (const stage of stages.slice(1))
    expect(develop(g, f.id, stage)).toBe(true);
  expect(capabilities(g, f.id).has("cities")).toBe(true);
  expect(
    updateFaction(g, f.id, { leader: "River chief", blocked: ["trade"] }),
  ).toBe(true);
  expect(capabilities(g, f.id).has("trade")).toBe(false);
  expect(deactivate(g, f.id, "eliminated")).toBe(false);
  const count = n.units.length;
  expect(deactivate(g, f.id, "integrated", a)).toBe(true);
  expect(n.units.length).toBe(count + 1);
  expect(f.units).toHaveLength(0);
  expect(f.parent).toBe(a);
  const loaded = readGame(JSON.parse(JSON.stringify(g)), w, b);
  expect(loaded.diplomacy.factions.river.history).toHaveLength(6);
  expect(relation(loaded, a, f.id)?.history.map((e) => e.type)).toEqual([
    "contact",
    "adjustment",
    "integration",
  ]);
  expect(diagnostics(loaded)).toEqual([]);
});
it("discloses only discovered factions and no private inventories", () => {
  const { g, n, o, a, z } = setup();
  expect(known(g, a, z)).toBe(false);
  expect(diplomaticView(w, g, b, a).some((f) => f.id === z)).toBe(false);
  expect(formal(g, a, z, "war")).toBe(false);
  expect(sharedAccess(g, a, z)).toBeUndefined();
  n.seen.push(o.cities[0].at);
  discover(w, g, b, n);
  discover(w, g, b, n);
  expect(relation(g, z, a)?.history).toHaveLength(1);
  expect(diplomaticView(w, g, b, a).find((f) => f.id === z)?.actions).toContain(
    "war",
  );
  expect(economicDisclosure(w, g, b, a, z)).toEqual([]);
  n.known.push("C9");
  expect(setRoute(g, a, z, true)).toBe(true);
  expect(
    economicDisclosure(w, g, b, a, z).every((r) => r.available === undefined),
  ).toBe(true);
  const trust = relation(g, a, z)!.views[z].trust;
  expect(trust).toBeGreaterThan(45);
  setRoute(g, a, z, false);
  setRoute(g, a, z, true);
  expect(relation(g, a, z)!.views[z].trust).toBe(trust);
});
it("keeps unrelated wars, bilateral ceasefires and asymmetric grievances", () => {
  const { g, n, o, a, z, d } = setup();
  firstContact(g, a, z, "intro");
  firstContact(g, z, d, "intro");
  formal(g, z, d, "war");
  formal(g, a, z, "war");
  const r = relation(g, a, z)!;
  expect(r.views[z].opinion).toBeLessThan(r.views[a].opinion);
  expect(r.views[z].trust).toBeLessThan(r.views[a].trust);
  expect(r.views[z].grievances).toBeGreaterThan(0);
  expect(attitude(r, z)).not.toBe("neutral");
  expect(formal(g, z, a, "ceasefire")).toBe(true);
  expect(n.war).toEqual([]);
  expect(o.war).toEqual([2]);
  expect(formal(g, a, z, "peace")).toBe(true);
  expect(r.state).toBe("peace");
  expect(diagnostics(g)).toEqual([]);
});
it("applies territorial incidents once and decays effects while retaining history", () => {
  const { g, n, o, a, z } = setup();
  firstContact(g, a, z, "intro");
  const r = relation(g, z, a)!,
    u = n.units[1],
    from = u.at;
  u.at = o.cities[0].at;
  for (let i = 0; i < 2; i++) crossing(w, g, n, u, from);
  expect(r.history.filter((e) => e.type === "crossing")).toHaveLength(1);
  expect(record(g, a, z, "attack", { source: "invalid" })).toBe(false);
  const change = () =>
    record(g, a, z, "adjustment", {
      source: "adjust",
      delta: { respect: 20, fear: 10 },
    });
  expect(change()).toBe(true);
  expect(change()).toBe(false);
  const { respect, fear } = r.views[z];
  expect(fear).toBe(10);
  g.turn += 400;
  tickDiplomacy(g);
  expect(r.views[z].respect).toBeLessThan(respect);
  expect(r.views[z].fear).toBe(0);
  expect(change()).toBe(false);
  expect(r.history[0].type).toBe("contact");
  expect(r.history.some((e) => e.type === "crossing")).toBe(false);
});
it("records a real capture and closes eliminated contacts", () => {
  const { g, n, o, a, z } = setup(),
    u = n.units[1],
    j = getNeighbors(w, w.tiles[u.at])[0];
  firstContact(g, a, z, "intro");
  formal(g, a, z, "war");
  o.cities[0].at = j;
  o.cities[0].hp = 1;
  o.units = [];
  expect(move(w, g, b, n, u, j)).toBe(true);
  const r = relation(g, a, z)!;
  expect(r.history.map((e) => e.type)).toContain("capture");
  expect(r.state).toBe("closed");
  expect(g.diplomacy.factions[z].status).toBe("eliminated");
  expect(diagnostics(g)).toEqual([]);
});
it("validates intentions and treaty membership without automatically enacting them", () => {
  const { g, a, z } = setup(),
    x = {
      id: "friend",
      actor: a,
      target: z,
      kind: "friendship",
      created: g.turn,
      expires: g.turn + 1,
      priority: 50,
      status: "pending",
      motivation: "peace",
    };
  expect(propose(g, x)).toBe(false);
  firstContact(g, a, z, "unit");
  expect(propose(g, x)).toBe(true);
  expect(propose(g, x)).toBe(false);
  const t = treaty.parse({
    id: "pact",
    actor: a,
    members: [a, z],
    kind: "friendship",
    start: g.turn,
    minimum: 0,
    status: "proposed",
    clauses: [],
    obligations: [],
    effects: [],
    renewal: "manual",
    cancellation: "manual",
    violations: [],
    requires: [],
    history: [],
  });
  expect(validTreaty(g, t)).toBe(true);
  expect(validTreaty(g, { ...t, members: [a, a] })).toBe(false);
  g.turn++;
  tickDiplomacy(g);
  expect(g.diplomacy.intentions[0].status).toBe("expired");
});
it("reconciles legacy data without inventing unrelated contacts", () => {
  const { g, a, z, d } = setup(),
    raw = JSON.parse(JSON.stringify(g));
  delete raw.diplomacy;
  for (const n of raw.nations) delete n.factionId;
  raw.nations[0].war = [1];
  raw.nations[1].routes = [2];
  const loaded = readGame(raw, w, b);
  expect(relation(loaded, a, z)?.state).toBe("war");
  expect(relation(loaded, z, d)?.route).toBe(true);
  expect(known(loaded, a, d)).toBe(false);
  expect(loaded.diplomacy.warnings.length).toBeGreaterThan(0);
  expect(readGame(JSON.parse(JSON.stringify(loaded)), w, b).diplomacy).toEqual(
    loaded.diplomacy,
  );
  raw.nations[1].factionId = a;
  expect(() => readGame(raw, w, b)).toThrow();
});
it("replays sparse contacts on a large world deterministically", () => {
  const large = generateWorld({ ...defaults, width: 160, height: 100 }),
    base = start(large, b);
  function run() {
    const g = structuredClone(base);
    for (let i = 0; i < 128; i++) {
      const f = register(g, { ...camp, id: "minor-" + i });
      firstContact(g, g.nations[i % g.nations.length].factionId, f.id, "intro");
    }
    for (let i = 0; i < 150; i++) {
      g.turn++;
      record(
        g,
        g.nations[i % g.nations.length].factionId,
        "minor-" + (i % 128),
        "crossing",
        { source: "incident-" + i },
      );
      tickDiplomacy(g);
      tickDiplomacy(g);
    }
    expect(diagnostics(g)).toEqual([]);
    expect(Object.keys(g.diplomacy.pairs).length).toBeLessThan(140);
    return g.diplomacy;
  }
  expect(run()).toEqual(run());
}, 30000);
