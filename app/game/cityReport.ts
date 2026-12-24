import { inventory } from "./damage";
import damageText from "../../public/locales/en/damage.json";
import {
  constructionRate,
  growth,
  price,
  reason,
  type Game,
  type income,
} from "./engine";
import type { World } from "../engine/model";
import type { Book } from "./rules";
import L from "../../public/locales/en/cities.json";
export function estimate(remaining: number, rate: number) {
  return remaining <= 0
    ? 1
    : rate > 0
      ? Math.max(1, Math.ceil(remaining / rate))
      : Infinity;
}
export function cityReport(
  w: World,
  g: Game,
  b: Book,
  accounts: ReturnType<typeof income>[],
) {
  const n = g.nations[0];
  return n.cities.map((c, i) => {
    const { y, trade, maintenance, worked, land } = accounts[i],
      d = b.by[c.queue[0]],
      cost = d ? price(w, g, b, n, d) : 0,
      lock = d ? reason(w, g, b, n, c, d) : "",
      production = constructionRate(y),
      repairs =
        c.repair || Object.keys(g.damage).length
          ? inventory(w, g, b, c).filter((t) => t.hp < 100)
          : [],
      turns =
        d && !lock
          ? estimate(
              cost -
                c.work +
                (repairs.find((t) => t.key === c.repair)?.remaining || 0),
              production,
            )
          : Infinity,
      threshold = growth(b, c.pop),
      growthTurns =
        c.pop >= y.Housing || y.Food < 0
          ? Infinity
          : estimate(threshold - c.food, accounts[i].economy.growthFood);
    const issues = [
      !d && L.choose,
      lock && L.blocked,
      d && !lock && !Number.isFinite(turns) && L.stalled,
      y.Food < 0 && L.shrink,
      c.pop >= y.Housing && L.full,
      y.Happiness < 0 && L.unhappy,
      y.Health < 0 && "Poor health",
      accounts[i].unassigned > 0 && "Unassigned citizens",
      accounts[i].staff.count < c.specialists && "Specialist positions closed",
      g.commerce.journeys.some(
        (j) =>
          (j.origin === c.at || j.end === c.at) &&
          ["Blocked", "Delayed", "Suspended"].includes(j.status),
      ) && "Interrupted trade",
      (c.hp < 100 || repairs.length > 0) && damageText.damage,
      c.unrest > 0 && L.Unrest,
      y.Stability < 30 && L.unstable,
      y.Energy < 0 && L.lowPower,
    ].filter(Boolean);
    const values = {
      City: c.name,
      Population: c.pop,
      Project: d?.name || "",
      Turns: turns,
      Production: production,
      Gold: y.Gold,
      Trade: trade,
      Food: y.Food,
      Happiness: y.Happiness,
      Stability: y.Stability,
      Science: y.Science,
      Culture: y.Culture,
      Faith: y.Faith,
      Housing: y.Housing,
      Unrest: c.unrest,
      Health: y.Health,
      Energy: y.Energy,
      Maintenance: maintenance,
      Growth: growthTurns,
      Influence: y.Influence,
      Tourism: y.Tourism,
    };
    return { c, i, d, values, cost, lock, threshold, issues, worked, land };
  });
}
export type CityRow = ReturnType<typeof cityReport>[number];
