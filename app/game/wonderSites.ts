import {
  edgeAt,
  forest,
  fresh,
  peak,
  water,
  type World,
  type Tile,
} from "../engine/model";
import { getNeighbors } from "../engine/hex";
import rules from "../../public/rules/wonderSites.json";
import labels from "../../public/locales/en/wonderSites.json";

const rule = (id: string) => (rules as Record<string, string>)[id] ?? "land";
export function wonderRequirement(id: string) {
  return labels[rule(id) as keyof typeof labels] ?? labels.land;
}
export function wonderFits(w: World, t: Tile, near: Tile[], id: string) {
  const kind = rule(id);
  if (kind === "summit")
    return peak(t) && !water(t) && !t.features.includes("Volcano");
  if (kind === "coast")
    return t.terrain === "Coast" && near.some((x) => !water(x) && !peak(x));
  if (water(t) || peak(t)) return false;
  const flat = t.relief === "Flatland",
    hill = t.relief === "Hills",
    meadow = ["Grassland", "Plains"].includes(t.terrain);
  switch (kind) {
    case "meadow":
      return flat && meadow;
    case "desert":
      return flat && t.terrain === "Desert";
    case "dry":
      return t.terrain === "Desert";
    case "river":
      return [0, 1, 2, 3, 4, 5].some((i) => !!edgeAt(w, t, i)?.flow);
    case "fresh":
      return fresh(w, t);
    case "coastalLand":
      return near.some((x) => x.terrain === "Coast");
    case "hill":
      return hill;
    case "flat":
      return flat;
    case "highland":
      return hill && near.some(peak);
    case "mountain":
      return near.some(peak);
    case "forestHill":
      return hill && forest(t);
    case "cold":
      return ["Snow", "Tundra"].includes(t.terrain);
    case "plain":
      return flat && ["Plains", "Tundra"].includes(t.terrain);
    case "green":
      return forest(t) || meadow;
    case "canal": {
      const banks = near.filter(water);
      return (
        flat &&
        banks.some((a) =>
          banks.some((b) => a !== b && !getNeighbors(w, a).includes(b.id)),
        )
      );
    }
    case "land":
      return true;
    default:
      return false;
  }
}
