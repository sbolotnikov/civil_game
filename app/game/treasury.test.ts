import { expect, it } from "vitest";
import { defaults } from "../engine/model";
import { generateWorld } from "../engine/generate";
import { getNeighbors } from "../engine/hex";
import { start, unit, income, price, city } from "./engine";
import { standard as b } from "./rules";
import { readGame } from "./save";
import { retire } from "./progression";
import { purchase, quote, sale, sell, manageBudget } from "./treasury";
import { dedicate, foundFaith, suggested } from "./spirit";
import { recruit } from "./heritage";
const map = generateWorld({ ...defaults, width: 40, height: 30, seed: "Sage" });
function setup() {
  const w = structuredClone(map),
    g = start(w, b, "Standard", -1, undefined, "Normal", 2),
    n = g.nations[0],
    c = n.cities[0];
  n.gold = 3000;
  n.points.Faith = 500;
  const buy = (id: string) => purchase(w, g, b, n, c, id, "Gold"),
    faith = (id: string) => purchase(w, g, b, n, c, id, "Faith");
  return { w, g, n, c, buy, faith };
}
it("checks currency, price and stale duplicate purchases without spending queue production", () => {
  const { w, g, n, c, buy } = setup();
  c.work = 14;
  c.queue = ["B14", "U4"];
  expect(buy("B14")).toBe(false);
  n.known.push("T24");
  const amount = price(w, g, b, n, b.by.B14) * 4;
  n.gold = amount - 1;
  expect(buy("B14")).toBe(false);
  expect(n.gold).toBe(amount - 1);
  n.gold = amount;
  expect(buy("B14")).toBe(true);
  expect(c.queue).toEqual(["U4"]);
  expect(c.work).toBe(14);
  expect(n.gold).toBe(0);
  n.gold = 3000;
  expect(buy("B14")).toBe(false);
  for (const id of ["W1", "D1", "U91", "U94", "U22", "B33", "U4"])
    expect(buy(id), id).toBe(false);
  expect(n.gold).toBe(3000);
  c.pop = 2;
  expect(buy("U4")).toBe(true);
  expect(c.pop).toBe(1);
});
it("keeps gold and horses intact when blocked, rejects obsolete units and spends materials once", () => {
  const { w, g, n, c, buy } = setup();
  n.known = ["T24", "T25", "T19", "T02"];
  expect(buy("U25")).toBe(false);
  expect(buy("U29")).toBe(false);
  n.stock.Horses = 2;
  const near = getNeighbors(w, w.tiles[c.at]);
  for (const j of near) w.tiles[j].relief = "Mountains";
  expect(buy("U29")).toBe(false);
  expect(n.gold).toBe(3000);
  expect(n.stock.Horses).toBe(2);
  Object.assign(w.tiles[near[0]], { terrain: "Grassland", relief: "Flatland" });
  expect(buy("U29")).toBe(true);
  expect(n.stock.Horses).toBe(1);
  expect(n.gold).toBe(3000 - quote(w, g, b, n, c, "U29", "Gold").amount);
});
it("allows early Shamans and gates clergy and policy exceptions", () => {
  const { w, g, n, c, buy, faith } = setup();
  n.known = ["R1", "T24"];
  expect(buy("U15")).toBe(false);
  expect(faith("U15")).toBe(true);
  expect(n.points.Faith).toBe(450);
  n.known.push("R2", "R3", "R4", "R7", "R8", "T118", "T02");
  n.renown = 500;
  expect(dedicate(g, b, 0, "N14")).toBe(true);
  c.built.push("W1", "D5", "B2");
  c.sites.D5 = c.at;
  expect(recruit(g, b, 0, "Prophet0")).toBe(true);
  expect(foundFaith(w, g, b, 0, c.at, suggested(g, b, 0))).toBe(true);
  n.points.Faith = 500;
  expect(faith("U16")).toBe(false);
  n.known.push("C10");
  expect(faith("U16")).toBe(true);
  expect(n.units.at(-1)?.alignment).toBe(0);
  expect(faith("U25")).toBe(false);
  n.cards = ["P12", "P15"];
  expect(faith("U25")).toBe(true);
  expect(faith("U94")).toBe(false);
  n.known.push("C13");
  c.built.push("D6");
  c.sites.D6 = c.at;
  n.beliefs = [];
  expect(faith("B60")).toBe(false);
  n.beliefs = ["L4"];
  expect(faith("B60")).toBe(true);
  n.points.Faith = 0;
  expect(faith("U16")).toBe(false);
});
it("sells once per city per turn, releases yields and retains limits across saves", () => {
  const { w, g, n, c, buy } = setup();
  n.known = ["T24"];
  const before = income(w, g, b, n, c).y.Culture;
  expect(buy("B14")).toBe(true);
  const paid = 3000 - n.gold;
  expect(income(w, g, b, n, c).y.Culture).toBeGreaterThan(before);
  c.built.push("B15");
  c.specialists = 1;
  c.staff.B14 = 1;
  c.locks.B14 = 1;
  expect(sell(w, g, b, n, c, "B14")).toBe(true);
  expect(n.gold).toBe(3000 - paid + Math.floor(paid / 4));
  expect(c.specialists).toBe(0);
  expect(c.locks.B14).toBeUndefined();
  expect(income(w, g, b, n, c).y.Culture).toBe(before);
  const copy = readGame(g, w, b),
    a = copy.nations[0],
    town = a.cities[0];
  expect(sell(w, copy, b, a, town, "B15")).toBe(false);
  const other = city(c.at + 3, "Port", false);
  a.cities.push(other);
  other.built.push("B14");
  expect(sell(w, copy, b, a, other, "B14")).toBe(true);
  copy.turn++;
  expect(sell(w, copy, b, a, town, "B15")).toBe(true);
});
it("protects dependencies, artwork, wonders and infrastructure", () => {
  const { w, g, n, c } = setup();
  c.built.push("B2", "B3", "B4", "W1", "B63", "B18", "B21");
  for (const id of ["B13", "B2", "B3", "W1", "B18", "B21"])
    expect(sell(w, g, b, n, c, id)).toBe(false);
  Object.assign(g.heritage.works, { test: { city: c.at, building: "B63" } });
  expect(sale(w, g, b, n, c, "B63").lock).toMatch(/Great Works/);
  delete g.heritage.works.test;
  expect(sell(w, g, b, n, c, "B63")).toBe(true);
});
it("protects leaders and caravans, clears orders and drops upkeep without refunds", () => {
  const { w, g, n, c } = setup();
  const general = unit("U91", c.at, b),
    u = unit("U25", c.at, b);
  n.units.push(general, u);
  u.journey = { to: 12, paused: "" };
  expect(retire(g, n, general, b.by.U91)).toBe(false);
  u.caravan = 1;
  expect(retire(g, n, u, b.by.U25)).toBe(false);
  u.caravan = 0;
  const before = income(w, g, b, n, c).maintenance;
  expect(retire(g, n, u, b.by.U25)).toBe(true);
  expect(income(w, g, b, n, c).maintenance).toBeLessThan(before);
  expect(n.gold).toBe(3000);
  expect(u.journey).toBeUndefined();
  expect(n.units).toContain(general);
});
it("AI invests spare gold and retires only surplus troops under debt", () => {
  const { w, g, n, c } = setup();
  n.known = ["T24"];
  expect(manageBudget(w, g, b, n)).toBe(true);
  expect(n.gold).toBeLessThan(3000);
  n.gold = -5;
  for (let i = 1; i < 5; i++) n.units.push(unit("U25", c.at + i, b));
  const count = n.units.length;
  expect(manageBudget(w, g, b, n)).toBe(true);
  expect(n.units.length).toBe(count - 1);
});

it("loads old cities without a purchase ledger and caps resale after a discount ends", () => {
  const { w, g } = setup(),
    old = JSON.parse(JSON.stringify(g));
  delete old.nations[0].cities[0].paid;
  delete old.nations[0].cities[0].saleTurn;
  const restored = readGame(old, w, b),
    n = restored.nations[0],
    c = n.cities[0];
  n.cards = ["P2"];
  n.known = ["T24"];
  expect(purchase(w, restored, b, n, c, "B14", "Gold")).toBe(true);
  const paid = 3000 - n.gold;
  n.cards = [];
  expect(sale(w, restored, b, n, c, "B14").refund).toBe(Math.floor(paid / 4));
});
