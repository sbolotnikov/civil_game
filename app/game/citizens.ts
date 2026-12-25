import type { World } from "../engine/model";
import type { Book } from "./rules";
import { income, territory, type City, type Game, type Nation } from "./engine";
import { assign, job, reconcileWorkers, toggleWorker } from "./staff";
import cfg from "../../public/rules/workforce.json";
export type Account = ReturnType<typeof income>;
export type Change = (c: City) => void;
// Preview replaces the city in its nation so territory and capital comparisons keep their identities.
export function preview(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  change: Change,
) {
  const copy = {
    ...c,
    manual: [...c.manual],
    staff: { ...c.staff },
    locks: { ...c.locks },
    pins: [...c.pins],
  };
  change(copy);
  const owner = { ...n, cities: n.cities.map((x) => (x === c ? copy : x)) };
  const view = { ...g, nations: g.nations.map((x) => (x === n ? owner : x)) };
  reconcileWorkers(copy, b, view, territory(w, view, copy));
  return { city: copy, account: income(w, view, b, owner, copy) };
}
export function setWorker(c: City, at: number) {
  if (c.pins.includes(at)) {
    c.pins = c.pins.filter((j) => j !== at);
    c.manual = c.manual.filter((j) => j !== at);
  } else if (c.management === "Manual") toggleWorker(c, at);
  else if (c.pins.length + c.specialists < c.pop && at !== c.at) {
    c.pins.push(at);
    c.manual = [...new Set([...c.pins, ...c.manual])].slice(
      0,
      c.pop - c.specialists,
    );
  }
}
export function utility(c: City, { y, economy: e }: Account) {
  const weights = cfg.weights;
  const values = {
    Food: e.growthFood,
    Production: e.production,
    Gold: y.Gold,
    Science: y.Science,
    Culture: y.Culture,
    Faith: y.Faith,
    Happiness: Math.min(y.Happiness, 10),
    Health: Math.min(y.Health, 3),
    Stability: Math.min(y.Stability, 60),
  };
  let result = 0;
  for (const k of Object.keys(weights) as (keyof typeof weights)[])
    result += weights[k] * values[k];
  const focus =
    (
      {
        Growth: "Food",
        Recovery: "Production",
        Military: "Production",
      } as Record<string, string>
    )[c.focus] || c.focus;
  result += (values[focus as keyof typeof weights] || 0) * cfg.focusBonus;
  if (c.focus === "Recovery")
    result += values.Health + values.Happiness + values.Stability * 0.35;
  return (
    result -
    Math.max(0, c.minimumFood - y.Food) * cfg.foodPenalty -
    Math.max(0, cfg.stabilityThreshold - y.Stability) * 0.5
  );
}
export function optimize(w: World, g: Game, b: Book, n: Nation, c: City) {
  c.manual = [...c.pins];
  const options = ["city", ...c.built].filter((id) => job(c, b, id, g)?.limit);
  if (options.length === 1 && !c.specialists) return;
  // Compare a bounded number of small changes against the same full income function as the player.
  let account = income(w, g, b, n, c);
  for (let round = 0; round < cfg.maxChanges; round++) {
    let best = utility(c, account) + cfg.minGain,
      choice: ReturnType<typeof preview> | undefined;
    const changes: Change[] = [];
    const roles = new Set<string>();
    for (const id of options) {
      const row = job(c, b, id, g)!;
      if (row.count > (c.locks[id] || 0))
        changes.push((x) => assign(x, b, id, -1));
      if (
        c.specialists + c.pins.length < c.pop &&
        row.count < row.limit &&
        !roles.has(row.role) &&
        id !== "city"
      ) {
        changes.push((x) => assign(x, b, id, 1, g));
        roles.add(row.role);
      }
    }
    if (c.specialists + c.pins.length === c.pop) {
      const free = options
        .filter((id) => job(c, b, id, g)!.count > (c.locks[id] || 0))
        .sort(
          (a, z) =>
            Number(job(c, b, a)?.key === c.focus) -
            Number(job(c, b, z)?.key === c.focus),
        )[0];
      if (free)
        for (const id of options)
          if (
            id !== free &&
            id !== "city" &&
            job(c, b, id, g)!.count < job(c, b, id, g)!.limit
          )
            changes.push((x) => {
              assign(x, b, free, -1);
              assign(x, b, id, 1, g);
            });
    }
    for (const change of changes) {
      const next = preview(w, g, b, n, c, change),
        score = utility(c, next.account);
      if (score > best) {
        best = score;
        choice = next;
      }
    }
    if (!choice) break;
    c.specialists = choice.city.specialists;
    c.staff = choice.city.staff;
    account = choice.account;
  }
}
export function prepareWorkers(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  ai: boolean,
) {
  const count = c.specialists;
  reconcileWorkers(c, b, g, territory(w, g, c));
  if (!ai && count > c.specialists)
    g.log.push(
      c.name + " / " + (count - c.specialists) + " specialist positions closed",
    );
  if (ai) {
    const { y } = income(w, g, b, n, c);
    c.focus =
      c.unrest || c.occupation
        ? "Recovery"
        : y.Food < 0
          ? "Growth"
          : y.Stability < cfg.stabilityThreshold
            ? "Stability"
            : y.Happiness < 0
              ? "Happiness"
              : n.war.length
                ? "Military"
                : cfg.ai[n.profile.primary] || c.focus;
    c.management = "Automatic";
  }
  if (c.management === "Automatic") optimize(w, g, b, n, c);
}
