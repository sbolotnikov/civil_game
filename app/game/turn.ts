import {
  wing,
  aiLift,
  mission,
  returnBase,
  onStation,
  endFlights,
} from "./aviation";
import { readyCrew, crewRule } from "./construction";
import { dispatchRepair } from "./damage";
import { score, snapshot } from "./victory";
export { score } from "./victory";
import { mapTurn } from "./capitalMaps";
import { purchase, manageBudget } from "./treasury";
import { alpineAI } from "./tunnels";
import { continueOrders } from "./reach";
import { modernizeVeteran, stageSupport } from "./fieldOrders";
import { battery } from "./tactical";
import { manageForces, refreshUnits } from "./formations";
import { branch, cavalry } from "./cavalry";
import { openStep } from "./battle";
import { watchReligion } from "./worship";
import { prepareWorkers } from "./citizens";
import { caravans, merchant } from "./tradeJourneys";
import { aiAction, aiRecovery, recover } from "./damage";
import WS from "../../public/locales/en/wonderSites.json";
import {
  alignment,
  ritual,
  resolveReligion,
  spiritualPlan,
  enabled,
} from "./spirit";
import { prepareCulture, cultureTurn, earn } from "./heritage";
import { dispatchTurn } from "./commerce";
import { refreshLanes } from "./freight";
import { international, leader } from "./foreign";
import { prepareMinor, majorRelations, finishFrontier } from "./frontierTurn";
import R from "../../public/rules/frontier.json";
import { discover, borderEvent } from "./contacts";
import { tickDiplomacy } from "./diplomacy";
import { planTurn, explore, assign } from "./planner";
import { operate } from "./economy";
import { closeLedger } from "./ledger";
import { updatePolicies, loseCitizen } from "./progression";
import { goals } from "./goals";
import { missing } from "./market";
import { labelText, say } from "./text";
import L from "../../public/locales/en/city.json";
import { level, promote } from "./tactics";

import { condemn, posture, military, preview, pursuit } from "./battle";
import { World } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import { Book, tracks } from "./rules";
import {
  Game,
  Nation,
  era,
  finish,
  constructionRate,
  modernizeQueues,
  influence,
  recovery,
  growth,
  income,
  move,
  price,
  deployment,
  reason,
  found,
} from "./engine";
import { convert, preach, renew, contest, home, dist } from "./faith";
export { convert };

export function victory(g: Game, b: Book, n: Nation) {
  const t = b.balance.thresholds,
    all = g.nations.filter((o) => !o.minor && o.cities.length);
  if (n.minor || !n.cities.length) return "";
  const achieved = goals(g, b, n).find((x) => x.ready && x.value >= x.total);
  if (achieved) return achieved.title;
  if (leader(g, n)) return labelText("Diplomatic");
  if (
    g.commerce.rules.victory &&
    (g.commerce.stats[g.nations.indexOf(n)]?.streak ?? 0) >= 10 &&
    n.gold >= t.gold &&
    n.gold > all.reduce((v, o) => v + o.gold, 0) * 0.6
  )
    return labelText("Economic");

  if (
    n.known.includes("T114") &&
    n.known.includes("C56") &&
    n.pollution <= 0 &&
    n.cities.reduce((v, c) => v + c.pop, 0) >= t.ecology
  )
    return labelText("Ecological");

  return "";
}
function auto(w: World, g: Game, b: Book, n: Nation) {
  const a = planTurn(w, g, b, n);
  if (!a) return;
  const p = n.profile;
  manageBudget(w, g, b, n);
  const clergy = n.units.filter((u) => b.by[u.id].domain === "Faith");
  if (
    n.cities.some((c) => alignment(g, n, c) !== undefined) &&
    n.known.includes("R3") &&
    clergy.length < Math.min(3, n.cities.length + 1)
  ) {
    const preferred =
      b.by[
        n.known.includes("R6") &&
        n.cities[0].built.includes("D5") &&
        g.spirit.policies[g.nations.indexOf(n)] === "Orthodoxy" &&
        !clergy.some((u) => u.id === "U81")
          ? "U81"
          : n.known.includes("R5") &&
              n.profile.primary === "science" &&
              !g.heritage.works["manuscript" + n.cities[0].at] &&
              !clergy.some((u) => u.id === "U82")
            ? "U82"
            : n.known.includes("R8") &&
                g.spirit.policies[g.nations.indexOf(n)] === "Orthodoxy" &&
                !clergy.some((u) => u.id === "U21")
              ? "U21"
              : n.known.includes("R6") && !clergy.some((u) => u.id === "U20")
                ? "U20"
                : n.known.includes("R4")
                  ? "U17"
                  : "U16"
      ];
    for (const d of new Set([preferred, b.by.U17, b.by.U16])) {
      const c = n.cities.find((city) => d && !reason(w, g, b, n, city, d));
      if (d && c) {
        const cost = price(w, g, b, n, d);
        if (
          (n.points.Faith || 0) >=
            cost +
              (n.queue.some((k) => b.by[k].kind === "Religion") ? cost : 0) &&
          purchase(w, g, b, n, c, d.id, "Faith")
        ) {
          break;
        }
      }
    }
  }
  modernizeVeteran(w, g, b, n);
  stageSupport(w, g, b, n);
  // Let frontline troops use supporting fire before batteries spend direct attacks.
  const order = [...n.units].sort(
    (a, b) =>
      (crewRule(b.id)?.efficiency ?? 0) - (crewRule(a.id)?.efficiency ?? 0),
  );
  if (n.war.length)
    order.sort(
      (x, y) => Number(battery(b.by[x.id])) - Number(battery(b.by[y.id])),
    );
  for (const u of order) {
    if (u.flight) {
      if (!onStation(w, g, n, u)) {
        returnBase(w, g, b, n, u);
        continue;
      }
      const target =
        wing(u.id) &&
        n.war
          .flatMap((i) => [...g.nations[i].units, ...g.nations[i].cities])
          .find((v) => n.seen.includes(v.at) && preview(w, g, b, n, u, v.at));
      if (target) move(w, g, b, n, u, target.at);
      else
        mission(
          w,
          g,
          n,
          u,
          wing(u.id) && n.war.length
            ? g.turn % 2
              ? "Intercept"
              : "Ground support"
            : "Recon",
        );
      continue;
    }
    if (aiLift(w, g, b, n, u)) continue;
    if (u.person || merchant(u) || u.id === "U91") continue;
    const visited = new Set<number>(),
      start = u.at;
    const task =
      u.id === "U4"
        ? "Settle"
        : b.by[u.id].domain === "Faith"
          ? "Mission"
          : military(b.by[u.id])
            ? n.war.length
              ? "Intercept"
              : "Patrol"
            : readyCrew(u)
              ? "Improve"
              : "Explore";
    const job = assign(w, g, b, n, u, a, task);
    p.orders.push(
      b.by[u.id].name +
        " #" +
        start +
        " / " +
        job.role +
        (job.target === undefined ? "" : " to #" + job.target),
    );

    while (
      visited.size < a.budget[1] &&
      u.mp > 0 &&
      n.units.includes(u) &&
      (!visited.has(u.at) || u.struck)
    ) {
      visited.add(u.at);

      if (aiAction(w, g, b, n, u) && !u.struck) break;
      if (dispatchRepair(w, g, b, n, u)) break;
      if (alpineAI(w, g, b, n, u)) break;
      if (n.war.length && condemn(g, b, n, u)) break;
      if (b.by[u.id].domain === "Faith") {
        if (!enabled(g)) break;
        if (u.id === "U15") {
          ritual(w, g, b, n, u, "Pray");
          break;
        }
        if (
          ["U16", "U21", "U81"].includes(u.id) &&
          g.spirit.policies[g.nations.indexOf(n)] === "Orthodoxy" &&
          ritual(w, g, b, n, u, "Guard")
        )
          continue;
        if (u.id === "U81") break;
        if (["U19", "U82"].includes(u.id) && ritual(w, g, b, n, u, "Teach"))
          continue;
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
        const id = u.alignment ?? g.nations.indexOf(n);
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
      if (
        u.id === "U4" &&
        (job.target === undefined ||
          u.at === job.target ||
          g.turn - job.since > a.budget[2]) &&
        found(w, g, n, u)
      )
        continue;
      while (u.promotions.length + Number(!!u.training) < level(u))
        promote(
          u,
          n.cities.some((c) => c.at === u.at)
            ? "guard"
            : u.promotions.length % 2
              ? "assault"
              : "field",
        );
      if (
        u.hp < 30 + p.behavior.caution * 0.3 &&
        posture(w, g, b, u, "resting")
      )
        continue;
      if (n.war.length && military(b.by[u.id])) {
        const foes = g.nations
          .filter((o, i) => n.war.includes(i))
          .flatMap((o) =>
            [...o.units, ...o.cities].filter((x) => n.seen.includes(x.at)),
          );
        if (u.struck) {
          const safety = (j: number) =>
            Math.min(10, ...foes.map((x) => dist(w, j, x.at)));
          const escape = getNeighbors(w, w.tiles[u.at])
            .filter(
              (j) =>
                n.seen.includes(j) &&
                openStep(w, g, b, n, u, j) &&
                safety(j) > safety(u.at),
            )
            .sort((a, z) => safety(z) - safety(a))[0];
          if (escape !== undefined) move(w, g, b, n, u, escape);
          break;
        }
        const targets = foes
          .map((x) => ({ j: x.at, result: preview(w, g, b, n, u, x.at) }))
          .filter((x) => x.result)
          .map(({ j, result }) => ({
            j,
            score:
              (result!.seize ? 45 : result!.damage) +
              (branch(u.id) === "light" && result!.defender?.caravan
                ? cavalry.intercept
                : 0) -
              result!.counter * (1.5 - p.behavior.risk / 100) +
              Number(a.danger.some((x) => x.at === j)) * 25,
          }))
          .sort((x, y) => y.score - x.score);
        const dest = targets.length
          ? targets[0].score < -8
            ? -1
            : targets[0].j
          : pursuit(w, g, b, n, u);
        if (dest < 0 || !move(w, g, b, n, u, dest))
          posture(w, g, b, u, "fortified");
        continue;
      }
      if (!explore(w, g, b, n, u, a, visited)) {
        if (military(b.by[u.id])) posture(w, g, b, u, "fortified");
        break;
      }
    }
    if (!n.units.includes(u)) continue;
    if (u.at === job.target && task !== "Settle" && task !== "Improve")
      job.target = undefined;
    job.status =
      u.stance === "fortified"
        ? "Holding ground"
        : u.stance === "resting"
          ? "Recovering"
          : task === "Improve" && job.target === undefined
            ? "Awaiting project"
            : start !== u.at || u.mp <= 0
              ? "Active"
              : "Blocked";
    if (job.status === "Blocked") {
      job.stuck++;
      if (job.stuck >= 2) {
        job.target = undefined;
        p.next = g.turn + 1;
      }
      p.orders[p.orders.length - 1] += " / blocked";
      p.failures++;
    } else {
      job.stuck = 0;
      p.orders[p.orders.length - 1] += " / " + job.status;
    }
  }
  p.idle = n.cities.every((c) => !c.queue.length) ? p.idle + 1 : 0;
}
export function turn(w: World, g: Game, b: Book, pilot = false) {
  if (g.winner) return;
  const report = watchReligion(g, b);
  prepareCulture(g);
  refreshLanes(w, g, b);
  g.recap = { start: g.log.length, end: g.log.length, completed: {} };
  discover(w, g, b);
  caravans(w, g, b, pilot);
  const rates = ["Science", "Culture", "Faith"];
  for (const [i, n] of g.nations.entries()) {
    if (!n.cities.length) continue;
    modernizeQueues(w, g, b, n);
    spiritualPlan(w, g, b, i, pilot);
    if (n.minor) prepareMinor(w, g, b, n);
    else if (i || pilot) {
      majorRelations(g, b, n);
      manageForces(w, b, n);
      auto(w, g, b, n);
    }
    endFlights(w, g, b, n);
    refreshUnits(n, b);
    for (const c of n.cities) prepareWorkers(w, g, b, n, c, !!i || pilot);
    operate(w, g, b, n);
    const snapshots = n.cities.map((c) => ({ c, ...income(w, g, b, n, c) }));
    for (const { c, y, land, economy } of snapshots) {
      const lockedBefore =
        c.pins.length + Object.values(c.locks).reduce((sum, v) => sum + v, 0);
      c.food += economy.growthFood;
      const population = c.pop;
      const before = influence(c);
      c.border += Math.max(0, y.Culture);
      if (influence(c) > before) {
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
      earn(g, b, i, c, y, land);
      g.spirit.metrics.faith =
        (g.spirit.metrics.faith || 0) + Math.max(0, y.Faith);
      n.pollution = Math.max(
        0,
        n.pollution + y.Pollution - (n.known.includes("T114") ? 10 : 0),
      );

      const d = b.by[c.queue[0]],
        waiting =
          d &&
          ((d.kind === "Unit" && deployment(w, g, b, n, c, d) == null) ||
            missing(n, d).length > 0 ||
            (d.id === "U4" && c.pop < 2));
      if (!i && !pilot && waiting)
        g.log.push(
          c.name +
            " / " +
            d.name +
            " paused / " +
            (reason(w, g, b, n, c, d) || "No deployment site available."),
        );
      if (i || pilot) aiRecovery(w, g, b, n, c);
      const remaining = recover(w, g, b, n, c, constructionRate(y));
      if (!waiting && (!n.minor || d)) c.work += remaining;
      if (d && !waiting) {
        const cost = price(w, g, b, n, d);
        const restriction = reason(w, g, b, n, c, d);
        if (restriction) {
          if (!i && !pilot)
            g.log.push(
              c.name + " / " + d.name + " removed from queue / " + restriction,
            );
          if (d.kind === "District" || d.kind === "Wonder") {
            delete c.plans[d.id];
            if (!i)
              g.log.push(
                c.name +
                  " - " +
                  (d.kind === "Wonder" ? d.name + " / " + WS.lost : L.lost),
              );
          }
          c.queue.shift();
        } else if (
          c.work >= cost &&
          (!n.minor || d.kind !== "Unit" || n.gold >= R.recruit) &&
          finish(w, g, b, n, c, d)
        ) {
          if (n.minor && d.kind === "Unit") {
            n.gold -= R.recruit;
            n.minor.recruit = g.turn + R.recruitCooldown;
          }
          if (!i) g.recap.completed[g.log.length - 1] = d.id;
          c.work -= cost;
          c.queue.shift();
        }
      }
      if (c.pop !== population) {
        if (!i && lockedBefore > c.pop)
          g.log.push(
            c.name + " / Population loss released a locked assignment",
          );
        prepareWorkers(w, g, b, n, c, !!i || pilot);
      }
      for (const k of rates)
        n.points[k] = (n.points[k] || 0) + Math.max(0, y[k]);
    }

    for (const [j, k] of tracks.entries()) {
      if (k === "Religion" && !enabled(g)) continue;
      const id = n.queue.find((x) => b.by[x].kind === k),
        d = id && b.by[id];
      if (!d) continue;
      const unmet = d.requires.filter((p) => !n.known.includes(p));
      if (d.disabled || unmet.length) {
        if (!i && !pilot)
          g.log.push(
            d.name +
              " / Research paused / " +
              (d.disabled
                ? "Disabled by rules"
                : "Requires " + unmet.map((p) => b.by[p].name).join(", ")),
          );
        continue;
      }
      const cost = price(w, g, b, n, d);
      if (n.points[rates[j]] >= cost) {
        n.points[rates[j]] -= cost;
        n.known.push(d.id);
        modernizeQueues(w, g, b, n);
        if (!i) g.recap.completed[g.log.length] = d.id;
        updatePolicies(b, n);
        n.queue = n.queue.filter((x) => x !== d.id);
        if (!i) g.log.push(g.turn + " · " + n.name + " · " + d.name);
      }
    }
  }
  discover(w, g, b);
  finishFrontier(w, g, b);
  international(w, g, b);
  tickDiplomacy(g);
  mapTurn(w, g);
  dispatchTurn(w, g, b);
  cultureTurn(w, g, b, pilot);
  resolveReligion(w, g, b, pilot);
  report(g);
  for (const n of g.nations) closeLedger(n, g.turn);
  for (const lane of g.commerce.routes) lane.used = 0;
  if (!pilot) continueOrders(w, g, b, g.nations[0]);
  if (!g.result)
    for (const n of g.nations) {
      const result = victory(g, b, n);
      if (!result) continue;
      g.result = snapshot(w, g, b, n.name, result);
      g.winner = n.name + " \u00b7 " + result;
      g.log.push("World history / " + g.result.history[0]);
      break;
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
