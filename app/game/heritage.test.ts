import { expect, it } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { start, income, territory, unit } from "./engine";
import { firstContact, formal } from "./diplomacy";
import { draft, answer, send } from "./accords";
import { standard as b } from "./rules";
import { readGame } from "./save";
import { victory } from "./turn";
import { order } from "./orders";
import {
  recruit,
  activate,
  place,
  curate,
  collection,
  theme,
  exchange,
  progress,
  field,
  bilateral,
  cultureTurn,
  earn,
  connection,
  reconcile,
  candidate,
  project,
} from "./heritage";
import { pool } from "../engine/heritage";
const w = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "concert",
});
function fixture() {
  const g = start(w, b),
    h = g.heritage;
  for (const [i, n] of g.nations.entries()) {
    n.known = ["T01", "T02", "T03", "T04", "C9", "C24", "T118"];
    n.gold = 1000;
    h.pools[i] = pool();
    g.diplomacy.factions[n.factionId].controller = "human";
    n.cities[0].built.push("D6", "B33", "B63", "B62", "B64");
  }
  const [n, o] = g.nations,
    a = n.factionId,
    d = o.factionId,
    c = n.cities[0];
  function contact() {
    firstContact(g, a, d, "intro");
  }
  function sign(k: "culture" | "openBorders") {
    expect(send(g, a, d, draft(k))).toBe(true);
    expect(answer(g, g.diplomacy.intentions.at(-1)!.id, d, true)).toBe(true);
  }
  return { g, h, n, o, a, d, c, contact, sign };
}
it("resolves competition once and preserves overflow, charges and themed slots", () => {
  const { g, h, c, n } = fixture();
  h.pools[0].points.Writer = 300;
  h.pools[1].points.Writer = 150;
  cultureTurn(w, g, b, true);
  expect(h.hall.Writer0.owner).toBe(0);
  expect(h.pools[1].points.Writer).toBe(150);
  expect(activate(w, g, b, 1, "Writer0", c.at)).toBe(false);
  expect(activate(w, g, b, 0, "Writer0", c.at)).toBe(true);
  expect(activate(w, g, b, 0, "Writer0", c.at)).toBe(false);
  expect(place(g, 0, "Writer0-1", c.at, "B63")).toBe(false);
  curate(g, 0);
  expect(theme(collection(g, c, "B33"), 2)).toBe("Retrospective");
  expect(
    income(w, g, b, n, c).sources.some((s) => s.name === "Retrospective"),
  ).toBe(true);
  const copy = readGame(g, w, b);
  cultureTurn(w, copy, b, true);
  expect(copy.heritage).toEqual(h);
});
it("preserves legacy progress and gates patronage and eras", () => {
  const { g, n } = fixture();
  n.known = [];
  n.renown = 50;
  const raw = JSON.parse(JSON.stringify(g));
  delete raw.heritage;
  const copy = readGame(raw, w, b);
  expect(copy.nations[0].renown).toBe(50);
  expect(recruit(copy, b, 0, "Writer0", "gold")).toBe(false);
  n.known = ["T118"];
  expect(recruit(g, b, 0, "Writer0", "gold")).toBe(true);
  expect(n.renown).toBe(0);
  expect(recruit(g, b, 0, "Writer0", "gold")).toBe(false);
  expect(candidate(g, b, 0, "Writer").person.id).toBe("Writer1");
});
it("science and culture specializations independently generate and activate", () => {
  const { g, h, n, c } = fixture();
  const { land, y } = income(w, g, b, n, c);
  earn(g, b, 0, c, y, land);
  expect(h.pools[0].points.Scientist).toBeGreaterThan(0);
  for (const role of ["Scientist", "Musician", "Artist"])
    h.pools[0].points[role] = 500;
  cultureTurn(w, g, b, true);
  expect(n.points.Science).toBe(120);
  expect(Object.keys(h.works)).toHaveLength(3);
  expect(h.hall.Artist0.left).toBe(1);
});
it("protects foreign sites and retires spent excavators", () => {
  const { g, h, n, o, contact, sign } = fixture(),
    j = o.cities[0].at;
  n.seen.push(j);
  h.sites[j] = { era: 1, dug: false, origin: 1 };
  expect(field(w, g, n, j)).toBe(false);
  contact();
  sign("culture");
  g.turn += 10;
  sign("openBorders");
  const u = unit("U9", j, b);
  n.units.push(u);
  u.charges = 1;
  order(w, g, n, u, b)?.run();
  expect(n.units.includes(u)).toBe(false);
  expect(field(w, g, n, j)).toBe(false);
  expect(readGame(g, w, b).heritage.works["site" + j].origin).toBe(1);
});
it("loans, returns and exchanges unique works under cultural agreements", () => {
  const { g, h, n, o, contact, sign } = fixture();
  contact();
  sign("culture");
  for (const [i, x] of [n, o].entries()) {
    h.pools[i].points.Writer = 300;
    expect(recruit(g, b, i, "Writer" + i)).toBe(true);
    activate(w, g, b, i, "Writer" + i, x.cities[0].at);
  }
  expect(exchange(g, 0, 1, "Writer0-2", "loan")).toBe(true);
  expect(exchange(g, 0, 1, "Writer0-2", "Writer1-2")).toBe(false);
  const copy = readGame(g, w, b);
  copy.turn += 10;
  reconcile(copy);
  expect(exchange(copy, 0, 1, "Writer0-2", "Writer1-2")).toBe(true);
  expect(copy.heritage.works["Writer1-2"].owner).toBe(0);
});
it("parks, access, preservation and festivals affect yields", () => {
  const { g, n, c } = fixture(),
    map = structuredClone(w),
    land = territory(map, g, c),
    j = land.find((x) => x !== c.at)!;
  map.tiles[j].wonder = "Test";
  const before = connection(g, land, c);
  g.roads[j] = "Road";
  expect(connection(g, land, c)).toBeGreaterThan(before);
  expect(field(map, g, n, j, true, true)).toBe(true);
  expect(field(map, g, n, j, true, true)).toBe(false);
  expect(project(g, 0, c.at, true)).toBe(true);
  expect(project(g, 0, c.at, false)).toBe(true);
  expect(income(map, g, b, n, c).y.Tourism).toBeGreaterThan(15);
});
it("counts directional influence once, responds to wars and requires all rivals over time", () => {
  const { g, h, a, d, contact, sign, n } = fixture();
  h.pools[0].visitors = 5000;
  contact();
  const rate = bilateral(g, b, 0, 1).rate;
  sign("openBorders");
  expect(bilateral(g, b, 0, 1).rate).toBeGreaterThan(rate);
  cultureTurn(w, g, b);
  expect(h.pools[1].defense).toBe(true);
  expect(progress(g, b, 0).ready).toBe(false);
  expect(h.pools[1].reach[0]).toBe(0);
  expect(formal(g, a, d, "war")).toBe(true);
  expect(bilateral(g, b, 0, 1).rate).toBe(0);
  for (const o of g.nations.slice(2)) firstContact(g, a, o.factionId, "intro");
  for (let k = 0; k < 5; k++) {
    expect(victory(g, b, n)).toBe("");
    g.turn++;
    cultureTurn(w, g, b);
  }
  expect(victory(g, b, n)).toBe("Cultural");
  h.rules.victory = false;
  expect(victory(g, b, n)).toBe("");
});
