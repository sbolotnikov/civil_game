import { religiousGoal, enabled } from "./spirit";
import { progress } from "./heritage";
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
  const cultural = progress(g, b, i);
  const faith = religiousGoal(g, b, i);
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
      note: g.heritage.rules.victory
        ? L.cultureGoal +
          " " +
          cultural.streak +
          " / " +
          cultural.turns +
          " turns"
        : "Disabled",
      value: Math.min(
        100,
        ...cultural.rows.map((r) => (r.visible ? r.percent : 0)),
      ),
      total: 100,
      ready: cultural.ready && cultural.streak >= cultural.turns,
    },
    {
      title: L.religion,
      icon: "faith",
      note:
        enabled(g) && g.spirit.rules.victory
          ? L.faithGoal + " " + faith.streak + " / " + faith.turns + " turns"
          : "Disabled",
      value: faith.converted,
      total: alive.length,
      ready: faith.ready && faith.streak >= faith.turns,
    },
  ];
}
