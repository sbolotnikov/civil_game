import { it, expect } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { start, city } from "./engine";
import { standard as b } from "./rules";
import { turn, victory } from "./turn";
import { resume } from "./victory";
import { readGame } from "./save";
const w = generateWorld({
  ...defaults,
  width: 36,
  height: 26,
  seed: "Continuum",
});
it("keeps the winning turn and standings through continuation and reload", () => {
  const g = start(w, b),
    n = g.nations[0];
  g.turn = 115;
  for (const o of g.nations.slice(1).filter((x) => !x.minor)) {
    const at = o.cities[0].at;
    n.cities.push(o.cities.shift()!);
    o.cities.push(city((at + 1) % w.tiles.length, "Refuge"));
  }
  turn(w, g, b);
  expect(g.result).toMatchObject({
    turn: 115,
    winner: n.name,
    type: "Military",
  });
  const raw = JSON.parse(JSON.stringify(g)),
    loaded = readGame(raw, w, b);
  expect(loaded.result).toEqual(g.result);
  delete raw.result;
  expect(readGame(raw, w, b).result?.turn).toBe(115);
  expect(resume(loaded)).toBe(true);
  expect(resume(loaded)).toBe(false);
  loaded.nations[0].units[0].mp = 0;
  turn(w, loaded, b);
  expect(loaded.nations[0].units[0].mp).toBeGreaterThan(0);
  expect(loaded.turn).toBe(117);
  expect(loaded.winner).toBe("");
  expect(loaded.log.filter((x) => x.includes("Military victory"))).toHaveLength(
    1,
  );
  expect(readGame(loaded, w, b).result).toEqual(g.result);
});
it("runs AI through turns 115, 150 and 300 on Blitz without any score cutoff", () => {
  const g = start(w, b, "Blitz", -1, undefined, "Normal", 2);
  let wins = 0;
  for (let i = 1; i <= 301; i++) {
    turn(w, g, b, true);
    expect(g.turn).toBe(i + 1);
    if (g.winner) {
      wins++;
      expect(resume(g)).toBe(true);
    }
    if ([115, 150, 300].includes(i)) {
      for (const n of g.nations) expect(victory(g, b, n)).not.toBe("Score");
      expect(readGame(g, w, b).turn).toBe(i + 1);
    }
  }
  expect(wins).toBeLessThanOrEqual(1);
  expect(g.nations.some((n) => n.known.length > 5)).toBe(true);
}, 360000);
