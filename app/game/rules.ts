import { crewRule } from "./construction";
import oldMoves from "./oldMoves.json";
import legacy from "./legacyTree.json";
import { translateNote } from "./text";
import { z } from "zod";
import balance from "../../public/rules/balance.json";
import Tech from "../../public/rules/Tech.json";
import Civic from "../../public/rules/Civic.json";
import Religion from "../../public/rules/Religion.json";
import Government from "../../public/rules/Government.json";
import Policy from "../../public/rules/Policy.json";
import Pantheon from "../../public/rules/Pantheon.json";
import Founder from "../../public/rules/Founder.json";
import Belief from "../../public/rules/Belief.json";
import District from "../../public/rules/District.json";
import Building from "../../public/rules/Building.json";
import Wonder from "../../public/rules/Wonder.json";
import Unit from "../../public/rules/Unit.json";
import Improvement from "../../public/rules/Improvement.json";
import Road from "../../public/rules/Road.json";
import Supply from "../../public/rules/Supply.json";
import Hero from "../../public/rules/Hero.json";
export const groups = {
  Tech,
  Civic,
  Religion,
  Government,
  Policy,
  Pantheon,
  Founder,
  Belief,
  District,
  Building,
  Wonder,
  Unit,
  Improvement,
  Road,
  Supply,
  Hero,
};
export const tracks = ["Tech", "Civic", "Religion"];
export const stats = Object.keys(balance.base);
const num = z.number(),
  str = z.string(),
  list = z.array(str);
export const mod = z.object({
  key: str,
  op: z.enum(["+", "%", "*"]),
  value: num,
  condition: str.optional(),
  cap: num.optional(),
  until: num.optional(),
  exclusive: str.optional(),
  exclude: str.optional(),
  scope: z.enum(["city", "empire"]).optional(),
});
export type Mod = z.infer<typeof mod>;
export const definition = z.object({
  id: str.regex(/^[A-Za-z][\w-]*$/),
  name: str.min(1),
  kind: z.enum(Object.keys(groups) as [string, ...string[]]),
  info: str,
  era: num.int().min(0).max(9),
  cost: num.nonnegative(),
  requires: list,
  mods: z.array(mod),
  disabled: z.boolean().optional(),
  lane: num.optional(),
  axis: num.optional(),
  shift: num.optional(),
  slot: num.optional(),
  slots: z.array(num.nonnegative()).length(6).optional(),
  move: num.optional(),
  vision: num.optional(),
  role: z
    .enum([
      "melee",
      "pike",
      "mounted",
      "armor",
      "recon",
      "ranged",
      "artillery",
      "coastal",
      "naval",
      "air",
    ])
    .optional(),
  domain: str.optional(),
  str: num.optional(),
  ranged: num.optional(),
  range: num.optional(),
  charges: num.optional(),
  maintenance: num.optional(),
  district: str.optional(),
  boost: str.optional(),
  discount: num.optional(),
  terrain: str.optional(),
  resource: str.optional(),
  secondary: str.optional(),
  upgrade: str.optional(),
  x: num.optional(),
  y: num.optional(),
  history: str.optional(),
});
export type Def = z.infer<typeof definition>;
const config = z.object({
  eras: z.array(str).length(10),
  speeds: z.record(str, z.tuple([num.positive(), num.positive()])),
  base: z.record(str, num),
  growth: z.array(num).length(3),
  consumption: num.nonnegative(),
  settler: num.nonnegative(),
  purchase: num.positive(),
  initialGold: num,
  trade: num,
  geoBonus: num,
  thresholds: z.object({
    influence: num,
    tourism: num,
    gold: num,
    ecology: num,
  }),
  happiness: z.array(z.array(num).length(3)).min(1),
});
export const schema = z.object({ balance: config, items: z.array(definition) });
export type Rules = z.infer<typeof schema>;
export function registry(input: unknown) {
  const r = schema.parse(input),
    by: Record<string, Def> = Object.create(null),
    seen = new Set<string>();
  for (const d of r.items) {
    if (by[d.id]) throw Error("Duplicate ID " + d.id);
    const next = crewRule(d.id)?.upgrade;
    if (next && !d.upgrade && r.items.some((x) => x.id === next))
      d.upgrade = next;
    by[d.id] = d;
  }
  function check(id: string, path: string[]) {
    if (seen.has(id)) return;
    if (!by[id]) throw Error("Missing reference " + id);
    if (path.includes(id))
      throw Error("Cycle " + path.join(" → ") + " → " + id);
    for (const p of by[id].requires) {
      check(p, [...path, id]);
      if (tracks.includes(by[id].kind) && !tracks.includes(by[p].kind))
        throw Error("Unavailable " + id);
    }
    seen.add(id);
  }
  for (const d of r.items) check(d.id, []);
  for (const id of ["G1", "U1", "U4", "U23", "B13", "T118"])
    if (!by[id]) throw Error("Required ID " + id);
  return { ...r, by };
}
export type Book = ReturnType<typeof registry>;
export const standard = registry({
  balance,
  items: Object.values(groups)
    .flat()
    .map((x) => translateNote(definition.parse(x))),
});
export function restoreRoster(input: Rules) {
  const book = registry(input);
  if (!book.by.I26 && book.by.T71) {
    const strip = structuredClone(standard.by.I26);
    book.by.I26 = strip;
    book.items.push(strip);
  }
  for (const [id, oldCondition] of Object.entries({
    W14: "mountain",
    W20: "Tundra",
    W25: "trade",
  })) {
    const d = book.by[id],
      stock = standard.by[id];
    if (
      d?.mods.length === 1 &&
      d.mods[0].condition === oldCondition &&
      d.mods[0].value === stock.mods[0].value &&
      d.mods[0].key === stock.mods[0].key &&
      d.mods[0].op === "+"
    )
      d.mods[0].condition = stock.mods[0].condition;
  }
  if (book.by.U22) book.by.U22.cost = 0;
  const legacyMounted = !book.by.U83 && book.by.U29?.name === "Horseman";
  for (const id of [
    "P19",
    "P20",
    "P21",
    "P22",
    "S88",
    "S89",
    "U81",
    "U82",
    "U83",
    "U84",
    "U85",
    "U86",
    "U87",
    "U88",
    "U89",
    "U90",
    "U91",
    "U92",
    "U93",
    "U94",
    "U95",
    "U96",
    "U97",
    "U98",
    "U99",
    "B104",
  ]) {
    const d = standard.by[id];
    if (!book.by[id] && d.requires.every((x) => book.by[x])) {
      book.by[id] = structuredClone(d);
      book.items.push(book.by[id]);
    }
  }
  if (
    book.by.S54?.name === "Titanium" &&
    !book.by.S54.requires.length &&
    book.by.T79
  )
    book.by.S54.requires = ["T79"];
  // Preserve individual edits while importing campaigns with the previous default speeds.
  if (
    book.by.U23?.move === 2 ||
    book.by.U2?.move === 2 ||
    book.by.U48?.move === 2
  ) {
    for (const [id, was] of Object.entries(oldMoves)) {
      const d = book.by[id];
      if (d?.move === was) d.move = standard.by[id].move;
    }
  }
  // Only upgrade legacy defaults. Preserve individual player edits and custom rosters.
  if (
    book.by.C58?.requires.join() === "C53" &&
    book.by.U56?.requires.length === 0 &&
    !book.by.U56.resource
  ) {
    for (const [id, fields] of Object.entries(legacy)) {
      const d = book.by[id],
        stock = standard.by[id];
      if (!d || !stock) continue;
      for (const [key, prior] of Object.entries(fields)) {
        if (
          JSON.stringify(d[key as keyof Def] ?? null) === JSON.stringify(prior)
        )
          Object.assign(d, { [key]: structuredClone(stock[key as keyof Def]) });
      }
    }
  }
  if (!book.items.some((d) => d.domain === "Faith" && d.requires.length))
    for (const d of book.items)
      if (d.domain === "Faith" && standard.by[d.id]?.domain === "Faith")
        d.requires = [...standard.by[d.id].requires];
  // Recognize the original route table without replacing custom movement values.
  const oldRoutes = [1.5, 1, 0.75, 0.5, 0.25, 0.25, 0.15, 0.1, 0.05];
  if (
    oldRoutes.every((cost, i) => book.by["A" + (i + 1)]?.move === cost) &&
    !book.by.A9.requires.length &&
    book.by.T113
  ) {
    oldRoutes.forEach((_, i) => {
      const id = "A" + (i + 1);
      book.by[id].move = standard.by[id].move;
    });
    book.by.A9.requires = [...standard.by.A9.requires];
    book.by.A9.info = standard.by.A9.info;
  }
  if (legacyMounted) {
    for (const id of ["U31", "U37"]) {
      const d = book.by[id],
        s = standard.by[id];
      if (d?.name === s.name && d.cost === s.cost && d.str === s.str)
        delete d.disabled;
    }
    for (const [id, old] of Object.entries({
      U29: "U34",
      U34: "U39",
      U37: "U39",
      U39: "U41",
      U43: "U44",
      U44: "U47",
    })) {
      const d = book.by[id],
        next = standard.by[id].upgrade;
      if (d?.upgrade === old && next && book.by[next]) d.upgrade = next;
    }
    if (book.by.U37?.requires.join() === "C21" && book.by.T52 && book.by.T19) {
      book.by.U37.requires = [...standard.by.U37.requires];
      if (book.by.U37.era === 3) book.by.U37.era = 4;
    }
    book.by.U29.vision ??= 3;
  }
  if (book.by.U23.role) return book;
  for (const stock of standard.items) {
    if (stock.kind !== "Unit") continue;
    const d = book.by[stock.id];
    if (!d) {
      if (Number(stock.id.slice(1)) >= 68)
        book.items.push(structuredClone(stock));
      continue;
    }
    if (d.kind !== "Unit") continue;
    d.role = stock.role;
    d.upgrade = stock.upgrade;
    d.vision ??= stock.vision;
    d.range ??= stock.range;
    d.ranged ??= stock.ranged;
  }
  return registry(book);
}
export function missingGoals(b: Book, n: { known: string[]; queue: string[] }) {
  const known = new Set(n.known);
  const reachable = new Map<string, boolean>();
  function available(id: string): boolean {
    if (known.has(id)) return true;
    if (reachable.has(id)) return reachable.get(id)!;
    const d = b.by[id];
    const ok = !!d && !d.disabled && d.requires.every(available);
    reachable.set(id, ok);
    return ok;
  }
  return tracks.filter((kind) => {
    const pending = (id: string) =>
      b.by[id]?.kind === kind && !known.has(id) && available(id);
    return !n.queue.some(pending) && b.items.some((d) => pending(d.id));
  });
}
export function plan(
  b: Book,
  id: string,
  known: string[],
  result: string[] = [],
) {
  if (known.includes(id) || result.includes(id)) return result;
  const d = b.by[id];
  if (!d || d.disabled) throw Error("Disabled " + id);
  for (const p of d.requires) plan(b, p, known, result);
  result.push(id);
  return result;
}
export function apply(base: number, mods: Mod[], tags: string[], turn: number) {
  let plus = 0,
    pct = 0,
    mul = 1,
    cap = Infinity;
  const used = new Set<string>();
  for (const m of mods) {
    if (
      (m.condition && !tags.includes(m.condition)) ||
      (m.exclude && tags.includes(m.exclude)) ||
      (m.until != null && turn > m.until)
    )
      continue;
    if (m.exclusive) {
      if (used.has(m.exclusive)) continue;
      used.add(m.exclusive);
    }
    if (m.op === "+") plus += m.value;
    else if (m.op === "%") pct += m.value;
    else mul *= m.value;
    cap = Math.min(cap, m.cap ?? Infinity);
  }
  return Math.min(cap, (base + plus) * (1 + pct / 100) * mul);
}
