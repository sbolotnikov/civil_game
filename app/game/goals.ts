import { known } from "./diplomacy";
import type { Game, Nation } from "./engine";
import type { Book } from "./rules";
import L from "../../public/locales/en/strategy.json";
export function goals(g: Game, b: Book, n: Nation) {
  const i = g.nations.indexOf(n),
    alive = g.nations.filter((o) => !o.minor && o.cities.length);
  const capitals = n.cities.filter((c) => c.built.includes("B13")).length;
  const science = [
    n.cities.some((c) => c.built.includes("D18")),
    n.units.some((u) => u.id === "U67"),
    n.known.includes("T118"),
  ];
  const rivals = alive
    .filter((o) => o !== n)
    .map((o) => ({
      visible: known(g, n.factionId, o.factionId),
      name: o.name,
      resistance: Math.floor(
        o.tourism * 1.5 +
          o.known.filter((id) => b.by[id]?.kind === "Civic").length * 5 +
          o.cities.reduce(
            (sum, c) =>
              sum +
              c.pop * 2 +
              25 * c.built.filter((id) => b.by[id]?.kind === "Wonder").length,
            0,
          ),
      ),
    }))
    .sort((a, b) => b.resistance - a.resistance);
  const target = Math.max(
    b.balance.thresholds.tourism,
    (rivals[0]?.resistance ?? 0) + 1,
  );
  const converted = alive.filter(
    (o) =>
      o.cities.filter((c) => (c.followers[i] || 0) > c.pop / 2).length >
      o.cities.length / 2,
  ).length;
  return [
    {
      title: L.military,
      icon: "shield",
      note: L.capitals,
      value: capitals,
      total: g.nations.filter((o) => !o.minor).length,
      ready: g.nations.filter((o) => !o.minor).length > 1,
    },
    {
      title: L.science,
      icon: "rocket",
      note: L.research,
      value: science.filter(Boolean).length,
      total: 3,
      ready: true,
      steps: ["D18", "U67", "T118"].map((id, j) => ({
        name: b.by[id]?.name || id,
        done: science[j],
      })),
    },
    {
      title: L.culture,
      icon: "book",
      note:
        L.cultureGoal +
        (rivals[0]?.visible
          ? " " +
            L.rival +
            " / " +
            rivals[0].name +
            " (" +
            rivals[0].resistance +
            ")"
          : ""),
      value: Math.floor(n.tourism),
      total: target,
      ready: true,
    },
    {
      title: L.religion,
      icon: "faith",
      note: L.faithGoal,
      value: converted,
      total: alive.length,
      ready: n.known.includes("R3"),
    },
  ];
}
