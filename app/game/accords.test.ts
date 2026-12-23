import { expect, it } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import { move, start, income, territory, unit } from "./engine";
import { standard as b } from "./rules";
import {
  agreements,
  firstContact,
  formal,
  relation,
  diagnostics,
} from "./diplomacy";
import {
  draft,
  send,
  answer,
  configureWorld,
  terminate,
  reasonFor,
} from "./accords";
import { international, vote, leader, decide } from "./foreign";
import { readGame } from "./save";
import { openStep, passable } from "./battle";
import type { Accord } from "../engine/politics";
const w = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "concert",
});
function setup() {
  const g = start(w, b),
    db = g.diplomacy;
  for (const n of g.nations) {
    db.factions[n.factionId].controller = "human";
    n.known = ["T01", "T02", "T03", "T04", "C9"];
    n.gold = 300;
    for (const m of g.nations)
      if (n !== m && !relation(g, n.factionId, m.factionId))
        firstContact(g, n.factionId, m.factionId, "intro");
  }
  const [a, c, d] = g.nations.map((n) => n.factionId);
  function sign(k: Accord, i = a, j = c, amount = 0) {
    expect(send(g, i, j, { ...draft(k), installment: amount })).toBe(true);
    expect(answer(g, db.intentions.at(-1)!.id, j, true)).toBe(true);
    return db.treaties.at(-1)!;
  }
  return { g, db, a, c, d, sign };
}
it("rejects stale and duplicate payments, including after a save", () => {
  const { g, db, a, c } = setup();
  expect(send(g, a, c, draft("aid"))).toBe(true);
  const id = db.intentions[0].id;
  expect(answer(g, id, a, true)).toBe(false);
  g.nations[0].gold = 3;
  expect(answer(g, id, c, true)).toBe(false);
  expect(g.nations[1].gold).toBe(300);
  g.nations[0].gold = 100;
  const h = readGame(g, w, b);
  expect(answer(h, id, c, true)).toBe(true);
  expect(answer(h, id, c, true)).toBe(false);
  expect(h.nations[0].gold).toBe(60);
  expect(readGame(h, w, b).diplomacy.treaties[0].kind).toBe("aid");
});
it("limits counteroffers and requires matching terms", () => {
  const { g, db, a, c } = setup();
  expect(send(g, a, c, { ...draft("friendship"), gold: -55 })).toBe(true);
  const p = db.intentions[0];
  expect(decide(g, p)).toBe(true);
  expect(p.status).toBe("cancelled");
  expect(db.intentions[1].terms?.round).toBe(1);
  expect(answer(g, p.id, c, true)).toBe(false);
  expect(
    send(g, a, c, { ...draft("research"), round: 2 }, "", db.intentions[1]),
  ).toBe(false);
  expect(send(g, a, c, draft("friendship"))).toBe(false);
});
it("enforces installments only once and penalizes default", () => {
  const { g, sign, a, db } = setup(),
    t = sign("research", undefined, undefined, 5);
  g.turn++;
  international(w, g, b);
  international(w, g, b);
  expect(g.nations[0].gold).toBe(295);
  g.turn++;
  g.nations[0].gold = 0;
  international(w, g, b);
  expect(t.status).toBe("violated");
  expect(db.office.reputation[a]).toBeLessThan(0);
  expect(g.nations[1].gold).toBe(305);
});
it("honors the minimum term, then cancels research yields", () => {
  const { g, a, sign } = setup(),
    n = g.nations[0],
    science = () => income(w, g, b, n, n.cities[0]).y.Science,
    base = science(),
    t = sign("research");
  expect(science()).toBeGreaterThan(base);
  expect(terminate(g, t, a)).toBe(false);
  g.turn += 5;
  expect(terminate(g, t, a)).toBe(true);
  expect(science()).toEqual(base);
});
it("activates a defensive ally against an attacker only", () => {
  const { g, a, c, d, sign } = setup();
  sign("defense", c, d);
  expect(formal(g, a, c, "war")).toBe(true);
  expect(relation(g, d, a)?.state).toBe("war");
  expect(relation(g, d, c)?.state).toBe("peace");
  expect(diagnostics(g)).toEqual([]);
});
it("makes a surprise breach costly and supports disabling surprises", () => {
  const { g, a, c, db, sign } = setup();
  const t = sign("nonaggression");
  db.office.settings.surprise = false;
  expect(formal(g, a, c, "war")).toBe(false);
  db.office.settings.surprise = true;
  formal(g, a, c, "war");
  expect(t.status).toBe("violated");
  expect(db.office.reputation[a]).toBe(-25);
});
it("resumes hostilities after a ceasefire", () => {
  const { g, a, c, sign } = setup();
  formal(g, a, c, "war");
  const t = sign("ceasefire");
  expect(g.nations[0].war).toEqual([]);
  g.turn = t.expires!;
  international(w, g, b);
  expect(relation(g, a, c)?.state).toBe("war");
});
it("keeps civilian and military access separate", () => {
  const { g, sign } = setup(),
    n = g.nations[0],
    o = g.nations[1],
    land = territory(w, g, o.cities[0]);
  const j = land.find(
    (j) =>
      passable(w, n, b.by.U1, j) &&
      !o.units.some((u) => u.at === j) &&
      !o.cities.some((c) => c.at === j) &&
      getNeighbors(w, w.tiles[j]).some((i) => !land.includes(i)),
  )!;
  const at = getNeighbors(w, w.tiles[j]).find((i) => !land.includes(i))!,
    civilian = unit("U1", at, b),
    soldier = unit("U23", at, b);
  expect(openStep(w, g, b, n, civilian, j)).toBe(false);
  const missionary = unit("U17", at, b);
  n.units.push(missionary);
  n.seen.push(j);
  o.units.push(unit("U23", j, b));
  expect(openStep(w, g, b, n, missionary, j)).toBe(true);
  const before = g.diplomacy.serial;
  expect(move(w, g, b, n, missionary, j)).toBe(true);
  expect(g.diplomacy.serial).toBe(before);
  expect(n.war).toEqual([]);
  o.units.pop();
  sign("openBorders");
  expect(openStep(w, g, b, n, civilian, j)).toBe(true);
  expect(openStep(w, g, b, n, soldier, j)).toBe(false);
});
it("requires sustained assembly support and real partners", () => {
  const { g, a, c, d, db, sign } = setup();
  sign("friendship");
  sign("friendship", a, d);
  international(w, g, b);
  for (let k = 0; k < 3; k++) {
    for (const i of [a, c, d]) expect(vote(g, i, a)).toBe(true);
    expect(vote(g, c, d)).toBe(false);
    expect(leader(g, g.nations[0])).toBe(false);
    g.turn = db.office.next;
    international(w, g, b);
  }
  expect(db.office.wins[a]).toBe(3);
  expect(leader(g, g.nations[0])).toBe(false);
  sign("friendship");
  sign("friendship", a, d);
  expect(leader(g, g.nations[0])).toBe(true);
  db.office.settings.victory = false;
  expect(leader(g, g.nations[0])).toBe(false);
});
it("rejects invalid scenario slots and incompatible starting alliances", () => {
  const { g, a, c } = setup();
  configureWorld(
    {
      ...w,
      relations: [{ a: 0, b: 1, status: "alliance", trust: 85, grievances: 0 }],
    },
    g,
  );
  expect(agreements(g, a, c)).toHaveLength(1);
  expect(() =>
    configureWorld(
      {
        ...w,
        relations: [{ a: 0, b: 1, status: "war", trust: 0, grievances: 80 }],
      },
      g,
    ),
  ).toThrow();
  expect(() =>
    configureWorld(
      {
        ...w,
        relations: [
          { a: 20, b: 1, status: "contact", trust: 0, grievances: 80 },
        ],
      },
      g,
    ),
  ).toThrow();
  expect(reasonFor(g, a, c, draft("defense"))).toBeTruthy();
});
it("initiates AI talks, saves agreements and rejects malformed clauses", () => {
  const { g, db } = setup();
  for (const f of Object.values(db.factions)) f.controller = "ai";
  international(w, g, b);
  expect(db.intentions.length).toBeGreaterThan(0);
  expect(db.treaties.length).toBeGreaterThan(0);
  expect(readGame(g, w, b).diplomacy.treaties).toEqual(db.treaties);
  db.treaties[0].clauses[0].duration = -1;
  expect(() => readGame(g, w, b)).toThrow();
});

import { ballot } from "./foreign";
it("resolves one binding initiative per electorate and forbids duplicate votes", () => {
  const { g, a, c, d, db } = setup();
  international(w, g, b);
  expect(ballot(g, a, true)).toBe(true);
  expect(ballot(g, a, false)).toBe(false);
  ballot(g, c, true);
  ballot(g, d, true);
  g.turn = db.office.next;
  international(w, g, b);
  expect(db.office.mandate?.yield).toBe("Science");
  expect(db.office.agenda).toBe("Culture");
  expect(readGame(g, w, b).diplomacy.office.mandate).toEqual(db.office.mandate);
});
it("links several scholars through their sponsor without transferring cities", () => {
  const { g, sign, a, d } = setup(),
    n = g.nations[0],
    science = () => income(w, g, b, n, n.cities[0]).y.Science;
  const base = science();
  sign("league");
  const one = science();
  expect(one).toBeGreaterThan(base);
  sign("league", a, d);
  expect(science()).toBeGreaterThan(one);
  expect(n.cities.length).toBe(1);
});
it("enforces economic restrictions and campaign toggles", () => {
  const { g, db, a, c, sign } = setup();
  db.office.settings.sanctions = false;
  expect(send(g, a, c, draft("embargo"))).toBe(false);
  db.office.settings.sanctions = true;
  sign("embargo");
  expect(reasonFor(g, a, c, draft("trade"))).toBeTruthy();
});
