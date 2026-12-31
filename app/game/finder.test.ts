import { expect, it } from "vitest";
import { standard as b } from "./rules";
import { start } from "./engine";
import { generateWorld } from "../engine/generate";
import { defaults, deserializeWorld, serializeWorld } from "../engine/model";
import { surveyDeposits } from "./Finder";
it("checks exploration and supply unlocks before counting a saved deposit", () => {
  const w = generateWorld({ ...defaults, width: 44, height: 28, abundance: 0 }),
    g = start(w, b),
    n = g.nations[0],
    j = n.cities[0].at;
  w.generatorVersion = "1.2";
  w.tiles[j].resource = "Iron";
  w.tiles[j + 1].resource = "Iron";
  n.seen = [j, j];
  n.known = [];
  expect(surveyDeposits(w, g, b).size).toBe(0);
  const saved = deserializeWorld(serializeWorld(w));
  expect(saved.tiles).toEqual(w.tiles);
  n.known.push("T25");
  expect(surveyDeposits(saved, g, b).get("Iron")).toEqual([
    { j, distance: 0, holder: "Your territory" },
  ]);
  n.seen.push(j + 1);
  expect(surveyDeposits(saved, g, b).get("Iron")).toHaveLength(2);
});
