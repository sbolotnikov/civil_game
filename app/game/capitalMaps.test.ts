import { it, expect } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { getTilesInRadius } from "../engine/hex";
import { start, city } from "./engine";
import { standard as b } from "./rules";
import { firstContact, formal, relation } from "./diplomacy";
import { readGame } from "./save";
import { proposeMap, mapTurn, mapOffer, answerMap } from "./capitalMaps";
const w = generateWorld({
  ...defaults,
  width: 60,
  height: 38,
  seed: "couriers",
});
function fixture() {
  const g = start(w, b),
    [n, o] = g.nations,
    a = n.factionId,
    d = o.factionId;
  n.seen = [n.cities[0].at];
  o.seen = [o.cities[0].at];
  expect(proposeMap(w, g, 0, 1, "share")).toBe(false);
  firstContact(g, a, d, "intro");
  const r = relation(g, a, d)!;
  return { g, n, o, a, d, r };
}
it("human consent and saved requests reveal exactly a city and one ring", () => {
  const { g, n, o } = fixture();
  expect(proposeMap(w, g, 1, 0, "mutual")).toBe(true);
  expect(n.seen).toHaveLength(1);
  const saved = readGame(g, w, b);
  expect(answerMap(w, saved, 0, 1, true)).toBe(true);
  expect(new Set(saved.nations[0].seen)).toEqual(
    new Set([...n.seen, ...getTilesInRadius(w, w.tiles[o.cities[0].at], 1)]),
  );
  expect(saved.nations[1].seen).toHaveLength(8);
  expect(answerMap(w, g, 0, 1, false)).toBe(true);
  expect(o.seen).toHaveLength(1);
  expect(n.seen).toHaveLength(1);
});
it("uses personality, trust, contact and war to decide map exchanges", () => {
  const { g, n, o, r, a, d } = fixture();
  o.profile.behavior.trust = 0;
  o.profile.behavior.caution = 100;
  o.profile.style = "Cautious";
  expect(proposeMap(w, g, 0, 1, "mutual")).toBe(true);
  expect(mapOffer(g, 0, 1)?.status).toBe("declined");
  expect(n.seen).toHaveLength(1);
  g.turn++;
  r.views[d].trust = 95;
  o.profile.style = "Cooperative";
  o.profile.behavior.trust = 100;
  expect(proposeMap(w, g, 0, 1, "request")).toBe(true);
  expect(n.seen.length).toBeGreaterThan(1);
  expect(o.seen.length).toBe(1);
  expect(formal(g, a, d, "war")).toBe(true);
  expect(proposeMap(w, g, 0, 1, "share")).toBe(false);
});
it("expires stale capital information without tracking a relocated capital", () => {
  const { g, o, n } = fixture();
  proposeMap(w, g, 1, 0, "mutual");
  const relocated = g.nations[2].cities[0].at;
  o.cities.unshift(city(relocated, "New Seat", true));
  expect(answerMap(w, g, 0, 1, true)).toBe(false);
  expect(n.seen).not.toContain(relocated);
  expect(proposeMap(w, g, 1, 0, "share")).toBe(true);
  expect(answerMap(w, g, 0, 1, true)).toBe(true);
  o.cities.shift();
  expect(n.seen).not.toContain(o.cities[0].at);
  expect(mapOffer(g, 0, 1)).toBeUndefined();
});
it("sends a cooperative AI invitation and migrates a legacy office", () => {
  const { g, d, r } = fixture();
  r.views[d].trust = 100;
  mapTurn(w, g);
  expect(mapOffer(g, 0, 1)?.status).toBe("pending");
  const old = JSON.parse(JSON.stringify(g));
  delete old.diplomacy.office.maps;
  delete old.diplomacy.office.art;
  expect(readGame(old, w, b).diplomacy.office).toMatchObject({
    maps: {},
    art: {},
  });
});
