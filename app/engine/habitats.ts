import type { Definition } from "./catalog";
import type { Tile } from "./model";

// Gameplay thresholds use the generator's temperature and 0–100 moisture scales.
type Habitat = Pick<
  Definition,
  | "terrain"
  | "minTemp"
  | "maxTemp"
  | "minMoisture"
  | "maxMoisture"
  | "required"
  | "excluded"
>;
export const habitats = new Map<string, Habitat>();
const fields = ["Grassland", "Plains"],
  northern = [...fields, "Tundra"],
  salt = ["Coast", "Ocean"];
const open = [
  "Woods",
  "Rainforest",
  "Bamboo Forest",
  "Mangrove Forest",
  "Marsh",
];
function register(
  names: string[],
  terrain: string[],
  minTemp: number,
  maxTemp: number,
  minMoisture = 0,
  maxMoisture = 100,
  required: string[] = [],
  excluded: string[] = [],
) {
  for (const name of names)
    habitats.set(name, {
      terrain,
      minTemp,
      maxTemp,
      minMoisture,
      maxMoisture,
      required,
      excluded,
    });
}
register(["Cotton"], fields, 16, 38, 30, 85, [], open);
register(["Truffles"], fields, 6, 26, 35, 90, ["Woods"]);
register(["Bananas", "Cocoa", "Rubber"], fields, 20, 38, 55);
register(["Coffee", "Spices", "Tea"], fields, 15, 32, 46);
register(["Sugar"], fields, 19, 38, 55, 100, [], open);
register(["Silk", "Dyes", "Tobacco", "Citrus"], fields, 14, 36, 35);
register(["Wine", "Grapes", "Olives"], fields, 10, 33, 23, 76, [], open);
register(["Incense"], ["Plains", "Desert"], 16, 42, 0, 52);
register(["Wheat", "Barley", "Oats"], fields, 5, 31, 24, 84, [], open);
register(["Rice"], fields, 16, 37, 60, 100, [], open.slice(0, 4));
register(["Maize"], fields, 12, 36, 34, 90, [], open);
register(["Potatoes"], northern, 4, 24, 30, 90, [], open);
register(["Apples"], fields, 5, 26, 30, 86);
register(["Honey"], fields, 7, 34, 28);
register(["Timber"], northern, -6, 35, 28);
register(["Cattle", "Buffalo", "Horses"], fields, 2, 34, 20, 100, [], open);
register(["Sheep", "Llamas"], northern, -3, 29, 12, 90, [], open);
register(["Camels"], ["Desert"], 9, 50);
register(["Elephants", "Ivory"], fields, 17, 39, 18);
register(["Deer"], northern, -10, 25, 15);
register(["Furs"], northern, -19, 14);
register(["Reindeer"], ["Tundra", "Snow"], -35, 5);
register(["Whales"], ["Ocean"], -25, 31);
register(["Fish"], ["Ocean", "Coast", "Lake"], -14, 32);
register(["Salmon"], ["Coast", "Lake", "Ocean"], -9, 18);
register(["Crabs", "Lobsters", "Seaweed"], ["Coast"], -5, 31);
register(["Shrimp"], ["Coast"], 8, 34);
register(["Coral", "Pearls", "Turtles"], ["Coast"], 15, 34);
register(["Shipwreck"], salt, -90, 90);

export function habitatIssue(t: Tile, d: Definition): string {
  if (
    ["Oil", "Natural Gas"].includes(d.name) &&
    (/Mountain/.test(t.relief) || t.features.includes("Glacier"))
  )
    return "needs a sedimentary basin";
  if (
    d.name === "Lithium" &&
    !/Hills|Plateau/.test(t.relief) &&
    t.terrain !== "Desert" &&
    t.moisture > 30
  )
    return "needs dry brines or rocky uplands";
  if (
    d.name === "Sulfur" &&
    !/Hills|Plateau/.test(t.relief) &&
    !t.features.some((x) => /Volcan|Geothermal/.test(x))
  )
    return "needs uplands or volcanic terrain";
  if (
    d.name === "Silicon" &&
    t.terrain !== "Desert" &&
    !/Hills|Plateau/.test(t.relief)
  )
    return "needs sand or rocky uplands";
  const h = habitats.get(d.name);
  if (!h) return "";
  // These minimum rules also apply to older imported catalogs with permissive settings.
  if (t.terrain === "Snow" && !h.terrain.includes("Snow"))
    return "cannot occur on snow";
  if (d.name === "Shipwreck") return "";
  if (t.features.includes("Glacier") || t.features.includes("Ice"))
    return "requires ice-free terrain";
  if (
    d.name === "Timber" &&
    !t.features.some((f) =>
      ["Woods", "Rainforest", "Bamboo Forest", "Mangrove Forest"].includes(f),
    )
  )
    return "requires forest";
  if (d.name === "Truffles" && !t.features.includes("Woods"))
    return "requires woods";
  if (
    (d.name === "Cotton" || d.name === "Truffles") &&
    (!h.terrain.includes(t.terrain) || t.biome === "Arctic")
  )
    return "requires non-arctic grassland or plains";
  if (d.name === "Cotton" && t.temperature < 16)
    return "requires a warm climate";
  if (d.name === "Truffles" && t.temperature < 6)
    return "requires a temperate climate";
  return "";
}
