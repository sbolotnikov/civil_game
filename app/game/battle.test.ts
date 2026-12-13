import { it, expect } from "vitest";
import { defaults } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import { generateWorld } from "../engine/generate";
import { start, move, unit } from "./engine";
import { preview } from "./battle";
import { standard as b } from "./rules";
import { order } from "./orders";
import { readGame } from "./save";
const w = generateWorld({ ...defaults, width: 50, height: 36 });
function setup() {
  const g = start(w, b),
    [n, o] = g.nations,
    u = n.units[1],
    j = getNeighbors(w, w.tiles[u.at])[0];
  n.war = [1];
  o.war = [0];
  o.units = [unit("U23", j, b)];
  return { g, n, o, u, j };
}
it("shows a deterministic exchange and spends the attacker's movement", () => {
  const { g, n, o, u, j } = setup(),
    p = preview(w, g, b, n, u, j)!;
  expect(p.counter).toBeGreaterThan(0);
  expect(move(w, g, b, n, u, j)).toBe(true);
  expect(o.units[0].hp).toBe(100 - p.damage);
  expect(u.hp).toBe(100 - p.counter);
  expect(preview(w, g, b, n, u, j)).toBeUndefined();
  expect(g.log.at(-1)).toContain("Tribal Guard");
});
it("excludes civilians, faith units and peaceful targets", () => {
  const { g, n, u, j } = setup();
  for (const id of ["U1", "U15", "U51"])
    expect(preview(w, g, b, n, unit(id, u.at, b), j)).toBeUndefined();
  n.war = [];
  expect(move(w, g, b, n, u, j)).toBe(false);
});
it("protects garrisons and captures damaged cities", () => {
  const { g, n, o, u, j } = setup();
  o.cities[0].at = j;
  o.cities[0].hp = 1;
  expect(preview(w, g, b, n, u, j)?.defender).toBe(o.units[0]);
  o.units = [];
  expect(move(w, g, b, n, u, j)).toBe(true);
  expect(n.cities).toHaveLength(2);
  expect(readGame(g, w, b).nations[0].cities[1].hp).toBe(50);
});
it("lets ranged units strike at range without retaliation", () => {
  const { g, n, o, u } = setup(),
    a = unit("U27", u.at, b);
  const j = n.seen.find(
    (i) =>
      i !== u.at &&
      !getNeighbors(w, w.tiles[u.at]).includes(i) &&
      getNeighbors(w, w.tiles[u.at]).some((k) =>
        getNeighbors(w, w.tiles[k]).includes(i),
      ),
  )!;
  o.units[0].at = j;
  expect(preview(w, g, b, n, a, j)?.counter).toBe(0);
});
it("uses remaining moves for a gather order", () => {
  const { g, n } = setup(),
    u = n.units[0];
  u.at = w.tiles.find((t) => t.resource)!.id;
  order(w, g, n, u)?.run();
  expect(n.stock[w.tiles[u.at].resource]).toBe(1);
  expect(order(w, g, n, u)?.ready).toBe(false);
});
