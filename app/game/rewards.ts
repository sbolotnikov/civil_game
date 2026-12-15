import type { City, Game, Nation } from "./engine";
import type { Book } from "./rules";
import settings from "../../public/rules/cities.json";
import words from "../../public/locales/en/layers.json";
const cfg = settings.capture;
export function spoils(g: Game, b: Book, n: Nation, enemy: Nation, c: City) {
  const id = g.nations.indexOf(n);
  if (c.rewarded.includes(id))
    return {
      text: words.paid,
      gold: 0,
      science: 0,
      tech: undefined,
      claimed: true,
    };
  const gold = Math.floor(
    Math.max(0, enemy.gold) * Math.min(1, Math.max(0, cfg.treasuryShare)),
  );
  const tech = enemy.known
    .map((k) => b.by[k])
    .filter(
      (d) =>
        d.kind === "Tech" &&
        !d.disabled &&
        !n.known.includes(d.id) &&
        d.requires.every((key) => n.known.includes(key)),
    )
    .sort((a, b) => a.cost - b.cost || a.id.localeCompare(b.id))[0];
  const science = tech ? 0 : c.pop * cfg.sciencePerCitizen;
  return {
    text:
      "+" +
      gold +
      " " +
      words.treasury +
      " / " +
      (tech
        ? words.tech + " + " + tech.name
        : "+" + science + " " + words.science),
    gold,
    science,
    tech,
    claimed: false,
  };
}
export function award(g: Game, b: Book, n: Nation, enemy: Nation, c: City) {
  const r = spoils(g, b, n, enemy, c);
  if (!r.claimed) {
    c.rewarded.push(g.nations.indexOf(n));
    enemy.gold -= r.gold;
    n.gold += r.gold;
    if (r.tech) {
      n.known.push(r.tech.id);
      n.queue = n.queue.filter((k) => k !== r.tech?.id);
    } else n.points.Science = (n.points.Science || 0) + r.science;
  }
  c.history.push(g.turn + " / " + n.name + " / " + r.text);
  return r.text;
}
