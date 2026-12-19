import { commodity, improvement } from "./commodities";
import improvements from "../../public/rules/Improvement.json";
import { habitats, habitatIssue } from "./habitats";
import { z } from "zod";
import { resources, wonders, terrains, sites } from "./data";
import { Point, index, getHexDistance, getNeighbors } from "./hex";
import type { Tile, World } from "./model";
const name = z.string().trim().min(1).max(80),
  n = z.number().finite();
export const definition = z.object({
  name,
  kind: z.enum(["Resource", "Wonder"]),
  category: name,
  description: z.string().max(500),
  enabled: z.boolean(),
  terrain: z.array(z.enum(terrains)).min(1),
  relief: z.array(name),
  required: z.array(name),
  excluded: z.array(name),
  neighbor: z.string(),
  minTemp: n,
  maxTemp: n,
  minMoisture: n,
  maxMoisture: n,
  weight: n.min(0).max(100),
  spacing: n.min(0).max(100),
  food: n,
  production: n,
  gold: n,
  trade: n,
  technology: z.string(),
  improvement: z.string(),
  passable: z.boolean(),
  footprint: z
    .array(z.object({ q: n.int().min(-8).max(8), r: n.int().min(-8).max(8) }))
    .min(1)
    .max(37),
});
export type Definition = z.infer<typeof definition>;
export const catalogSchema = z
  .array(definition)
  .max(500)
  .refine((a) => new Set(a.map((d) => d.name)).size === a.length);
export function createDefinition(
  f: string,
  kind: Definition["kind"],
  i = -1,
): Definition {
  const wonder = kind === "Wonder",
    marine =
      /Fish|Crabs|Whales|Lobsters|Shrimp|Seaweed|Salmon|Shipwreck|Coral|Pearls|Turtles|Reef|Bay|Triangle|Blue Hole|Islands/.test(
        f,
      );
  const rock = /Mount|Everest|Matterhorn|Himalayas|Volcanoes/.test(f);
  const good = wonder ? undefined : commodity(f);
  const group =
    good?.category ??
    (wonder
      ? marine
        ? "Marine"
        : rock
          ? "Mountain"
          : /Fountain|Païtiti|Vinland/.test(f)
            ? "Legendary"
            : "Landscape"
      : i < 0
        ? "Custom"
        : sites.includes(f)
          ? "Archaeological"
          : i < 11
            ? "Bonus"
            : i < 18
              ? "Strategic"
              : i < 46
                ? "Luxury"
                : "Additional");
  const mineral =
    /Copper|Iron|Stone|Niter|Coal|Aluminum|Uranium|Gold|Tin|Lead|Zinc|Nickel|Lithium|Cobalt|Titanium|Platinum|Gems|Diamonds|Silver|Granite|Limestone|Clay|Marble|Jade/.test(
      f,
    );
  const warm =
    /Rainforest|Bananas|Cocoa|Bamboo|Rubber|Spices|Coffee|Sugar|Tea|Elephants/.test(
      f,
    );
  const habitat = wonder ? undefined : habitats.get(f);
  const terrain =
    habitat?.terrain.slice() ??
    (marine
      ? /Coral|Pearls|Turtles|Reef/.test(f)
        ? ["Coast"]
        : terrains.slice(5)
      : /Camels|Sahara|Dunes|White Desert/.test(f)
        ? ["Desert"]
        : /Wheat|Rice|Maize|Cattle|Horses|Apples|Barley|Oats/.test(f)
          ? terrains.slice(0, 2)
          : terrains.slice(0, 5));
  return {
    name: f,
    kind,
    category: group,
    description:
      f +
      " · " +
      group +
      " " +
      kind.toLowerCase() +
      " found on " +
      terrain.join(", ").toLowerCase() +
      ".",
    enabled: true,
    terrain:
      good && ["Oil", "Natural Gas"].includes(f)
        ? [...terrain, "Coast", "Ocean"]
        : terrain,
    relief:
      good && ["Oil", "Natural Gas"].includes(f)
        ? []
        : rock
          ? ["Mountains", "High Mountains"]
          : mineral || wonder || marine
            ? []
            : ["Lowland", "Flatland", "Hills", "Plateau"],
    required: habitat?.required.slice() ?? [],
    excluded: habitat?.excluded.slice() ?? [],
    neighbor: "",
    minTemp:
      habitat?.minTemp ??
      (warm ? 20 : /Reef|Coral|Pearls|Turtles/.test(f) ? 15 : -90),
    maxTemp: habitat?.maxTemp ?? 90,
    minMoisture: habitat?.minMoisture ?? (warm ? 46 : 0),
    maxMoisture: habitat?.maxMoisture ?? 100,
    weight: good ? Math.round(50 / good.scarcity) : 50,
    spacing: wonder ? 3 : 2,
    food: mineral ? 0 : 1,
    production: +mineral,
    gold: +(group === "Luxury"),
    trade: group === "Strategic" ? 5 : 2,
    technology: good ? good.discovery.join(", ") : mineral ? "Mining" : "",
    improvement: good
      ? improvements.find((x) => x.id === improvement(f))!.name
      : wonder
        ? ""
        : marine
          ? "Fishery"
          : mineral
            ? "Mine"
            : "Farm",
    passable: !rock,
    footprint: [
      { q: 0, r: 0 },
      ...(/Himalayas|Great Barrier Reef|Sahara Dunes/.test(f)
        ? [{ q: 1, r: 0 }]
        : []),
    ],
  };
}
export const catalog = resources
  .map((f, i) => createDefinition(f, "Resource", i))
  .concat(wonders.map((f) => createDefinition(f, "Wonder")));
const lookup = new Map(catalog.map((d) => [d.name, d]));
export const definitions = (w: World) => [
  ...w.custom,
  ...catalog.filter((d) => !w.custom.some((a) => a.name === d.name)),
];
export const builtinDefinition = (name: string) => lookup.get(name);
export const lookupDefinition = (w: World, f: string) =>
  w.custom?.find((d) => d.name === f) ?? lookup.get(f);
export function placementIssue(t: Tile, d: Definition): string {
  if (!d.terrain.includes(t.terrain))
    return "cannot occur on " + t.terrain.toLowerCase();
  if (d.relief.length && !d.relief.includes(t.relief))
    return "incompatible with " + t.relief.toLowerCase();
  if (t.temperature < d.minTemp || t.temperature > d.maxTemp)
    return "needs " + d.minTemp + " to " + d.maxTemp + " °C";
  if (t.moisture < d.minMoisture || t.moisture > d.maxMoisture)
    return "needs " + d.minMoisture + "–" + d.maxMoisture + "% moisture";
  for (const f of d.required)
    if (!t.features.includes(f)) return "requires " + f.toLowerCase();
  for (const f of d.excluded)
    if (t.features.includes(f)) return "incompatible with " + f.toLowerCase();
  return d.kind === "Resource" ? habitatIssue(t, d) : "";
}
export function meets(t: Tile, d: Definition) {
  return !placementIssue(t, d);
}
export function resourceIssue(w: World, t: Tile, name = t.resource) {
  if (!name) return "";
  const d = lookupDefinition(w, name);
  if (!d || d.kind !== "Resource") return "unknown resource";
  return placementIssue(t, d);
}
export function rotate(p: Point, turn: number, mirror: boolean) {
  let { q, r } = p;
  if (mirror) q = -q - r;
  while (turn-- > 0) [q, r] = [-r, q + r];
  return { q: q || 0, r: r || 0 };
}
export function footprint(
  w: World,
  t: Tile,
  d: Definition,
  turn = 0,
  mirror = false,
) {
  const ids = d.footprint.map((p) => {
    const a = rotate(p, turn, mirror);
    return index(w, { q: t.q + a.q, r: t.r + a.r });
  });
  let error = "";
  if (ids.includes(-1) || new Set(ids).size !== ids.length)
    error = "Footprint outside map";
  else if (ids.some((i) => w.tiles[i].locks.includes("Wonders")))
    error = "Wonder layer locked";
  else if (ids.some((i) => w.tiles[i].wonder && w.tiles[i].wonder !== d.name))
    error = "Overlapping wonders";
  else if (ids.some((i) => !meets(w.tiles[i], d)))
    error = "Terrain, elevation or climate mismatch";
  else if (
    d.neighbor &&
    !ids.some((i) =>
      getNeighbors(w, w.tiles[i]).some(
        (j) => w.tiles[j].terrain === d.neighbor,
      ),
    )
  )
    error = "Requires adjacent " + d.neighbor;
  else if (
    w.tiles.some(
      (a) =>
        a.wonder &&
        a.wonder !== d.name &&
        ids.some(
          (i) =>
            getHexDistance(w, w.tiles[i], a) < Math.max(d.spacing, w.spacing),
        ),
    )
  )
    error = "Too close to another wonder";
  return { ids, error };
}
