import { discover, borderEvent } from "./contacts";
import { tickDiplomacy, known } from "./diplomacy";
import { operate, automate } from "./economy";
import { closeLedger } from "./ledger";
import { updatePolicies, loseCitizen } from "./progression";
import { goals } from "./goals";
import { missing } from "./market";
import { labelText, say } from "./text";
import L from "../../public/locales/en/city.json";
import { allowance, level, promote, replenish } from "./tactics";
import { fires } from "./classes";
import { posture, military, preview, pursuit } from "./battle";
import { World, water } from "../engine/model";
import { getHexDistance as distance, getNeighbors } from "../engine/hex";
import { Book, tracks } from "./rules";
import {
  Game,
  Nation,
  era,
  finish,
  constructionRate,
  capacity,
  recovery,
  growth,
  income,
  move,
  price,
  reason,
  found,
} from "./engine";
import { convert, preach, renew, contest, home, dist } from "./faith";
export { convert };
export function score(n: Nation) {
  return (
    n.known.length * 5 +
    n.cities.reduce((v, c) => v + c.pop * 5 + c.built.length * 3, 0) +
    Math.floor((n.gold + n.tourism + n.influence) / 100)
  );
}
export function victory(g: Game, b: Book, n: Nation) {
  const t = b.balance.thresholds,
    all = g.nations.filter((o) => o.cities.length);
  if (!n.cities.length) return "";
  const achieved = goals(g, b, n).find((x) => x.ready && x.value >= x.total);
  if (achieved) return achieved.title;
  if (
    n.influence >= t.influence &&
    n.gov === "G15" &&
    n.routes.length >= all.length - 1
  )
    return labelText("Diplomatic");
  if (n.gold >= t.gold && n.gold > all.reduce((v, o) => v + o.gold, 0) * 0.6)
    return labelText("Economic");

  if (
    n.known.includes("T114") &&
    n.known.includes("C56") &&
    n.pollution <= 0 &&
    n.cities.reduce((v, c) => v + c.pop, 0) >= t.ecology
  )
    return labelText("Ecological");
  if (
    g.turn >= b.balance.speeds[g.speed][1] &&
    score(n) === Math.max(...all.map(score))
  )
    return labelText("Score");
  return "";
}
function auto(w: World, g: Game, b: Book, n: Nation) {
  for (const k of tracks)
    if (!n.queue.some((id) => b.by[id].kind === k)) {
      const d = b.items.find(
        (x) =>
          x.kind === k &&
          !x.disabled &&
          !n.known.includes(x.id) &&
          x.requires.every((p) => n.known.includes(p)),
      );
      if (d) n.queue.push(d.id);
    }
  for (const c of n.cities)
    if (!c.queue.length) {
      if (
        n.war.length &&
        n.units.filter((x) => military(b.by[x.id])).length < n.cities.length + 1
      ) {
        const ranged = n.units.some((u) => {
          const d = b.by[u.id];
          return d.domain === "Land" && fires(d);
        });
        const scoreUnit = (d: Book["items"][number]) =>
          Math.max(d.str || 0, d.ranged || 0) *
          (fires(d) !== ranged ? 1.25 : 1);
        const guard = b.items
          .filter(
            (d) =>
              d.kind === "Unit" &&
              d.domain === "Land" &&
              military(d) &&
              !reason(w, g, b, n, c, d),
          )
          .sort((left, right) => scoreUnit(right) - scoreUnit(left))[0];
        if (guard) {
          c.queue.push(guard.id);
          continue;
        }
      }
      // Reserve space production once the empire can complete the expedition.
      const space = n.cities.some((x) => x.built.includes("D18"))
        ? "U67"
        : "D18";
      if (
        n.known.includes("T86") &&
        b.by[space] &&
        !n.units.some((x) => x.id === "U67") &&
        !n.cities.some((x) => x.queue.includes(space)) &&
        !reason(w, g, b, n, c, b.by[space])
      ) {
        c.queue.push(space);
        continue;
      }
      const opts = b.items
        .filter(
          (d) =>
            ["Building", "District", "Wonder"].includes(d.kind) &&
            !reason(w, g, b, n, c, d),
        )
        .sort((a, b) => a.cost - b.cost);
      if (
        n.cities.length < 3 &&
        !n.units.some((u) => u.id === "U4") &&
        c.pop >= 3
      )
        c.queue.push("U4");
      else if (opts.length) c.queue.push(opts[0].id);
    }
  const clergy = n.units.filter((u) => b.by[u.id].domain === "Faith");
  if (
    n.known.includes("R3") &&
    clergy.length < Math.min(3, n.cities.length + 1)
  ) {
    const d = b.by[n.known.includes("R6") ? "U20" : "U16"],
      c = n.cities[0];
    if (d && c) {
      const cost = price(w, g, b, n, d);
      if (
        (n.points.Faith || 0) >=
          cost +
            (n.queue.some((k) => b.by[k].kind === "Religion") ? cost : 0) &&
        finish(w, g, b, n, c, d)
      )
        n.points.Faith -= cost;
    }
  }
  for (const u of [...n.units]) {
    const visited = new Set<number>();
    while (u.mp > 0 && n.units.includes(u) && !visited.has(u.at)) {
      visited.add(u.at);
      if (b.by[u.id].domain === "Faith") {
        const near = getNeighbors(w, w.tiles[u.at]);
        if (near.some((j) => contest(w, g, b, n, u, j))) continue;
        const cities = g.nations.flatMap((o) =>
          o.cities.filter((c) => o === n || n.seen.includes(c.at)),
        );
        if (
          cities.some(
            (c) => dist(w, u.at, c.at) <= 1 && preach(w, g, b, n, u, c),
          )
        )
          continue;
        if (
          (!u.charges || u.resolve < 50) &&
          home(w, n, u) &&
          renew(w, g, b, n, u)
        )
          continue;
        const id = g.nations.indexOf(n);
        const goal = u.charges
          ? cities.filter((c) => (c.followers[id] || 0) < c.pop)
          : n.cities;
        if (goal.length) {
          const distanceToGoal = (j: number) =>
            Math.min(...goal.map((c) => dist(w, j, c.at)));
          near
            .filter((j) => !visited.has(j))
            .sort((a, b) => distanceToGoal(a) - distanceToGoal(b))
            .some((j) => move(w, g, b, n, u, j));
        }
        continue;
      }
      if (u.id === "U4" && found(w, g, n, u)) continue;
      while (u.promotions.length < level(u))
        promote(
          u,
          n.cities.some((c) => c.at === u.at)
            ? "guard"
            : u.promotions.length % 2
              ? "assault"
              : "field",
        );
      if (u.hp < 45 && posture(w, g, b, u, "resting")) continue;
      if (n.war.length && military(b.by[u.id])) {
        const foes = g.nations
          .filter((o, i) => n.war.includes(i))
          .flatMap((o) =>
            [...o.units, ...o.cities].filter((x) => n.seen.includes(x.at)),
          );
        const dest =
          foes.find((x) => preview(w, g, b, n, u, x.at))?.at ??
          pursuit(w, g, b, n, u);
        if (dest < 0 || !move(w, g, b, n, u, dest))
          posture(w, g, b, u, "fortified");
        continue;
      }
      const targets = g.nations
        .filter((o, i) => n.war.includes(i))
        .flatMap((o) => o.cities.filter((x) => n.seen.includes(x.at)));
      const rank = (j: number) =>
        targets.length && u.id === "U23"
          ? -Math.min(
              ...targets.map((c) => distance(w, w.tiles[j], w.tiles[c.at])),
            )
          : Math.min(
              ...n.cities.map((c) => distance(w, w.tiles[j], w.tiles[c.at])),
            ) +
            Number(!n.seen.includes(j)) * 5;
      const options = getNeighbors(w, w.tiles[u.at])
        .filter(
          (j) =>
            !visited.has(j) &&
            (b.by[u.id].domain === "Air" ||
              (b.by[u.id].domain === "Sea") === water(w.tiles[j])),
        )
        .sort((a, b) => rank(b) - rank(a));
      if (u.id !== "U23" || targets.length)
        options.some((j) => move(w, g, b, n, u, j));
      else posture(w, g, b, u, "fortified");
    }
  }
  if (n.renown >= 100) {
    const hero = b.items.find(
      (x) => x.kind === "Hero" && !x.disabled && !n.heroes.includes(x.id),
    );
    if (hero) {
      n.heroes.push(hero.id);
      n.renown -= 100;
    }
  }
}
export function turn(w: World, g: Game, b: Book, pilot = false) {
  if (g.winner) return;
  g.recap = { start: g.log.length, end: g.log.length, completed: {} };
  discover(w, g, b);
  const rates = ["Science", "Culture", "Faith"];
  for (const [i, n] of g.nations.entries()) {
    if (!n.cities.length) continue;
    if (i || pilot) {
      automate(w, g, b, n);
      auto(w, g, b, n);
    }
    for (const u of n.units) {
      u.mp = allowance(b.by[u.id], n);
      replenish(u);
    }
    operate(w, g, b, n);
    const snapshots = n.cities.map((c) => ({ c, ...income(w, g, b, n, c) }));
    for (const { c, y } of snapshots) {
      c.food += y.Food;
      const population = c.pop;
      const before = capacity(c);
      c.border += y.Culture;
      if (capacity(c) > before) {
        borderEvent(w, g, n, c, "expansion");
        if (!i) g.log.push(c.name + " - " + L.expanded);
      }
      c.unrest = Math.max(0, c.unrest - recovery(n, c, b));
      if (c.food >= growth(b, c.pop) && c.pop < y.Housing) {
        c.food -= growth(b, c.pop);
        c.pop++;
        c.history.push(g.turn + " · Population " + c.pop);
      }
      if (c.food < 0) {
        c.food = 0;
        loseCitizen(c);
      }
      n.gold += y.Gold;
      if (!i && population !== c.pop)
        g.log.push(
          say("populationChange", {
            city: c.name,
            before: population,
            after: c.pop,
          }),
        );
      n.influence += y.Influence;
      n.tourism += y.Tourism;
      n.pollution = Math.max(
        0,
        n.pollution + y.Pollution - (n.known.includes("T114") ? 10 : 0),
      );
      n.renown += Math.max(0, (y.Culture + y.Science) / 10);
      const d = b.by[c.queue[0]],
        waiting =
          d && (missing(n, d).length > 0 || (d.id === "U4" && c.pop < 2));
      if (!waiting) c.work += constructionRate(y);
      if (d && !waiting) {
        const cost = price(w, g, b, n, d);
        if (reason(w, g, b, n, c, d)) {
          if (d.kind === "District") {
            delete c.plans[d.id];
            if (!i) g.log.push(c.name + " - " + L.lost);
          }
          c.queue.shift();
        } else if (c.work >= cost && finish(w, g, b, n, c, d)) {
          if (!i) g.recap.completed[g.log.length - 1] = d.id;
          c.work -= cost;
          c.queue.shift();
        }
      }
      for (const k of rates)
        n.points[k] = (n.points[k] || 0) + Math.max(0, y[k]);
    }
    closeLedger(n, g.turn);
    for (const [j, k] of tracks.entries()) {
      const id = n.queue.find((x) => b.by[x].kind === k),
        d = id && b.by[id];
      if (!d || d.disabled || !d.requires.every((p) => n.known.includes(p)))
        continue;
      const cost = price(w, g, b, n, d);
      if (n.points[rates[j]] >= cost) {
        n.points[rates[j]] -= cost;
        n.known.push(d.id);
        if (!i) g.recap.completed[g.log.length] = d.id;
        updatePolicies(b, n);
        n.queue = n.queue.filter((x) => x !== d.id);
        if (!i) g.log.push(g.turn + " · " + n.name + " · " + d.name);
      }
    }
    if (n.known.includes("R3"))
      for (const [j, o] of g.nations.entries())
        for (const c of o.cities) {
          const nearby = n.cities.some(
            (s) => distance(w, w.tiles[s.at], w.tiles[c.at]) <= 6,
          );
          if (
            i === j ||
            ((nearby || n.routes.includes(j) || o.routes.includes(i)) &&
              g.turn % (o.cards.includes("P13") ? 8 : 4) === i)
          )
            convert(c, i);
        }
  }
  discover(w, g, b);
  tickDiplomacy(g);
  for (const n of g.nations) {
    const result = victory(g, b, n);
    if (result) {
      g.winner =
        (known(g, g.nations[0].factionId, n.factionId)
          ? n.name
          : labelText("Unknown faction")) +
        " · " +
        result;
      break;
    }
  }
  g.recap.end = g.log.length;
  g.turn++;
}
export function simulate(w: World, g: Game, b: Book, count: number) {
  const copy = structuredClone(g),
    rows = [],
    issues = new Set<string>();
  for (let j = 0; j < count && !copy.winner; j++) {
    turn(w, copy, b, true);
    const n = copy.nations[0];
    if (n.gold < 0) issues.add(labelText("Budget deficit"));
    if (n.cities.some((c) => income(w, copy, b, n, c).y.Production <= 0))
      issues.add(labelText("Production stalled"));
    if (!Number.isFinite(n.gold)) issues.add(labelText("Overflow"));
    rows.push({
      turn: copy.turn,
      pop: n.cities.reduce((s, c) => s + c.pop, 0),
      gold: Math.floor(n.gold),
      tech: n.known.filter((x) => x.startsWith("T")).length,
      era: era(b, n),
      faith: n.known.filter((x) => x.startsWith("R")).length,
      score: score(n),
      resources: Object.keys(n.stock).length,
    });
  }
  return { rows, issues: [...issues], winner: copy.winner };
}
