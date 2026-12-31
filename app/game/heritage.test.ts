import {
  answerArt,
  offerArt,
  artQuote,
  gallery,
  moveWork,
  tradeArt,
} from "./heritage";
import { discover } from "./contacts";
import { move } from "./engine";
import { genre } from "./heritage";
import { getNeighbors } from "../engine/hex";
import { reason, price } from "./engine";
import { capacity, travel, accepts, returnsFor } from "./heritage";
import { expect, it } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { start, income, territory, unit } from "./engine";
import { firstContact, formal } from "./diplomacy";
import { draft, answer, send } from "./accords";
import { standard as b } from "./rules";
import { readGame } from "./save";
import { victory } from "./turn";
import { order } from "./orders";
import {
  recruit,
  activate,
  place,
  curate,
  collection,
  theme,
  exchange,
  progress,
  field,
  bilateral,
  cultureTurn,
  earn,
  connection,
  reconcile,
  candidate,
  project,
} from "./heritage";
import { pool } from "../engine/heritage";
const w = generateWorld({
  ...defaults,
  width: 50,
  height: 36,
  seed: "concert",
});
function fixture() {
  const g = start(w, b),
    h = g.heritage;
  for (const [i, n] of g.nations.entries()) {
    n.known = ["T01", "T02", "T03", "T04", "C9", "C24", "T118"];
    n.gold = 1000;
    h.pools[i] = pool();
    g.diplomacy.factions[n.factionId].controller = "human";
    n.cities[0].built.push("D6", "D4", "B33", "B63", "B62", "B64");
  }
  const [n, o] = g.nations,
    a = n.factionId,
    d = o.factionId,
    c = n.cities[0];
  function contact() {
    firstContact(g, a, d, "intro");
  }
  function sign(k: "culture" | "openBorders") {
    expect(send(g, a, d, draft(k))).toBe(true);
    expect(answer(g, g.diplomacy.intentions.at(-1)!.id, d, true)).toBe(true);
  }
  return { g, h, n, o, a, d, c, contact, sign };
}
it("resolves competition once and preserves overflow, charges and themed slots", () => {
  const { g, h, c, n } = fixture();
  h.pools[0].points.Writer = 300;
  h.pools[1].points.Writer = 150;
  cultureTurn(w, g, b, true);
  expect(h.hall.Writer0.owner).toBe(0);
  expect(h.pools[1].points.Writer).toBe(150);
  expect(activate(w, g, b, 1, "Writer0", c.at)).toBe(false);
  expect(activate(w, g, b, 0, "Writer0", c.at)).toBe(true);
  expect(activate(w, g, b, 0, "Writer0", c.at)).toBe(false);
  expect(place(g, 0, "Writer0-1", c.at, "B63")).toBe(false);
  curate(g, 0);
  expect(theme(collection(g, c, "B33"), 2)).toBe("Retrospective");
  expect(
    income(w, g, b, n, c).sources.some((s) => s.name === "Retrospective"),
  ).toBe(true);
  const copy = readGame(g, w, b);
  cultureTurn(w, copy, b, true);
  expect(copy.heritage).toEqual(h);
});
it("preserves legacy progress and gates patronage and eras", () => {
  const { g, n } = fixture();
  n.known = [];
  n.renown = 50;
  const raw = JSON.parse(JSON.stringify(g));
  delete raw.heritage;
  const copy = readGame(raw, w, b);
  expect(copy.nations[0].renown).toBe(50);
  expect(recruit(copy, b, 0, "Writer0", "gold")).toBe(false);
  n.known = ["T118"];
  expect(recruit(g, b, 0, "Writer0", "gold")).toBe(false);
  g.heritage.pools[0].points.Writer = 100;
  expect(recruit(g, b, 0, "Writer0")).toBe(true);
  expect(n.renown).toBe(50);
  expect(recruit(g, b, 0, "Writer0", "gold")).toBe(false);
  expect(candidate(g, b, 0, "Writer").person.id).toBe("Writer1");
});
it("science and culture specializations independently generate and activate", () => {
  const { g, h, n, c } = fixture();
  const { land, y } = income(w, g, b, n, c);
  earn(g, b, 0, c, y, land);
  expect(h.pools[0].points.Scientist).toBeGreaterThan(0);
  for (const role of ["Scientist", "Musician", "Artist"])
    h.pools[0].points[role] = 500;
  cultureTurn(w, g, b, true);
  expect(n.points.Science).toBe(120);
  expect(Object.keys(h.works)).toHaveLength(2);
  expect(h.hall.Artist0.left).toBe(1);
});
it("protects foreign sites and retires spent excavators", () => {
  const { g, h, n, o, contact, sign } = fixture(),
    j = o.cities[0].at;
  n.seen.push(j);
  h.sites[j] = { era: 1, dug: false, origin: 1 };
  expect(field(w, g, n, j)).toBe(false);
  contact();
  sign("culture");
  g.turn += 10;
  sign("openBorders");
  const u = unit("U9", j, b);
  n.units.push(u);
  u.charges = 1;
  order(w, g, n, u, b)?.run();
  expect(n.units.includes(u)).toBe(false);
  expect(field(w, g, n, j)).toBe(false);
  expect(readGame(g, w, b).heritage.works["site" + j].origin).toBe(1);
});
it("loans, returns and exchanges unique works under cultural agreements", () => {
  const { g, h, n, o, contact, sign } = fixture();
  contact();
  sign("culture");
  for (const [i, x] of [n, o].entries()) {
    h.pools[i].points.Writer = 300;
    expect(recruit(g, b, i, "Writer" + i)).toBe(true);
    activate(w, g, b, i, "Writer" + i, x.cities[0].at);
  }
  g.diplomacy.factions[o.factionId].controller = "ai";
  expect(exchange(g, 0, 1, "Writer0-2", "loan")).toBe(true);
  expect(exchange(g, 0, 1, "Writer0-2", "Writer1-2")).toBe(false);
  const copy = readGame(g, w, b);
  copy.turn += 10;
  reconcile(copy);
  copy.diplomacy.factions[o.factionId].controller = "human";
  expect(offerArt(copy, b, 0, 1, ["Writer0-2"], ["Writer1-2"], 0)).toBe(true);
  expect(answerArt(copy, b, 1, true)).toBe(true);
  expect(copy.heritage.works["Writer1-2"].owner).toBe(0);
});
it("parks, access, preservation and festivals affect yields", () => {
  const { g, n, c } = fixture(),
    map = structuredClone(w),
    land = territory(map, g, c),
    j = land.find((x) => x !== c.at)!;
  map.tiles[j].wonder = "Test";
  const before = connection(g, land, c);
  g.roads[j] = "Road";
  expect(connection(g, land, c)).toBeGreaterThan(before);
  expect(field(map, g, n, j, true, true)).toBe(true);
  expect(field(map, g, n, j, true, true)).toBe(false);
  expect(project(g, 0, c.at, true)).toBe(true);
  expect(project(g, 0, c.at, false)).toBe(true);
  expect(income(map, g, b, n, c).y.Tourism).toBeGreaterThan(15);
});
it("counts directional influence once, responds to wars and requires all rivals over time", () => {
  const { g, h, a, d, contact, sign, n } = fixture();
  h.pools[0].visitors = 5000;
  contact();
  const rate = bilateral(g, b, 0, 1).rate;
  sign("openBorders");
  expect(bilateral(g, b, 0, 1).rate).toBeGreaterThan(rate);
  cultureTurn(w, g, b);
  expect(h.pools[1].defense).toBe(true);
  expect(progress(g, b, 0).ready).toBe(false);
  expect(h.pools[1].reach[0]).toBe(0);
  expect(formal(g, a, d, "war")).toBe(true);
  expect(bilateral(g, b, 0, 1).rate).toBe(0);
  for (const o of g.nations.slice(2)) firstContact(g, a, o.factionId, "intro");
  for (let k = 0; k < 5; k++) {
    expect(victory(g, b, n)).toBe("");
    g.turn++;
    cultureTurn(w, g, b);
  }
  expect(victory(g, b, n)).toBe("Cultural");
  h.rules.victory = false;
  expect(victory(g, b, n)).toBe("");
});

it("blocks ordinary training and resolves simultaneous progress without player priority", () => {
  const { g, h, n, c } = fixture();
  for (const id of [
    "U22",
    ...Array.from({ length: 9 }, (_, j) => "U" + (91 + j)),
  ])
    expect(reason(w, g, b, n, c, b.by[id])).toBeTruthy();
  g.turn = g.nations.length - 1;
  h.pools[0].points.Writer = h.pools[1].points.Writer = 250;
  cultureTurn(w, g, b);
  expect(h.hall.Writer0.owner).toBe(1);
  expect(recruit(g, b, 0, "Writer0")).toBe(false);
  expect(h.pools[0].points.Writer).toBe(250);
  g.turn++;
  cultureTurn(w, g, b);
  expect(h.hall.Writer1.owner).toBe(0);
  expect(n.units.filter((u) => u.person === "Writer1")).toHaveLength(1);
  expect(h.hall.Writer1.left).toBe(2);
});
it("reserves exactly one founding place, releases it on loss and never spends twice", () => {
  const { g, n, o } = fixture();
  g.spirit.rules.limit = 1;
  const cost = candidate(g, b, 0, "Prophet").cost;
  n.points.Faith = cost - 1;
  o.points.Faith = cost;
  expect(recruit(g, b, 0, "Prophet1")).toBe(false);
  n.points.Faith++;
  expect(recruit(g, b, 0, "Prophet1")).toBe(true);
  expect(n.points.Faith).toBe(0);
  expect(capacity(g)).toEqual({ founded: 0, reserved: 1, remaining: 0 });
  expect(recruit(g, b, 1, "Prophet0")).toBe(false);
  n.units = n.units.filter((u) => !u.person);
  reconcile(g);
  cultureTurn(w, g, b);
  expect(o.units.some((u) => u.person === "Prophet0")).toBe(true);
  expect(o.points.Faith).toBe(0);
});
it("requires a physical journey, preserves damaged collections and transfers provenance", () => {
  const { g, n, o, c, h } = fixture();
  const j = getNeighbors(w, w.tiles[c.at]).find(
    (j) =>
      n.seen.includes(j) &&
      !["Ocean", "Coast"].includes(w.tiles[j].terrain) &&
      w.tiles[j].relief !== "Mountain",
  )!;
  c.built = ["W5"];
  c.sites.W5 = j;
  h.pools[0].points.Writer = 200;
  expect(recruit(g, b, 0, "Writer0")).toBe(true);
  const u = n.units.at(-1)!,
    publish = () => activate(w, g, b, 0, "Writer0", c.at);
  expect(publish()).toBe(false);
  expect(travel(w, g, b, 0, u, [j])).toBe(true);
  expect(publish()).toBe(true);
  const key = j + ":W5",
    present = () =>
      income(w, g, b, n, c).sources.some((x) => x.name === "Iliad");
  expect(present()).toBe(true);
  g.damage[key] = { mode: "damaged", hp: 10 };
  expect(present()).toBe(false);
  expect(publish()).toBe(false);
  expect(u.charges).toBe(1);
  delete g.damage[key];
  expect(present()).toBe(true);
  expect(publish()).toBe(true);
  expect(n.units).not.toContain(u);
  o.cities.push(n.cities.shift()!);
  reconcile(g);
  expect(h.works["Writer0-2"]).toMatchObject({
    owner: 1,
    origin: 0,
    creator: "Writer0",
    building: "W5",
    city: c.at,
  });
});
it("respects full slots, sacred music, transfers and stable migration", () => {
  const { g, n, c, h } = fixture();
  c.built = ["W12"];
  h.pools[0].points.Musician = 300;
  expect(recruit(g, b, 0, "Musician0")).toBe(true);
  expect(activate(w, g, b, 0, "Musician0", c.at)).toBe(true);
  const song = h.works["Musician0-2"];
  expect(returnsFor(song)).toEqual([2, 2, 1]);
  expect(accepts("Sacred", { role: "Musician", title: "Ninth Symphony" })).toBe(
    false,
  );
  c.built.push("B13");
  expect(place(g, 0, "Musician0-2", c.at, "B13")).toBe(true);
  c.built = ["B13"];
  expect(activate(w, g, b, 0, "Musician0", c.at)).toBe(false);
  expect(h.hall.Musician0.left).toBe(1);
  n.units.pop();
  h.mapped = false;
  const copy = readGame(g, w, b),
    again = readGame(copy, w, b);
  expect(
    again.nations[0].units.filter((u) => u.person === "Musician0"),
  ).toHaveLength(1);
  expect(again.heritage).toEqual(copy.heritage);
  expect(Object.keys(again.heritage.works)).toEqual(["Musician0-2"]);
});
it("bounds construction, pays merchants once and grants naval leadership only at a harbor", () => {
  const { g, n, c, h } = fixture();
  c.built.push("D3", "D8");
  const ship = unit("U50", c.at, b);
  const boat = unit("U49", c.at, b);
  n.units.push(ship, boat);
  for (const role of ["Engineer", "Merchant", "Admiral"]) {
    h.pools[0].points[role] = 500;
    expect(recruit(g, b, 0, role + "0")).toBe(true);
  }
  expect(activate(w, g, b, 0, "Engineer0", c.at)).toBe(false);
  c.queue = ["B14"];
  expect(activate(w, g, b, 0, "Engineer0", c.at)).toBe(true);
  expect(c.work).toBe(price(w, g, b, n, b.by.B14));
  expect(activate(w, g, b, 0, "Engineer0", c.at)).toBe(false);
  expect(activate(w, g, b, 0, "Merchant0", c.at)).toBe(true);
  expect(activate(w, g, b, 0, "Merchant0", c.at)).toBe(false);
  expect(n.gold).toBe(1200);
  expect(activate(w, g, b, 0, "Admiral0", c.at)).toBe(true);
  expect(ship.xp).toBe(20);
  expect(boat.xp).toBe(0);
  const loaded = readGame(g, w, b);
  expect(loaded.nations[0].units.some((u) => u.person)).toBe(false);
  expect(loaded.nations[0].gold).toBe(1200);
});

it.each(["Ancient Ruins", "Buried Settlement"])(
  "grants %s on entry once globally, leaving an excavation",
  (name) => {
    const map = structuredClone(w),
      { g, n, o, c } = fixture();
    const j = getNeighbors(map, map.tiles[c.at])[0];
    Object.assign(map.tiles[j], {
      terrain: "Plains",
      relief: "Flat",
      resource: name,
    });
    g.heritage.sites[j] = { dug: false, era: 0 };
    delete g.heritage.discoveries["site:" + j];
    n.seen.push(j);
    discover(map, g, b, n);
    const before = n.gold;
    expect(g.heritage.discoveries["site:" + j]).toBeUndefined();
    expect(move(map, g, b, n, n.units[0], j)).toBe(true);
    expect(n.gold - before).toBe(name === "Ancient Ruins" ? 30 : 20);
    expect(g.heritage.sites[j].dug).toBe(false);
    const other = o.gold;
    o.units[0].at = j;
    discover(map, g, b, o);
    expect(o.gold).toBe(other);
    expect(readGame(g, map, b).nations[0].gold).toBe(n.gold);
  },
);
it("rewards the first observer once across a multi-hex natural wonder", () => {
  const map = structuredClone(w),
    { g, n, o } = fixture();
  const [a, z] = map.tiles.slice(-2);
  a.wonder = z.wonder = "Eternal Falls";
  const initial = o.points.Culture || 0,
    second = n.points.Culture || 0;
  o.seen.push(a.id, z.id);
  discover(map, g, b, o);
  n.seen.push(z.id);
  discover(map, g, b);
  expect(o.points.Culture).toBe(initial + 20);
  expect(n.points.Culture || 0).toBe(second);
  expect(g.heritage.discoveries["wonder:Eternal Falls"].by).toBe(o.factionId);
});
it("lets artists choose religious art first and preserves the remaining work after reload", () => {
  const { g, c, h } = fixture();
  h.pools[0].points.Artist = 250;
  c.built = ["W12"];
  expect(recruit(g, b, 0, "Artist0")).toBe(true);
  expect(activate(w, g, b, 0, "Artist0", c.at, "W12", "Mona Lisa")).toBe(false);
  expect(activate(w, g, b, 0, "Artist0", c.at, "W12", "The Last Supper")).toBe(
    true,
  );
  const copy = readGame(g, w, b);
  expect(activate(w, copy, b, 0, "Artist0", c.at, "W12")).toBe(false);
  copy.nations[0].cities[0].built.push("B62");
  expect(activate(w, copy, b, 0, "Artist0", c.at, "B62")).toBe(true);
  expect(copy.heritage.works["Artist0-1"].title).toBe("Mona Lisa");
});
it("keeps Mozart's sacred music in religious venues and Rodin's sculpture in art venues", () => {
  const { g, c, h } = fixture();
  h.exclude = [
    "Artist0",
    "Artist1",
    "Artist2",
    "Musician0",
    "Musician1",
    "Musician2",
  ];
  h.pools[0].points.Artist = h.pools[0].points.Musician = 500;
  c.built.push("W12");
  expect(recruit(g, b, 0, "Artist4")).toBe(true);
  expect(recruit(g, b, 0, "Musician4")).toBe(true);
  expect(activate(w, g, b, 0, "Musician4", c.at, "W12")).toBe(true);
  expect(genre(h.works["Musician4-2"])).toBe("Sacred Music");
  expect(activate(w, g, b, 0, "Musician4", c.at, "W12")).toBe(false);
  expect(activate(w, g, b, 0, "Musician4", c.at, "B64")).toBe(true);
  expect(activate(w, g, b, 0, "Artist4", c.at, "B62")).toBe(true);
  expect(genre(h.works["Artist4-2"])).toBe("Sculpture");
});

it("previews theme loss and swaps into full venues without automatic reshuffling", () => {
  const { g, h, c } = fixture();
  h.pools[0].points.Writer = 300;
  cultureTurn(w, g, b, true);
  activate(w, g, b, 0, "Writer0", c.at);
  curate(g, 0);
  const k = "Writer0-2",
    other = "Writer0-1";
  expect(
    gallery(w, g, b)
      .options(k)
      .find((m) => m.id === "D6"),
  ).toMatchObject({ culture: -4, tourism: -6 });
  place(g, 0, other, c.at, "D6");
  h.auto = ["Curate"];
  const swap = gallery(w, g, b)
    .options(k)
    .find((m) => m.swap === other)!;
  expect(moveWork(g, b, swap)).toBe(true);
  expect(h.auto).toEqual([]);
  expect(h.works[k].building).toBe("D6");
  expect(readGame(g, w, b).heritage.works[other].building).toBe("B33");
});
it("trades displayed bundles only with contact, ownership and sufficient funds", () => {
  const { g, h, n, o, c, contact } = fixture();
  h.pools[0].points.Writer = 300;
  cultureTurn(w, g, b, true);
  activate(w, g, b, 0, "Writer0", c.at);
  curate(g, 0);
  const keys = Object.keys(h.works);
  expect(keys.length).toBe(2);
  expect(tradeArt(g, b, 1, keys, [])).toBe(false);
  contact();
  o.gold = 0;
  expect(tradeArt(g, b, 1, keys, [])).toBe(false);
  o.gold = 1000;
  expect(tradeArt(g, b, 1, [...keys, ...keys], [])).toBe(false);
  expect(tradeArt(g, b, 1, keys, [])).toBe(false);
  expect(offerArt(g, b, 0, 1, keys, [], 140)).toBe(true);
  expect(n.gold).toBe(1000);
  expect(answerArt(g, b, 1, true)).toBe(true);
  expect(n.gold).toBe(1140);
  expect(o.gold).toBe(860);
  expect(tradeArt(g, b, 1, keys, [])).toBe(false);
  expect(offerArt(g, b, 0, 1, [], keys, -140)).toBe(true);
  expect(answerArt(g, b, 1, true)).toBe(true);
  expect(n.gold).toBe(1000);
  expect(readGame(g, w, b).heritage.works[keys[0]].city).toBe(c.at);
});

function museum() {
  const f = fixture(),
    { h, g, o, contact } = f;
  contact();
  h.pools[0].points.Writer = 300;
  expect(recruit(g, b, 0, "Writer0")).toBe(true);
  h.pools[1].points.Writer = 300;
  expect(recruit(g, b, 1, "Writer1")).toBe(true);
  activate(w, g, b, 1, "Writer1", o.cities[0].at);
  const key = "Writer1-2";
  g.diplomacy.factions[o.factionId].controller = "ai";
  o.profile.primary = "industry";
  o.profile.objective = "industry";
  return { ...f, key };
}
it("negotiates AI counteroffers, preserves provenance and rejects stale offers", () => {
  const { g, n, o, key, h } = museum(),
    x = h.works[key],
    prior = structuredClone(x);
  const q = artQuote(g, 1, [], [key], b, 0);
  expect(q.counter).toBeLessThan(0);
  expect(tradeArt(g, b, 1, [], [key], 0)).toBe(false);
  expect(x).toEqual(prior);
  expect(tradeArt(g, b, 1, [], [key], q.counter)).toBe(true);
  expect(n.gold).toBe(1000 + q.counter!);
  expect(n.gold + o.gold).toBe(2000);
  expect(tradeArt(g, b, 1, [], [key], q.counter)).toBe(false);
  expect(readGame(g, w, b).heritage.works[key]).toMatchObject({
    owner: 0,
    city: n.cities[0].at,
    origin: prior.origin,
    title: prior.title,
    creator: prior.creator,
    turn: prior.turn,
  });
});
it("refuses sacred and culturally irreplaceable works, hostile requests and wartime transfers regardless of price", () => {
  const { g, n, o, h, key, a, d } = museum();
  n.gold = 100000;
  const x = h.works[key];
  o.profile.primary = "culture";
  expect(artQuote(g, 1, [], [key], b, -90000).error).toMatch(/rare/);
  x.role = "Prophet";
  expect(artQuote(g, 1, [], [key], b, -90000).error).toMatch(/sacred/);
  x.role = "Writer";
  o.profile.primary = "industry";
  const pair = Object.values(g.diplomacy.pairs).find(
    (r) => r.views[a] && r.views[d],
  )!;
  pair.views[d].opinion = -100;
  expect(artQuote(g, 1, [], [key], b, -90000).error).toMatch(/hostile/);
  pair.views[d].opinion = 0;
  expect(formal(g, a, d, "war")).toBe(true);
  expect(tradeArt(g, b, 1, [], [key], -90000)).toBe(false);
  expect(x.owner).toBe(1);
  expect(n.gold).toBe(100000);
});
it("checks storage and payment again on human acceptance after a reload", () => {
  const { g, n, key, h } = museum();
  expect(offerArt(g, b, 1, 0, [key], [], 200)).toBe(true);
  const saved = readGame(g, w, b),
    player = saved.nations[0];
  player.gold = 0;
  expect(answerArt(saved, b, 0, true)).toBe(false);
  player.gold = 1000;
  player.cities[0].built = ["B63"];
  expect(answerArt(saved, b, 0, true)).toBe(false);
  expect(saved.heritage.works[key]).toEqual(h.works[key]);
  expect(player.gold).toBe(n.gold);
  expect(answerArt(saved, b, 0, false)).toBe(true);
  expect(answerArt(saved, b, 0, true)).toBe(false);
});
it("accounts for outgoing works when both palaces are full", () => {
  const { g, n, o, key, h } = museum();
  activate(w, g, b, 0, "Writer0", n.cities[0].at);
  for (const [i, k] of ["Writer0-2", key].entries()) {
    const c = g.nations[i].cities[0];
    c.built = ["B13"];
    Object.assign(h.works[k], { city: c.at, building: "B13" });
  }
  expect(tradeArt(g, b, 1, [], [key], -500)).toBe(false);
  expect(tradeArt(g, b, 1, ["Writer0-2"], [key], -500)).toBe(true);
  expect(collection(g, n.cities[0], "B13")).toEqual([h.works[key]]);
  expect(collection(g, o.cities[0], "B13")).toEqual([h.works["Writer0-2"]]);
});
