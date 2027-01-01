import { z } from "zod";
import { income, type Game, type Nation } from "./engine";
import type { Book } from "./rules";
import type { World } from "../engine/model";
import { milestones } from "./voyages";
import { military } from "./battle";
export const resultSchema = z.object({
  winner: z.string(),
  type: z.string(),
  turn: z.number().int().positive(),
  history: z.string().array(),
  rows: z
    .object({
      name: z.string(),
      points: z.number(),
      population: z.number(),
      cities: z.number(),
      army: z.number(),
      science: z.number(),
      culture: z.number(),
      gold: z.number(),
      net: z.number(),
      faith: z.number(),
      followers: z.number(),
      tourism: z.number(),
    })
    .array(),
});
export type Result = z.infer<typeof resultSchema>;
export function score(n: Nation) {
  return (
    n.known.length * 5 +
    n.cities.reduce((v, c) => v + c.pop * 5 + c.built.length * 3, 0) +
    Math.floor((n.gold + n.tourism + n.influence) / 100)
  );
}
export function snapshot(
  w: World,
  g: Game,
  b: Book,
  winner: string,
  type: string,
  turn = g.turn,
): Result {
  const history = milestones(g).map(
    (m) =>
      "Turn " +
      m.turn +
      " / " +
      (g.nations.find((o) => o.factionId === m.by)?.name ?? "Unknown") +
      " / " +
      m.title,
  );
  const rows = g.nations
    .flatMap((n, i) => {
      if (n.minor) return [];
      const outputs = n.cities.map((c) => income(w, g, b, n, c).y);
      const sum = (key: string) =>
        Math.round(outputs.reduce((a, y) => a + y[key], 0));
      const wonders = n.cities.flatMap((c) =>
        c.built
          .filter((id) => b.by[id]?.kind === "Wonder")
          .map((id) => b.by[id].name),
      );
      if (wonders.length)
        history.push(n.name + " / Wonders held / " + wonders.join(", "));
      if (g.spirit.faiths[i]) history.push(n.name + " / Founded " + n.religion);
      const capitals = n.cities.filter((c) => c.built.includes("B13")).length;
      if (capitals > 1)
        history.push(
          n.name + " / " + capitals + " original capitals controlled",
        );
      return [
        {
          name: n.name,
          points: score(n),
          population: n.cities.reduce((a, c) => a + c.pop, 0),
          cities: n.cities.length,
          army: Math.round(
            n.units.reduce((a, u) => {
              const d = b.by[u.id];
              return (
                a +
                (military(d)
                  ? (Math.max(d.str ?? 0, d.ranged ?? 0) * u.hp) / 100
                  : 0)
              );
            }, 0),
          ),
          science: sum("Science"),
          culture: sum("Culture"),
          gold: Math.floor(n.gold),
          net: sum("Gold"),
          faith: sum("Faith"),
          followers: g.nations.reduce(
            (a, o) =>
              a + o.cities.reduce((v, c) => v + (c.followers[i] || 0), 0),
            0,
          ),
          tourism: Math.floor(n.tourism),
        },
      ];
    })
    .sort((a, b) => b.points - a.points);
  history.unshift("Turn " + turn + " / " + winner + " / " + type + " victory");
  return { winner, type, turn, history, rows };
}
export function resume(g: Game) {
  if (!g.result || !g.winner) return false;
  g.winner = "";
  return true;
}
