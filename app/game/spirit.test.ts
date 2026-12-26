import { earn, profile } from "./heritage";
import { aiRecovery, recover } from "./damage";
import { planTurn } from "./planner";
import { ministry, watchReligion, worshipLock } from "./worship";
import { assign, job } from "./staff";
import { resolveView, sources } from "./architecture";
import { defaults as layers } from "./Layers";
import { getNeighbors } from "../engine/hex";
import { expect, it } from "vitest";
import { generateWorld } from "../engine/generate";
import { defaults } from "../engine/model";
import { spiritualSetup } from "../engine/religion";
import { start, unit, city, income, finish } from "./engine";
import { firstContact } from "./diplomacy";
import { standard as b } from "./rules";
import { readGame } from "./save";
import { victory } from "./turn";
import { preach, debate } from "./faith";
import { candidate, recruit, activate } from "./heritage";
import {
  ritual,
  dedicate,
  adopt,
  foundFaith,
  reform,
  majority,
  local,
  vacant,
  resolveReligion,
  spiritualPlan,
  suggested,
  religiousGoal,
  validateSpirit,
  feast,
} from "./spirit";
const w = generateWorld({ ...defaults, width: 40, height: 30, seed: "Sage" });
function fixture() {
  const g = start(w, b, "Standard", -1, undefined, "Normal", 2),
    [n, o] = g.nations,
    c = n.cities[0],
    d = o.cities[0];
  for (const x of [n, o]) {
    x.known = ["R1", "R2", "R3", "R4", "R7", "R8", "T118"];
    x.points.Faith = 500;
    x.renown = 500;
  }
  return { g, n, o, c, d, s: g.spirit };
}
function founded() {
  const f = fixture(),
    { g, c } = f;
  expect(dedicate(g, b, 0, "N14")).toBe(true);
  c.built.push("W1");
  expect(recruit(g, b, 0, "Prophet0")).toBe(true);
  expect(foundFaith(w, g, b, 0, c.at, suggested(g, b, 0))).toBe(true);
  return f;
}
it("starts a local tradition before organized religion and consumes charges once", () => {
  const { g, n, c } = fixture();
  n.known = ["R1"];
  spiritualPlan(w, g, b, 0);
  const u = n.units.find((x) => x.id === "U15")!;
  expect(ritual(w, g, b, n, u, "Pray")).toBe(true);
  expect(n.points.Faith).toBe(508);
  expect(local(g, c)).toBe(1);
  expect(ritual(w, g, b, n, u, "Pray")).toBe(false);
  u.mp = 1;
  expect(ritual(w, g, b, n, u, "Consecrate")).toBe(true);
  expect(n.units.includes(u)).toBe(false);
  expect(
    income(w, g, b, n, c).sources.some((x) => x.name === "Sacred ground"),
  ).toBe(true);
  expect(dedicate(g, b, 0, "N14")).toBe(false);
});
it("validates pantheons and preserves the unique prophet until atomic founding", () => {
  const { g, c, d, s } = fixture();
  s.rules.limit = 1;
  s.rules.exclusivity = "Exclusive";
  expect(candidate(g, b, 0, "Prophet").eligible).toBe(true);
  expect(dedicate(g, b, 0, "N14")).toBe(true);
  expect(dedicate(g, b, 1, "N14")).toBe(false);
  expect(dedicate(g, b, 0, "N13")).toBe(false);
  c.built.push("W1");
  expect(recruit(g, b, 0, "Prophet0")).toBe(true);
  const def = suggested(g, b, 0);
  expect(activate(w, g, b, 0, "Prophet0", c.at)).toBe(false);
  expect(foundFaith(w, g, b, 0, d.at, def)).toBe(false);
  expect(foundFaith(w, g, b, 0, c.at, { ...def, name: " " })).toBe(false);
  expect(g.heritage.hall.Prophet0.left).toBe(1);
  expect(foundFaith(w, g, b, 0, c.at, def)).toBe(true);
  expect(foundFaith(w, g, b, 0, c.at, def)).toBe(false);
  expect(g.heritage.hall.Prophet0.left).toBe(0);
  expect(Object.keys(g.heritage.works)).toHaveLength(1);
  expect(candidate(g, b, 1, "Prophet").eligible).toBe(false);
  expect(readGame(g, w, b).spirit.faiths[0].holy).toBe(c.at);
});
it("state religion is distinct from demographics and unit identity survives a policy change", () => {
  const { g, o, d, n } = founded();
  d.pop = 6;
  d.followers = { 0: 1 };
  expect(adopt(g, 1, 0)).toBe(true);
  expect(majority(d)).toBe(-1);
  expect(finish(w, g, b, o, d, b.by.U17)).toBe(false);
  d.built.push("D5", "B2");
  d.sites.D5 = d.at;
  expect(finish(w, g, b, o, d, b.by.U17)).toBe(true);
  const u = o.units.at(-1)!;
  expect(u.alignment).toBe(0);
  g.turn += 10;
  expect(adopt(g, 1, -1)).toBe(true);
  expect(preach(w, g, b, o, u, d)).toBe(true);
  expect(d.followers[0]).toBe(3);
  expect(vacant(d)).toBe(3);
  expect(readGame(g, w, b).nations[1].units.at(-1)?.alignment).toBe(0);
  const a = { ...unit("U16", d.at, b), alignment: 0 };
  n.units.push(a);
  expect(debate(w, g, b, n, a, d.at)).toBeUndefined();
});
it("accumulates pressure gradually and only once per turn, even across a reload", () => {
  const { g, c } = founded();
  c.pop = 8;
  resolveReligion(w, g, b);
  expect(c.followers[0]).toBe(1);
  const copy = readGame(g, w, b);
  resolveReligion(w, copy, b);
  expect(copy.spirit).toEqual(g.spirit);
  copy.turn++;
  resolveReligion(w, copy, b);
  expect(copy.nations[0].cities[0].followers[0]).toBe(2);
});
it("uses population and contact, holds stability, resets after losing the majority and excludes eliminated rivals", () => {
  const { g, n, o, d, s } = founded();
  o.cities.push(city(1, "Large"));
  o.cities[1].pop = 9;
  d.followers = { 0: 1 };
  expect(religiousGoal(g, b, 0).ready).toBe(false);
  firstContact(g, n.factionId, o.factionId, "intro");
  expect(religiousGoal(g, b, 0).ready).toBe(false);
  o.cities[1].followers = { 0: 5 };
  for (let k = 0; k < 5; k++) {
    expect(victory(g, b, n)).toBe("");
    resolveReligion(w, g, b);
    g.turn++;
  }
  expect(victory(g, b, n)).toBe("Religious");
  s.rules.victory = false;
  expect(victory(g, b, n)).toBe("");
  s.rules.victory = true;
  o.cities[1].followers = {};
  resolveReligion(w, g, b);
  expect(s.streak[0]).toBe(0);
  o.cities = [];
  expect(religiousGoal(g, b, 0).ready).toBe(false);
});
it("reforms, celebrates and retains the holy site after conquest", () => {
  const { g, n, c, o, s } = founded();
  expect(feast(g, 0, c)).toBe(true);
  expect(feast(g, 0, c)).toBe(false);
  expect(
    reform(g, b, 0, { ...s.faiths[0], enhancement: "Open sanctuaries" }),
  ).toBe(true);
  expect(
    reform(g, b, 0, { ...s.faiths[0], enhancement: "Living tradition" }),
  ).toBe(false);
  o.cities.push(n.cities.shift()!);
  expect(s.faiths[0].holy).toBe(c.at);
  expect(
    income(w, g, b, o, c).sources.some((x) => x.name === "Holy City"),
  ).toBe(true);
});
it("loads legacy affiliations and rejects invalid unit ownership references", () => {
  const { g, n } = fixture();
  n.units.push(unit("U16", n.cities[0].at, b));
  const raw = JSON.parse(JSON.stringify(g));
  delete raw.spirit;
  const migrated = readGame(raw, w, b);
  expect(migrated.spirit.faiths[0].prophet).toBe("Legacy");
  expect(migrated.nations[0].units.at(-1)?.alignment).toBe(0);
  n.units.at(-1)!.alignment = 99;
  expect(() => validateSpirit(w, g, b)).toThrow();
});
it("validates a scenario-defined religion and prevents disabled founding", () => {
  const { g } = fixture();
  const custom = start(
    {
      ...w,
      religionSetup: spiritualSetup.parse({
        players: [
          { religion: suggested(g, b, 0), pantheon: "N1", followers: { 0: 1 } },
        ],
      }),
    },
    b,
  );
  expect(readGame(custom, w, b).spirit.faiths[0].prophet).toBe("Scenario");
  g.spirit.rules.mode = "Disabled";
  expect(dedicate(g, b, 0, "N1")).toBe(false);
  resolveReligion(w, g, b);
  expect(g.spirit.processed).toBe(0);
});

it("guards without removing minorities and stores one scholar manuscript per city", () => {
  const { g, n, c } = founded();
  c.pop = 4;
  c.followers = { 0: 2, 1: 1 };
  const guard = { ...unit("U81", c.at, b), alignment: 0 },
    teacher = { ...unit("U82", c.at, b), alignment: 0 };
  n.units.push(guard, teacher);
  expect(ritual(w, g, b, n, guard, "Guard")).toBe(true);
  expect(c.followers[1]).toBe(1);
  expect(g.spirit.cities[c.at].ward).toBe(g.turn + 11);
  expect(ritual(w, g, b, n, teacher, "Teach")).toBe(true);
  teacher.mp = 1;
  expect(ritual(w, g, b, n, teacher, "Teach")).toBe(true);
  expect(n.points.Science).toBe(50);
  expect(g.heritage.works["manuscript" + c.at].title).toBe("Bimaran Casket");
  expect(Object.keys(readGame(g, w, b).heritage.works)).toHaveLength(2);
});

function sanctuary() {
  const f = founded(),
    { g, n, c, s } = f;
  n.known.push("C5", "C10", "C20", "C25", "T40", "R6");
  s.faiths[0].name = "Christianity";
  n.religion = "Christianity";
  c.pop = 5;
  c.followers = { 0: 5 };
  const at = getNeighbors(w, w.tiles[c.at])[0];
  c.sites.D5 = at;
  c.built.push("D5");
  const build = (id: string) => finish(w, g, b, n, c, b.by[id]);
  const office = () => ministry(g, b, n, c);
  const view = (age = 0) => resolveView(w, g, b, n, c, "D5", at, age);
  return { ...f, at, build, office, view };
}
it("gates worship and clergy by the operational chain and retains physical development", () => {
  const { g, n, c, at, build, office, view } = sanctuary();
  expect(build("B3")).toBe(false);
  expect(build("B2")).toBe(true);
  expect(build("B2")).toBe(false);
  expect(view().density).toBe("small");
  expect(build("B5")).toBe(false);
  expect(build("B3")).toBe(true);
  expect(view().density).toBe("medium");
  expect(build("B6")).toBe(false);
  expect(build("B5")).toBe(true);
  expect(build("B10")).toBe(false);
  expect(office().active).toBe("B5");
  expect(view().landmarks[0]).toBe("B5");
  for (const age of [0, 3, 5, 8]) {
    const v = view(age);
    expect(sources(v, layers)[0]).toContain("religion_" + v.era + "_large");
    expect(sources(v, layers)).toContain("/game/District/D5.svg");
  }
  expect(job(c, b, "D5", g)?.limit).toBe(3);
  for (let i = 0; i < 3; i++) expect(assign(c, b, "D5", 1, g)).toBe(true);
  expect(assign(c, b, "D5", 1, g)).toBe(false);
  expect(office().pressure).toBe(2.25);
  const yields = () => income(w, g, b, n, c).sources.map((x) => x.name);
  expect(yields()).toContain("Clergy services");
  for (const id of ["D5", "B2", "B3", "B5"]) {
    const key = at + ":" + id;
    g.damage[key] = { mode: "repairing", hp: 30 };
    expect(view().density).toBe("large");
    expect(office().active).toBeUndefined();
    expect(build("U21")).toBe(false);
    expect(yields()).not.toContain(b.by.B5.name);
    if (id !== "B5") expect(yields()).not.toContain("Clergy services");
    delete g.damage[key];
    expect(office().active).toBe("B5");
  }
  expect(build("U21")).toBe(true);
});
it("keeps a converted city's history and veteran clergy without stacking service bonuses", () => {
  const { g, n, c, s, build, office } = sanctuary();
  for (const k of ["B2", "B3", "B5", "U17"]) expect(build(k)).toBe(true);
  s.faiths[1] = {
    ...s.faiths[0],
    name: "Islam",
    holy: g.nations[1].cities[0].at,
  };
  s.policies[0] = "Tolerance";
  const report = watchReligion(g, b);
  c.followers = { 0: 1, 1: 4 };
  report(g);
  expect(c.conversion).toContain("Islam");
  expect(office().status("B5")).toBe("Minority");
  expect(n.units.at(-1)?.alignment).toBe(0);
  expect(s.state[0]).toBe(0);
  const sources = () => income(w, g, b, n, c).sources.map((x) => x.name);
  expect(sources()).toContain("Minority worship");
  expect(sources()).not.toContain("Church");
  expect(build("B6")).toBe(true);
  c.followers = { 1: 5 };
  expect(office().heritage).toBe(true);
  expect(sources()).toContain("Sacred heritage");
  expect(office().active).toBe("B6");
  c.followers = { 0: 5 };
  expect(office().active).toBe("B5");
  expect(worshipLock(g, b, n, c, "B10")).toBeTruthy();
  expect(c.sanctuaries.B5.faith).toBe(0);
  expect(c.sanctuaries.B6.faith).toBe(1);
});
it("migrates existing buildings once, preserves damage and never issues duplicate income", () => {
  const { g, c, at } = sanctuary();
  c.built.push("B2", "B2", "B3", "B5");
  g.damage[at + ":B5"] = { hp: 25, mode: "pillaged" };
  const copy = readGame(g, w, b),
    again = readGame(JSON.parse(JSON.stringify(copy)), w, b);
  const check = (v: typeof g) => {
    const n = v.nations[0],
      city = n.cities[0];
    expect(city.sanctuaries.B5.faith).toBe(0);
    expect(city.built.filter((k) => k === "B2")).toHaveLength(1);
    expect(ministry(v, b, n, city).active).toBeUndefined();
    return income(w, v, b, n, city).y;
  };
  expect(check(copy)).toEqual(check(again));
  expect(copy.damage).toEqual(g.damage);
});

it("uses the same religious AI planning, repair and Prophet ledger as a player", () => {
  const { n, c, g, at, build, office } = sanctuary();
  n.profile.primary = "religion";
  expect(build("B2")).toBe(true);
  expect(build("B3")).toBe(true);
  const limited = {
    ...b,
    items: b.items.filter(
      (d) =>
        (d.kind !== "Building" &&
          d.kind !== "District" &&
          d.kind !== "Wonder" &&
          d.kind !== "Unit") ||
        ["B5", "B6"].includes(d.id),
    ),
  };
  planTurn(w, g, limited, n);
  expect(c.queue).toEqual(["B5"]);
  c.queue = [];
  expect(build("B5")).toBe(true);
  expect(assign(c, b, "D5", 1, g)).toBe(true);
  const points = () => {
    const prior = profile(g, 0).points.Prophet || 0;
    const { land, y } = income(w, g, b, n, c);
    earn(g, b, 0, c, y, land);
    expect(profile(g, 0).points.Prophet || 0).toBe(prior);
    return y.Faith;
  };
  const full = points();
  g.damage[at + ":B2"] = { hp: 22, mode: "damaged" };
  expect(points()).toBeLessThan(full);
  aiRecovery(w, g, b, n, c);
  expect(c.repair).toBe(at + ":B2");
  recover(w, g, b, n, c, 10000);
  expect(office().active).toBe("B5");
  expect(points()).toBeCloseTo(full);
});
it("keeps a center shrine until a legal district is built and moves its repair order", () => {
  const { g, c, n } = fixture();
  c.pop = 5;
  c.border = 50;
  n.known.push("C5");
  c.built.push("B2");
  const key = c.at + ":B2";
  c.repair = key;
  g.damage[key] = { hp: 51, mode: "repairing" };
  const copy = readGame(g, w, b),
    owner = copy.nations[0],
    town = owner.cities[0];
  expect(town.sites.D5).toBeUndefined();
  expect(finish(w, copy, b, owner, town, b.by.D5)).toBe(true);
  expect(town.repair).toBe(town.sites.D5 + ":B2");
  expect(copy.damage[key]).toBeUndefined();
  expect(copy.damage[town.repair].hp).toBe(51);
  expect(town.built.filter((k) => k === "B2")).toHaveLength(1);
});

it("lets a practice roster choose one founder, retiring the alternatives only after success", () => {
  const { g, n, c } = fixture();
  c.built.push("W1");
  expect(dedicate(g, b, 0, "N14")).toBe(true);
  expect(recruit(g, b, 0, "Prophet0")).toBe(true);
  const alternate = unit("U96", c.at, b);
  alternate.person = "Prophet4";
  alternate.charges = 1;
  n.units.push(alternate);
  g.heritage.hall.Prophet4 = { owner: 0, turn: g.turn, left: 1, history: [] };
  const d = suggested(g, b, 0);
  expect(foundFaith(w, g, b, 0, c.at, { ...d, name: "" }, "Prophet4")).toBe(
    false,
  );
  expect(n.units.filter((u) => u.id === "U96")).toHaveLength(2);
  expect(foundFaith(w, g, b, 0, c.at, d, "Prophet4")).toBe(true);
  expect(n.units.some((u) => u.id === "U96")).toBe(false);
  expect(readGame(g, w, b).spirit.faiths[0].prophet).toBe("Prophet4");
});
