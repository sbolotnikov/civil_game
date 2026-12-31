import abilities from "../../public/rules/wonderAbilities.json";
import type { Book, Def } from "./rules";
import type { Nation, Game, City } from "./engine";
import { getNeighbors } from "../engine/hex";
import { peak, type World } from "../engine/model";
import { online } from "./condition";
export const mountainYields: Record<string, string> = abilities.mountainYields;
export const mountainRate = abilities.mountainRate;
export const tourismBase = abilities.tourism;
export const wonderTourism = (age: number, d: Def) =>
  tourismBase + Math.max(0, age - d.era);
export function working(g: Game, b: Book, n: Nation, c: City, id: string) {
  return (
    c.built.includes(id) &&
    !!b.by[id] &&
    !b.by[id].disabled &&
    !n.ledger.off[c.at]?.includes(id) &&
    online(g, b, c, id)
  );
}
export function mountainBenefits(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
) {
  if (!n.cities.some((o) => working(g, b, n, o, "W14"))) return [];
  return Object.entries(mountainYields).flatMap(([id, key]) => {
    const j = c.sites[id];
    if (j == null || !working(g, b, n, c, id)) return [];
    const count = new Set(
      getNeighbors(w, w.tiles[j]).filter((k) => peak(w.tiles[k])),
    ).size;
    return count ? [{ id, key, value: count * mountainRate }] : [];
  });
}
export function canalRange(g: Game, b: Book, n: Nation) {
  return n.cities.some((c) => working(g, b, n, c, "W26"))
    ? (b.by.W26.mods.find((m) => m.key === "Logistics" && m.op === "+")
        ?.value ?? 0)
    : 0;
}
