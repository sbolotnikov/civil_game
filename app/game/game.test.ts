import {
  discovered,
  exploredWorld,
  spendCharge,
  updatePolicies,
  closest,
  retire,
} from "./progression";
import { unit, replacement } from "./engine";
import { preach } from "./faith";
import { exchange } from "./market";
import { getNeighbors } from "../engine/hex";
import { restoreRoster } from "./rules";
import { unlockIndex, extraNeeds } from "./researchRewards";
import { cityReport } from "./cityReport";
import { city } from "./engine";
import { readGame } from "./save";
import { it, expect } from "vitest";
import { defaults } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { standard as b, registry, apply, plan } from "./rules";
import {
  start,
  growth,
  enqueue,
  slots,
  reason,
  price,
  finish,
  income,
} from "./engine";
import { turn, convert, simulate, victory } from "./turn";
const w = generateWorld({ ...defaults, width: 50, height: 36 });
it("all trees have valid dependency paths", () => {
  expect(b.items.filter((a) => a.kind === "Tech")).toHaveLength(118);
  expect(b.items.filter((a) => a.kind === "Civic")).toHaveLength(58);
  for (const d of b.items.filter((x) => !x.disabled))
    expect(plan(b, d.id, []).at(-1)).toBe(d.id);
  expect(() =>
    registry({
      ...b,
      items: b.items.map((a) =>
        a.id === "T01" ? { ...a, requires: ["T01"] } : a,
      ),
    }),
  ).toThrow();
});
it("queues once in order", () => {
  const n = start(w, b).nations[0];
  enqueue(b, n, "T07");
  enqueue(b, n, "T07");
  expect(n.queue.filter((x) => x === "T07")).toHaveLength(1);
  expect(n.queue.indexOf("T06")).toBeLessThan(n.queue.indexOf("T07"));
});
it("slots use wildcard and refuse excess", () => {
  const n = start(w, b).nations[0];
  expect(slots(b, n, ["P1", "P2"])[5]).toBe(0);
  expect(slots(b, n, ["P1", "P2", "P3"])[5]).toBe(-1);
});
it("conserves followers", () => {
  const c = start(w, b).nations[0].cities[0];
  convert(c, 1);
  convert(c, 0);
  expect(Object.values(c.followers).reduce((a, b) => a + b)).toBe(1);
});
it("checks requirements and rising costs", () => {
  const g = start(w, b),
    n = g.nations[0],
    c = n.cities[0];
  expect(reason(w, g, b, n, c, b.by.B33)).toBe("Writing");
  expect(price(w, g, b, n, b.by.U4)).toBe(90);
  expect(finish(w, g, b, n, c, b.by.U4)).toBe(false);
  c.pop = 2;
  expect(finish(w, g, b, n, c, b.by.U4)).toBe(true);
  expect(c.pop).toBe(1);
  expect(price(w, g, b, n, b.by.U4)).toBe(115);
});
it("resolves growth", () => {
  const g = start(w, b),
    c = g.nations[0].cities[0];
  expect(growth(b, 1)).toBe(25);
  c.food = 25;
  turn(w, g, b);
  expect(c.pop).toBe(2);
});
it("applies percentages after flat bonuses", () =>
  expect(
    apply(
      10,
      [
        { key: "Food", op: "%", value: 25 },
        { key: "Food", op: "+", value: 2 },
      ],
      [],
      1,
    ),
  ).toBe(15));
it("resumes deterministically", () => {
  const a = start(w, b);
  turn(w, a, b);
  const c = readGame(JSON.parse(JSON.stringify(a)), w, b);
  expect(() => readGame({ ...a, nations: [] }, w, b)).toThrow();
  turn(w, a, b);
  turn(w, c, b);
  expect(c).toEqual(a);
});
it("keeps score without a deadline", () => {
  const g = start(w, b);
  g.turn = 500;
  expect(victory(g, b, g.nations[0])).toBe("");
});
it("runs a long simulation without touching the world", () => {
  const g = start(w, b);
  const r = simulate(w, g, b, 230);
  expect(r.rows.length).toBeGreaterThan(1);
  expect(g.turn).toBe(1);
  expect(
    income(w, g, b, g.nations[0], g.nations[0].cities[0]).y.Science,
  ).toBeGreaterThan(0);
}, 120000);

it("reports effective production, idle cities, trade and completion times", () => {
  const g = start(w, b),
    n = g.nations[0],
    a = n.cities[0];
  n.routes = [1];
  a.queue = ["U23"];
  a.work = 5;
  n.cities.push(city(n.units[0].at + 1, "Harbor"));
  const accounts = n.cities.map((c) => income(w, g, b, n, c));
  Object.assign(accounts[0].y, { Stability: 29, Production: 10 });
  const [first, second] = cityReport(w, g, b, accounts);
  expect(first.values.Production).toBe(5);
  expect(first.values.Turns).toBe(
    Math.ceil((price(w, g, b, n, b.by.U23) - 5) / 5),
  );
  expect(first.values.Trade).toBe(b.balance.trade);
  expect(second.values.Trade).toBe(0);
  expect(second.values.Turns).toBe(Infinity);
  expect(second.issues).toContain("Choose production");
});

it("separates direct unlocks from era requirements and follows edited rules", () => {
  const { direct, byEra } = unlockIndex(b);
  expect(direct.get("T14")?.map((x) => x.name)).toEqual(
    expect.arrayContaining([
      "Library",
      "Research District",
      "Scientific Grants",
    ]),
  );
  expect(direct.get("C11")?.map((x) => x.name)).toEqual(
    expect.arrayContaining(["Monarchy", "Republic"]),
  );
  expect(byEra[0].some((x) => x.id === "U23")).toBe(true);
  expect(direct.get("T20")?.some((x) => x.id === "U27")).toBe(true);
  const n = start(w, b).nations[0];
  expect(extraNeeds(b, n, n.cities[0], b.by.T14, b.by.B33)).toContain(
    "Research District",
  );
  const copy = structuredClone(b);
  copy.by.U27.requires = ["C11", "T14"];
  copy.by.B33.disabled = true;
  const edited = unlockIndex(copy);
  expect(edited.byEra[1].some((x) => x.id === "U27")).toBe(false);
  expect(edited.direct.get("T14")?.some((x) => x.id === "B33")).toBe(false);
  expect(edited.direct.get("C11")?.some((x) => x.id === "U27")).toBe(true);
});

it("gives every advance an active unlock or a distinct non-baseline bonus", () => {
  const { direct } = unlockIndex(b);
  const advances = b.items.filter((d) => ["Tech", "Civic"].includes(d.kind));
  expect(advances).toHaveLength(176);
  expect(
    advances.filter((d) => !direct.get(d.id)?.length).map((d) => d.name),
  ).toEqual([]);
  expect(
    b.items.filter((d) => !d.disabled && d.upgrade && b.by[d.upgrade].disabled),
  ).toEqual([]);
});
it("migrates the old tree without erasing customized unit stats", () => {
  const old = structuredClone(b);
  old.by.C58.requires = ["C53"];
  old.by.U56.requires = [];
  delete old.by.U56.resource;
  delete old.by.U56.secondary;
  old.by.U56.str = 99;
  const book = restoreRoster(old);
  expect(book.by.U56.str).toBe(99);
  expect(book.by.U56.secondary).toBe("Iron");
  expect(book.by.C58.requires).toContain("C57");
});
it("trades real stock through peaceful routes and consumes both ship inputs", () => {
  const map = structuredClone(w),
    g = start(map, b),
    [n, o] = g.nations,
    c = n.cities[0];
  n.known = ["C9", "T59", "T25", "T19"];
  n.gold = 100;
  o.stock.Coal = 1;
  expect(exchange(g, b, 1, "Coal", true)).toBe(false);
  n.routes = [1];
  o.routes = [0];
  const cash = n.gold + o.gold;
  expect(exchange(g, b, 1, "Coal", true)).toBe(true);
  expect(o.stock.Coal).toBe(0);
  expect(n.gold + o.gold).toBe(cash);
  expect(exchange(g, b, 1, "Coal", true)).toBe(false);
  n.war = [1];
  expect(exchange(g, b, 1, "Coal", false)).toBe(false);
  n.war = [];
  const j = getNeighbors(map, map.tiles[c.at])[0];
  Object.assign(map.tiles[j], { terrain: "Coast", relief: "Flatland" });
  expect(finish(map, g, b, n, c, b.by.U56)).toBe(false);
  expect(n.stock.Coal).toBe(1);
  n.stock.Iron = 1;
  expect(finish(map, g, b, n, c, b.by.U56)).toBe(true);
  expect(n.stock.Iron + n.stock.Coal).toBe(0);
  expect(n.units.at(-1)?.id).toBe("U56");
  expect(finish(map, g, b, n, c, b.by.U29)).toBe(false);
  n.stock.Horses = 1;
  expect(finish(map, g, b, n, c, b.by.U29)).toBe(true);
  expect(n.stock.Horses).toBe(0);
});
it("tracks original capitals, a space program, tourism and majority faith separately", () => {
  const g = start(w, b),
    [n, o] = g.nations;
  n.known = ["T118"];
  n.units.push({ ...n.units[0], id: "U67" });
  expect(victory(g, b, n)).toBe("");
  n.cities[0].built.push("D18");
  expect(victory(g, b, n)).toBe("Science");
  n.known = ["R3"];
  n.tourism = b.balance.thresholds.tourism;
  expect(victory(g, b, n)).toBe(""); // Lifetime tourism alone cannot win.
  o.tourism = n.tourism;
  expect(victory(g, b, n)).toBe("");
  for (const rival of g.nations)
    rival.cities[0].followers = { 0: rival.cities[0].pop };
  expect(victory(g, b, n)).toBe(""); // Population alone cannot bypass founding and stability.
  for (const rival of g.nations.slice(1)) {
    n.cities.push(rival.cities.shift()!);
    rival.cities.push(city(2, "Outpost"));
  }
  expect(victory(g, b, n)).toBe("Military");
});

it("reveals researched resources without changing the saved map", () => {
  const map = structuredClone(w),
    n = start(map, b).nations[0],
    i = n.cities[0].at;
  map.tiles[i].resource = "Iron";
  expect(exploredWorld(map, b, n).tiles[i].resource).toBe("");
  expect(map.tiles[i].resource).toBe("Iron");
  n.known.push("T25");
  expect(discovered(b, n, "Iron")).toBe(true);
  expect(exploredWorld(map, b, n).tiles[i].resource).toBe("Iron");
});
it("retires charge users on their last action and keeps unlimited engineers", () => {
  const g = start(w, b),
    n = g.nations[0],
    c = n.cities[0];
  const worker = unit("U2", c.at, b),
    priest = unit("U16", c.at, b),
    engineer = unit("U7", c.at, b);
  n.units.push(worker, priest, engineer);
  worker.charges = 2;
  expect(spendCharge(n, worker)).toBe(false);
  expect(spendCharge(n, worker)).toBe(true);
  expect(n.units.includes(worker)).toBe(false);
  expect(spendCharge(n, engineer)).toBe(false);
  expect(n.units.includes(engineer)).toBe(true);
  priest.charges = 1;
  n.known.push("R3");
  expect(preach(w, g, b, n, priest, c)).toBe(true);
  expect(n.units.includes(priest)).toBe(false);
});
it("retires military predecessors even when supplies run short and upgrades equipped policies", () => {
  const g = start(w, b),
    n = g.nations[0],
    c = n.cities[0];
  n.known = ["T02", "T25", "C9", "C49"];
  n.cards = ["P3"];
  expect(replacement(w, g, b, n, c, b.by.U25)?.id).toBe("U30");
  n.stock.Iron = 1;
  expect(replacement(w, g, b, n, c, b.by.U25)?.id).toBe("U30");
  updatePolicies(b, n);
  expect(n.cards).toEqual(["P20"]);
});
it("returns a settler to its nearest city and keeps population valid", () => {
  const g = start(w, b),
    n = g.nations[0],
    c = n.cities[0];
  c.pop = 2;
  c.specialists = 2;
  c.followers = { 0: 2 };
  expect(finish(w, g, b, n, c, b.by.U4)).toBe(true);
  expect([c.pop, c.specialists, c.followers[0]]).toEqual([1, 1, 1]);
  const u = n.units.at(-1)!;
  expect(closest(w, n, u)).toBe(c);
  expect(retire(g, n, u, b.by.U4, c)).toBe(true);
  expect(c.pop).toBe(2);
  expect(retire(g, n, u, b.by.U4, c)).toBe(false);
  expect(c.pop).toBe(2);
});
it("keeps simultaneous city and research results together for one turn", () => {
  const g = start(w, b),
    n = g.nations[0],
    c = n.cities[0];
  c.queue = ["U4"];
  c.pop = 2;
  c.work = 500;
  n.points.Science = n.points.Culture = 500;
  turn(w, g, b);
  expect(Object.values(g.recap.completed)).toEqual(
    expect.arrayContaining(["U4", "T02", "C1"]),
  );
  const end = g.recap.end;
  turn(w, g, b);
  expect(g.recap.start).toBe(end);
  expect(Object.values(g.recap.completed)).not.toContain("U4");
});
import { missingGoals, tracks } from "./rules";
it("requires a goal per unfinished tree, ignoring completed and disabled advances", () => {
  const n = start(w, b).nations[0];
  expect(missingGoals(b, n)).toEqual([]);
  n.queue = [];
  expect(missingGoals(b, n)).toEqual(tracks);
  n.known = b.items.filter((d) => d.kind === "Tech").map((d) => d.id);
  expect(missingGoals(b, n)).toEqual(["Civic", "Religion"]);
  n.known = b.items.filter((d) => tracks.includes(d.kind)).map((d) => d.id);
  expect(missingGoals(b, n)).toEqual([]);
  const custom = structuredClone(b);
  custom.by.R1.disabled = true;
  n.known = n.known.filter((id) => id !== "R1");
  expect(missingGoals(custom, n)).toEqual([]);
});
