import { architecture } from "./architecture";
import { spiritualSetup } from "./religion";
import { opening } from "./heritage";
import { supplies, type Supplies } from "./commerce";
import { scenario, type Scenario } from "./politics";
import {
  Definition,
  builtinDefinition,
  resourceIssue,
  catalogSchema,
  footprint,
  lookupDefinition,
  meets,
} from "./catalog";
import { placement, type Placement } from "./frontier";
import { z } from "zod";
import { index, Point, getNeighbors } from "./hex";
import { terrains } from "./data";
export const defaults = {
  name: "Eldoria",
  seed: "154820",
  width: 84,
  height: 54,
  wrapX: true,
  template: 0,
  symmetry: false,
  continents: 3,
  plates: 18,
  activity: 55,
  mountains: 30,
  plains: 56,
  hills: 36,
  detail: 50,
  land: 48,
  shelf: 1,
  heat: 50,
  rain: 55,
  wind: 1,
  trees: 54,
  rivers: 74,
  abundance: 38,
  wonderCount: 6,
  spacing: 5,
  civs: 8,
  towns: 5,
  age: 50,
  rangeLength: 50,
  plateaus: 8,
  volcanoes: 20,
  variation: 50,
  islands: 50,
  chains: 50,
  seaLevel: 50,
  depth: 50,
  lakeSize: 40,
  lakes: 20,
  reefs: 9,
  equator: 36,
  polar: -16,
  humidity: 50,
  variability: 50,
  desert: 31,
  snow: 50,
  seasons: 50,
  riverLength: 50,
  branching: 50,
  major: 50,
  wetlands: 10,
  oases: 6,
  floodplain: 25,
  bonus: 50,
  strategic: 50,
  luxury: 50,
  regional: 50,
  clustering: 30,
  essential: false,
  legendary: true,
  preference: "Balanced",
  balance: "Balanced",
  radius: 2,
};
export type Settings = typeof defaults & {
  custom?: Definition[];
  architecture?: ReturnType<typeof architecture.parse>;
  religionSetup?: ReturnType<typeof spiritualSetup.parse>;
  heritageSetup?: ReturnType<typeof opening.parse>;
  cargoSetup?: Supplies;
  relations?: Scenario;
};
export const layers = [
  "Geography",
  "Elevation",
  "Climate",
  "Biomes",
  "Features",
  "Resources",
  "Wonders",
  "Starts",
  "Rivers",
] as const;
export type Layer = (typeof layers)[number];
export const keys: Record<Layer, (keyof Tile)[]> = {
  Geography: ["terrain", "landmass", "plate"],
  Elevation: ["elevation", "relief"],
  Climate: ["temperature", "moisture", "rainfall"],
  Biomes: ["biome"],
  Features: ["features"],
  Resources: ["resource"],
  Wonders: ["wonder"],
  Starts: ["start", "outpost"],
  Rivers: ["edges", "watershed"],
};
export type Edge = {
  kind: string;
  flow: number;
  reverse: boolean;
  name: string;
};
export type Tile = Point & {
  id: number;
  terrain: string;
  landmass: number;
  plate: number;
  elevation: number;
  relief: string;
  temperature: number;
  moisture: number;
  rainfall: number;
  biome: string;
  features: string[];
  resource: string;
  wonder: string;
  outpost?: Placement;
  start: string;
  watershed: number;
  edges: Record<number, Edge>;
  locks: Layer[];
  name: string;
  notes: string;
};
export type World = Settings & {
  schemaVersion: 1;
  generatorVersion: string;
  tiles: Tile[];
  custom: Definition[];
};
export const getTile = (w: World, p: Point) => w.tiles[index(w, p)];
export const water = (t: Tile) =>
  ["Ocean", "Lake", "Coast"].includes(t.terrain);
export const peak = (t: Tile) => t.relief.includes("Mountain");
export const forest = (t: Tile) =>
  t.features.some((f) => /Woods|forest|Forest/.test(f));
export const fertility = (t: Tile) =>
  water(t)
    ? 0
    : Math.max(
        0,
        Math.round(
          ((100 - Math.abs(t.temperature - 21) * 3) * t.moisture) / 80,
        ),
      );
export const getTileYields = (t: Tile) => ({
  food: water(t) ? 1 : Math.round(fertility(t) / 30),
  production: +forest(t) + +(t.relief !== "Flatland"),
  gold: +!!t.resource,
  science: +!!t.wonder,
  culture: +!!t.wonder,
  faith: +!!t.wonder,
});
export const getMovementCost = (t: Tile) =>
  peak(t) || water(t) ? Infinity : 1 + getTileYields(t).production;
export function edgeAt(w: World, t: Tile, d: number) {
  if (d < 3) return t.edges[d];
  const [q, r] = [
    [-1, 0],
    [0, -1],
    [1, -1],
  ][d - 3];
  return getTile(w, { q: t.q + q, r: t.r + r })?.edges[d - 3];
}
export const fresh = (w: World, t: Tile) =>
  [0, 1, 2, 3, 4, 5].some((d) => edgeAt(w, t, d)?.flow) ||
  getNeighbors(w, t).some((i) => w.tiles[i].terrain === "Lake");
export function suitable(t: Tile, f: string) {
  if (!f) return true;
  const d = builtinDefinition(f);
  if (d?.kind === "Resource") return meets(t, d);
  if (/Reef|Atoll/.test(f)) return t.terrain === "Coast" && t.temperature > 14;
  if (f === "Ice") return water(t) && t.temperature < 0;
  if (water(t)) return false;
  if (f === "Glacier") return t.temperature < 5;
  if (f === "Oasis") return t.terrain === "Desert";
  if (/Rainforest|Bamboo/.test(f))
    return t.terrain !== "Snow" && t.temperature > 19 && t.moisture > 45;
  if (f === "Woods") return !peak(t) && !["Snow", "Desert"].includes(t.terrain);
  return true;
}
export function placeResource(t: Tile, f: string, w?: World) {
  if (t.locks.includes("Resources")) return false;
  if (f) {
    const d = w ? lookupDefinition(w, f) : builtinDefinition(f);
    if (!d?.enabled || d.kind !== "Resource" || !meets(t, d)) return false;
  }
  t.resource = f;
  return true;
}
export function placeNaturalWonder(w: World, t: Tile, f: string) {
  const d = lookupDefinition(w, f);
  if (!d || w.tiles.some((a) => a.wonder === f)) return false;
  const { ids, error } = footprint(w, t, d);
  if (error) return false;
  for (const i of ids) w.tiles[i].wonder = f;
  return true;
}
export function validateWorld(w: World) {
  const issues: { id: number; message: string }[] = [];
  const wonderCounts = new Map<string, number>();
  for (const t of w.tiles)
    if (t.wonder)
      wonderCounts.set(t.wonder, (wonderCounts.get(t.wonder) ?? 0) + 1);
  for (const t of w.tiles) {
    const add = (s: string) => issues.push({ id: t.id, message: s });
    for (const f of t.features)
      if (
        !suitable(t, f) ||
        (f.includes("Floodplains") && (!fresh(w, t) || peak(t)))
      )
        add("Incompatible " + f);
    if (t.start && !isFinite(getMovementCost(t))) add("Inaccessible start");
    if (
      t.terrain === "Coast" &&
      !getNeighbors(w, t).some((i) => !water(w.tiles[i])) &&
      w.shelf === 1
    )
      add("Isolated coast");
    const reason = resourceIssue(w, t);
    if (reason)
      add(
        t.resource +
          " · " +
          reason +
          (t.locks.includes("Resources") ? " (locked)" : ""),
      );
    for (const f of [t.wonder])
      if (f) {
        const d = lookupDefinition(w, f);
        if (!d) add("Unknown object " + f);
        else if (!meets(t, d)) add("Incompatible " + f);
        else if (t.wonder === f && wonderCounts.get(f) !== d.footprint.length)
          add("Invalid footprint " + f);
      }
  }
  return issues;
}
export const serializeWorld = (w: World) => JSON.stringify(w);
const num = z.number().finite(),
  str = z.string().max(2000);
const configShape = z.object({
  custom: catalogSchema,
  ...Object.fromEntries(
    Object.entries(defaults).map(([k, v]) => [
      k,
      typeof v === "number"
        ? num.min(-90).max(500)
        : typeof v === "boolean"
          ? z.boolean()
          : str,
    ]),
  ),
  architecture: architecture.optional(),
  religionSetup: spiritualSetup.optional(),
  heritageSetup: opening.optional(),
  cargoSetup: supplies.optional(),
  relations: scenario.optional(),
  width: num.int().min(8).max(400),
  height: num.int().min(8).max(250),
});
export function parseSettings(input: unknown) {
  const data = configShape.parse({
    plains: defaults.plains,
    ...(input as object),
  }) as unknown as Settings;
  for (const k of Object.keys(defaults) as (keyof typeof defaults)[]) {
    const v = data[k];
    if (
      typeof v === "number" &&
      (!Number.isInteger(v) ||
        (v < 0 && !["polar", "wind"].includes(k)) ||
        (v > 100 && !["width", "height"].includes(k)))
    )
      throw Error("Invalid " + k);
  }
  if (
    data.width < 8 ||
    data.radius < 1 ||
    data.radius > 5 ||
    ![1, -1].includes(data.wind) ||
    data.template > 20 ||
    data.shelf > 5
  )
    throw Error("Invalid settings");
  return data;
}
const shape = configShape.extend({
  schemaVersion: z.literal(1),
  generatorVersion: str,
  tiles: z
    .array(
      z.object({
        q: num,
        r: num,
        id: num,
        terrain: z.enum(terrains),
        plate: num,
        landmass: num,
        relief: str,
        elevation: num,
        temperature: num,
        rainfall: num,
        moisture: num,
        biome: str,
        features: z.array(str),
        resource: str,
        wonder: str,
        outpost: placement.optional(),
        start: str,
        watershed: num,
        locks: z.array(z.enum(layers)),
        edges: z.record(
          z.string().regex(/^[012]$/),
          z.object({ kind: str, flow: num, reverse: z.boolean(), name: str }),
        ),
        name: str,
        notes: str,
      }),
    )
    .max(100000),
});
export function deserializeWorld(s: string) {
  let w = JSON.parse(s) as World;
  if (w.schemaVersion === 1) w = Object.assign({}, defaults, w);
  if (w.schemaVersion === 1 && !w.custom) w.custom = [];
  parseSettings(w);
  shape.parse(w);
  if (
    w.width < 8 ||
    w.height < 8 ||
    w.radius < 1 ||
    w.radius > 5 ||
    !Number.isInteger(w.radius) ||
    ![1, -1].includes(w.wind) ||
    w.template < 0 ||
    w.template > 20 ||
    w.shelf < 0 ||
    w.shelf > 5
  )
    throw Error("Invalid settings");
  if (
    w.tiles.length !== w.width * w.height ||
    w.tiles.some(
      (t, i) => i !== t.id || index(w, t) !== i || !Number.isInteger(t.r),
    )
  )
    throw Error("Invalid grid");
  return w;
}
