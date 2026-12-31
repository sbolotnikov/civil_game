import { it, expect } from "vitest";
import { defaults, water, type World } from "./model";
import { generateWorld } from "./generate";
import { access, groups, landNetwork, late, modes } from "./distribution";
import { getHexDistance } from "./hex";
import { resourceIssue } from "./catalog";
import cfg from "../../public/rules/distribution.json";
it.skipIf(!process.env.WORLD_SURVEY)(
  "reports matched maps by distribution mode",
  () => {
    for (const [mode, settings] of Object.entries(modes)) {
      const hits = [0, 0, 0, 0, 0];
      let total = 0,
        starts = 0,
        unreachable = 0,
        offshore = 0,
        localLate = 0,
        regions = 0,
        lateCount = 0,
        covered = 0,
        all = 0,
        lowest = 5,
        maps = 0,
        proximity = 0;
      for (const [width, height] of [
        [32, 20],
        [44, 28],
        [60, 38],
        [74, 46],
        [84, 54],
        [96, 60],
        [106, 66],
        [160, 100],
        [240, 150],
        [320, 200],
      ])
        for (const seed of ["basalt", "delta"]) {
          const w: World = generateWorld({
            ...defaults,
            ...settings,
            width,
            height,
            seed,
          });
          const capitals = w.tiles.filter((t) =>
            t.start.startsWith("Civilization"),
          );
          const land = landNetwork(w, capitals);
          maps++;
          starts += capitals.length;
          for (const t of capitals) {
            const near = [...access(w, t.id)].filter(
              ([j]) => !w.tiles[j].start,
            );
            localLate += new Set(
              near
                .filter(
                  ([i, c]) =>
                    c <= cfg.local && late.includes(w.tiles[i].resource),
                )
                .map(([i]) => w.tiles[i].resource),
            ).size;
            let count = 0;
            Object.values(groups).forEach((names, i) => {
              const costs = near
                .filter(
                  ([j, c]) =>
                    c <= (i < 2 ? cfg.local : cfg.search) &&
                    names.includes(w.tiles[j].resource),
                )
                .map(([, c]) => c);
              if (costs.length) {
                hits[i]++;
                count++;
                proximity += Math.min(...costs);
              }
            });
            if (count === 5) all++;
            lowest = Math.min(lowest, count);
          }
          for (const t of w.tiles)
            if (t.resource) {
              total++;
              if (resourceIssue(w, t)) throw Error(t.resource);
              if (late.includes(t.resource)) {
                lateCount++;
                if (water(t)) offshore++;
                else if (!land.has(t.id)) unreachable++;
              }
            }
          for (const name of late) {
            const deposits = w.tiles.filter(
              (t) =>
                !t.start && !t.wonder && t.resource === name && land.has(t.id),
            );
            regions += new Set(deposits.map((d) => d.plate)).size;
            if (
              deposits.some((t) =>
                deposits.some(
                  (o) =>
                    getHexDistance(w, t, o) >=
                    Math.max(4, Math.floor(height * cfg.separation)),
                ),
              )
            )
              covered++;
          }
        }
      console.log(
        JSON.stringify({
          mode,
          maps,
          starts,
          hits,
          all,
          lowest,
          total,
          proximity,
          lateCount,
          unreachable,
          offshore,
          localLate,
          regions,
          covered,
        }),
      );
      expect(starts).toBeGreaterThan(0);
    }
  },
  600000,
);

it("scores passable terrain and ignores a deposit across a ridge", () => {
  const w = generateWorld({ ...defaults, width: 44, height: 28 });
  const origin = 500;
  for (const t of w.tiles) {
    t.terrain = "Grassland";
    t.relief = "Mountains";
    t.features = [];
  }
  w.tiles[origin].relief = "Flatland";
  w.tiles[origin + 2].relief = "Flatland";
  expect(access(w, origin).has(origin + 2)).toBe(false);
  w.tiles[origin + 1].relief = "Hills";
  w.tiles[origin + 1].features = ["Woods"];
  expect(access(w, origin).get(origin + 2)).toBe(4);
});
it("balances marked starts while keeping imported resource overrides", () => {
  const s = { ...defaults, width: 60, height: 38, seed: "delta" };
  const w = generateWorld(s);
  const marked = w.tiles.filter((t) => t.start.startsWith("Civilization"));
  expect(marked).toHaveLength(8);
  for (const t of marked) {
    const reach = access(w, t.id);
    for (const [key, names] of Object.entries(groups)) {
      const limit = ["food", "construction"].includes(key)
        ? cfg.local
        : cfg.search;
      expect(
        [...reach].some(
          ([j, d]) =>
            d <= limit &&
            !w.tiles[j].start &&
            names.includes(w.tiles[j].resource),
        ),
        key,
      ).toBe(true);
    }
  }
  for (const t of w.tiles)
    if (t.resource === "Iron") {
      t.resource = "";
      t.locks.push("Resources");
    }
  const next = generateWorld(s, undefined, w, true, undefined, ["Resources"]);
  expect(
    next.tiles.some((t) => t.locks.includes("Resources") && !!t.resource),
  ).toBe(false);
});
