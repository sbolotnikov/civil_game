import { expect, it } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { periods, scales, view } from "../engine/architecture";
import { standard as b } from "./rules";
import { city, start } from "./engine";
import { readGame } from "./save";
import { defaults as layers } from "./Layers";
import {
  artStack,
  baseKey,
  density,
  development,
  entries,
  observe,
  period,
  resolveView,
  sight,
  sources,
  types,
  views,
} from "./architecture";
const w = generateWorld({ ...defaults, width: 50, height: 36, seed: "Roof" });
it("maps ten eras, growth and decline into the complete matrix", () => {
  expect(Array.from({ length: 10 }, (_, i) => period(i))).toEqual([
    "ancient",
    "ancient",
    "ancient",
    "medieval",
    "medieval",
    "industrial",
    "industrial",
    "modern",
    "modern",
    "modern",
  ]);
  expect([1, 4, 5, 9, 10, 55, 2].map(density)).toEqual([
    "small",
    "small",
    "medium",
    "medium",
    "large",
    "large",
    "small",
  ]);
  expect([0, 1, 2, 3, 4].map(development)).toEqual(
    scales.slice(0, 3).concat(["medium", "large"]),
  );
  const keys = new Set();
  for (let i = 0; i < types.length; i++)
    for (const era of periods)
      for (const density of scales.slice(1)) {
        const v = view.parse({ type: i ? "D" + i : "city", density, era }),
          key = baseKey(v, layers);
        expect(entries[key]).toMatch(/^\/assets\//);
        keys.add(key);
      }
  expect(keys.size).toBe(264);
});
it("separates sites, foundations, queues, buildings and population", () => {
  const g = start(w, b),
    n = g.nations[0],
    c = n.cities[0],
    j = c.at + 1;
  c.pop = 17;
  c.plans.D3 = j;
  c.queue = ["D3"];
  c.work = 2;
  const before = views(w, g, b);
  expect(before.get(j)?.density).toBe("empty");
  expect(before.get(c.at)?.density).toBe("large");
  c.sites.D3 = j;
  c.built.push("D3", "B42", "B33");
  c.queue = ["B43"];
  const current = () => resolveView(w, g, b, n, c, "D3", j);
  expect(current()).toMatchObject({
    building: "B43",
    density: "small",
    landmarks: ["B42"],
  });
  c.built.push("B43", "B44");
  c.queue = [];
  expect(current().density).toBe("medium");
  c.pop = 2;
  c.built.push("B45");
  expect(current().density).toBe("large");
  expect(current().building).toBe("");
  expect(views(w, g, b).get(c.at)?.density).toBe("small");
});
it("uses ownership accents, actual affiliations, preservation and repaired conditions", () => {
  const g = start(w, b),
    [n, o] = g.nations,
    c = n.cities[0];
  c.built.push("B18", "W1");
  c.hp = 30;
  g.heritage.protected.push(c.at);
  const a = resolveView(w, g, b, n, c, "city", c.at);
  expect(a.walls && a.capital && a.protected).toBe(true);
  const urls = (v: typeof a) => artStack(v, layers, 60).flatMap((l) => l.urls);
  expect(urls(a)).toContain(entries.damage);
  expect(urls(a).some((k) => k.includes("wonder_pack"))).toBe(true);
  c.hp = 100;
  o.cities.push(n.cities.shift()!);
  const captured = resolveView(w, g, b, o, c, "city", c.at);
  expect(captured.flag).not.toBe(a.flag);
  expect(urls(captured)).not.toContain(entries.damage);
  expect(captured.landmarks).toContain("W1");
  g.spirit.faiths[0] = {
    name: "Star",
    founder: "F1",
    follower: "L1",
    worship: "Study houses",
    enhancement: "Living tradition",
    symbol: "*",
    holy: c.at,
    turn: 1,
    prophet: "Scenario",
    reformed: 0,
  };
  c.followers = { 0: 1 };
  expect(resolveView(w, g, b, o, c, "D5", c.at).faith).toBe("*");
});
it("retains the last visible foreign skyline through save and reload", () => {
  const g = start(w, b),
    [n, o] = g.nations,
    c = o.cities[0];
  n.units[0].at = c.at;
  n.seen.push(c.at);
  observe(w, g, b);
  expect(sight(w, g, b).has(c.at)).toBe(true);
  n.units[0].at = n.cities[0].at;
  c.pop = 22;
  c.built.push("B19");
  o.known = ["T118"];
  expect(sight(w, g, b).has(c.at)).toBe(false);
  const h = readGame(g, w, b);
  expect(views(w, h, b).get(c.at)).toMatchObject({
    pop: 1,
    era: "ancient",
    walls: false,
  });
  h.nations[0].units[0].at = c.at;
  observe(w, h, b);
  expect(views(w, h, b).get(c.at)?.pop).toBe(22);
});
it("supports legacy graphics, all settlement stages and cosmetic overrides without mutating a city", () => {
  const g = start(w, b),
    n = g.nations[0],
    c = n.cities[0],
    copy = structuredClone(c);
  const v = resolveView(
    {
      ...w,
      architecture: { [c.at]: { era: "modern", density: "large", hp: 20 } },
    },
    g,
    b,
    n,
    c,
    "city",
    c.at,
  );
  expect(baseKey(v, layers)).toBe("city_modern_large");
  expect(sources(v, { ...layers, dynamic: false })).toEqual(["/game/city.svg"]);
  for (let stage = 0; stage <= 4; stage++)
    expect(
      entries[baseKey({ ...v, type: "settlement", stage }, layers)],
    ).toBeTruthy();
  expect(c).toEqual(copy);
  const raw = JSON.parse(JSON.stringify(g));
  delete raw.observed;
  expect(readGame(raw, w, b).observed).toBeDefined();
});
it("indexes up to 1000 cities with four districts each", () => {
  const g = start(w, b),
    n = g.nations[0];
  const map = generateWorld({
    ...defaults,
    width: 120,
    height: 80,
    seed: "Crowds",
  });
  g.nations = [n];
  for (const count of [100, 250, 500, 1000]) {
    n.cities = Array.from({ length: count }, (_, i) => {
      const c = city(i * 6, "Test " + i);
      c.pop = 1 + (i % 15);
      c.built.push("D3", "D4", "D5", "D6", "B42", "B33", "B2", "B60");
      c.sites = { D3: c.at + 1, D4: c.at + 2, D5: c.at + 3, D6: c.at + 4 };
      return c;
    });
    const time = performance.now(),
      index = views(map, g, b);
    expect(index.size).toBe(count * 5);
    console.log(
      "Architecture index",
      count,
      Math.round(performance.now() - time),
      "ms",
    );
  }
}, 60000);
