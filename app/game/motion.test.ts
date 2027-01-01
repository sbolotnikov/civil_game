import { expect, it } from "vitest";
import {
  Adaptive,
  policy,
  choose,
  action,
  observeOrders,
  type Candidate,
} from "./motion";
import { standard as b } from "./rules";
import { unit, type Game } from "./engine";
const site: Candidate = {
  key: "x",
  priority: 5,
  x: 40,
  y: 40,
  size: 24,
  kind: "site",
};
it("culls by pixel bounds and prioritizes active orders over ambient assets", () => {
  const crowded = Array.from({ length: 200 }, (_, i) => ({
    ...site,
    key: String(i),
    priority: 6,
  }));
  const items = [
    ...crowded,
    site,
    { ...site, key: "off", priority: 0, x: -60 },
    ...Array.from({ length: 5 }, (_, priority) => ({
      ...site,
      key: "p" + priority,
      priority,
    })),
  ];
  const kept = choose(items, policy("Medium", 2, 76, false), 600, 400);
  expect(kept).toHaveLength(42);
  for (const q of ["High", "Ultra"] as const) {
    const sites = choose(items, policy(q, 2, 90, false), 600, 400);
    expect(sites.filter((s) => s.kind === "site")).toHaveLength(
      q === "High" ? 10 : 150,
    );
  }
  expect(kept.slice(0, 6).map((k) => k.key)).toEqual([
    "p0",
    "p1",
    "p2",
    "p3",
    "p4",
    "x",
  ]);
  expect(kept.some((k) => k.key === "off")).toBe(false);
  expect(
    choose(items, policy("Low", 2, 76, false), 600, 400).map((a) => a.priority),
  ).toEqual([0, 1, 2]);
});
it("suppresses decorative work at distance, in battery saver and while paused", () => {
  for (const p of [
    policy("Ultra", 2, 40, false),
    policy("High", 2, 85, true),
    policy("Battery Saver", 2, 120, false),
  ])
    expect(p.budget).toBe(0);
  expect(policy("High", 2, 63, false).detail).toBe(1);
  expect(policy("High", 2, 90, false).detail).toBe(2);
});
it("adapts after sustained frame pressure and restores quality gradually", () => {
  const auto = new Adaptive(2, 2);
  for (const ms of [35, 16, 35, 20]) auto.sample(ms);
  expect(auto.level).toBe(2);
  auto.sample(28);
  auto.sample(28);
  expect(auto.level).toBe(1);
  for (let i = 0; i < 5; i++) auto.sample(16);
  expect(auto.level).toBe(1);
  auto.sample(16);
  expect(auto.level).toBe(2);
});
it("observes movement, attacks and injuries without altering units or saves", () => {
  const a = unit("U23", 10, b),
    d = unit("U23", 11, b),
    g = { nations: [{ units: [a, d] }] } as Game;
  const record = observeOrders(g);
  a.mp = 0;
  a.xp++;
  a.at = 12;
  d.hp -= 20;
  const copy = structuredClone(g);
  record();
  expect(action(a, performance.now())).toMatchObject({
    attack: true,
    from: 10,
  });
  expect(action(d, performance.now())?.hit).toBe(true);
  expect(action(a, performance.now() + 1000)).toBeUndefined();
  expect(g).toEqual(copy);
});
