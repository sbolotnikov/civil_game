import {
  specialist,
  crewRule,
  readyCrew,
  completeWork,
  advanced as specialized,
} from "./construction";
import { getTilesInRadius as surveyRadius } from "../engine/hex";
import { broken as tunnelDamage } from "./condition";
import { course, sailed, spacecraft, atlas } from "./voyages";
import { siteReward } from "./exploration";
import { branch, difficult, cavalry } from "./cavalry";
import { advanced } from "./worship";
import { slotsFor } from "./freight";
import {
  field,
  fieldTargets,
  people,
  institutionsFor,
  destinations,
} from "./heritage";
import { agreements as commitments } from "./diplomacy";
import { type World, water, peak, fresh, getTileYields } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import { improvement } from "../engine/commodities";
import { type Book, type Def, tracks } from "./rules";
import {
  type Game,
  type Nation,
  type Unit,
  income,
  reason,
  era,
  slots,
  choices,
  issue,
  contract,
  refit,
  price,
  move,
  territory,
  jurisdiction,
} from "./engine";
import { military, openStep, passable } from "./battle";
import {
  contacts,
  relation,
  eligible,
  propose,
  formal,
  canRoute,
  setRoute,
  attitude,
} from "./diplomacy";
import { discovered, successor } from "./progression";
import { resourceReport } from "./economy";
import { order } from "./orders";
import { missing, consume, reservations, bill } from "./market";
import { dist } from "./faith";
import { price as buildPrice } from "./routes";
import { focuses, type Focus } from "./profile";
import cfg from "../../public/rules/strategy.json";
import cities from "../../public/rules/cities.json";
const keys: Record<string, Focus> = {
  Gold: "commerce",
  Food: "expansion",
  Housing: "expansion",
  Production: "industry",
  Energy: "industry",
  Science: "science",
  Culture: "culture",
  Tourism: "culture",
  Faith: "religion",
  Influence: "diplomacy",
  Defense: "military",
};
const preferences = (g: Game, n: Nation, k: Focus) =>
  50 + 50 * (g.diplomacy.factions[n.factionId].personality?.[k] ?? 0);
const eligibleBuild = (d: Def) =>
  ["District", "Building", "Wonder", "Unit"].includes(d.kind);
export function assess(w: World, g: Game, b: Book, n: Nation) {
  const p = n.profile,
    seen = new Set(n.seen),
    home = n.cities[0].at,
    army = n.units.filter((u) => military(b.by[u.id])).length;
  const enemies = g.nations.flatMap((o, i) =>
    n.war.includes(i)
      ? o.units.filter((u) => seen.has(u.at) && military(b.by[u.id]))
      : [],
  );
  const danger = enemies.filter((u) =>
    n.cities.some((c) => dist(w, u.at, c.at) <= cfg.emergency.range),
  );
  const towns = n.cities.map((c) => ({ c, ...income(w, g, b, n, c) })),
    pop = n.cities.reduce((s, c) => s + c.pop, 0);
  const needs = new Set(
    Object.keys(n.ledger.short).filter(
      (k) => n.ledger.short[k] > 0 && discovered(b, n, k),
    ),
  );
  const resources =
    g.turn >= p.next || needs.size || p.idle >= cfg.patience
      ? resourceReport(w, g, b, n)
      : [];
  const researchBoost = new Map<string, number>();
  for (const r of resources) {
    if (r.forecast > 0 || r.importDemand > 0) needs.add(r.name);
    if (r.sites.some((s) => s.owned && !s.active && s.left > 0))
      for (const id of r.extraction)
        researchBoost.set(id, needs.has(r.name) ? 70 : 20);
  }
  if (needs.size) for (const id of ["T60", "T103"]) researchBoost.set(id, 35);
  const projects: { j: number; id: string; value: number }[] = [];
  for (const { c, land, worked } of towns) {
    const head = b.by[c.queue[0]];
    if (head)
      for (const key of missing(n, head))
        if (discovered(b, n, key)) needs.add(key);
    for (const j of land) {
      if (!seen.has(j) || g.tiles[j] || j === c.at) continue;
      const t = w.tiles[j],
        r = discovered(b, n, t.resource) ? t.resource : "",
        id = r ? improvement(r, water(t)) : "I1",
        d = b.by[id];
      if (
        !d ||
        d.disabled ||
        !d.requires.every((k) => n.known.includes(k)) ||
        issue(w, g, c, d, j, land, b)
      )
        continue;
      projects.push({
        j,
        id,
        value:
          (r ? 8 : 1) +
          (needs.has(r) ? 18 : 0) +
          Number(worked.includes(j)) * 5,
      });
    }
  }
  if (
    n.units.some((u) => b.by[u.id].domain === "Air") &&
    n.known.includes("T71") &&
    b.by.I26 &&
    !b.by.I26.disabled &&
    n.gold >= b.by.I26.cost
  ) {
    for (const { c, land } of towns) {
      if (land.some((j) => g.tiles[j] === "I26")) continue;
      const j = land.find(
        (j) => seen.has(j) && !issue(w, g, c, b.by.I26, j, land, b),
      );
      if (j != null) projects.push({ j, id: "I26", value: 7 });
    }
  }
  projects.sort((a, b) => b.value - a.value || a.j - b.j);
  const emergency =
    danger.length || n.cities.length < p.lastCities
      ? "defense"
      : towns.some((x) => x.y.Food < cfg.emergency.food) || pop < p.lastPop
        ? "food"
        : n.gold < cfg.emergency.gold
          ? "budget"
          : towns.some((x) => x.y.Energy < cfg.emergency.energy)
            ? "energy"
            : needs.size
              ? "supplies"
              : "";
  return {
    p,
    seen,
    home,
    army,
    enemies,
    danger,
    towns,
    pop,
    needs: [...needs],
    projects,
    researchBoost,
    emergency,
    budget: cfg.difficulty[g.difficulty],
  };
}
type Assessment = ReturnType<typeof assess>;
function strategy(g: Game, b: Book, n: Nation, a: Assessment) {
  const { p, emergency, towns, army, budget } = a;
  p.decisions = [];
  p.roles = [];
  p.orders = [];
  p.needs = a.needs;
  if (g.turn >= p.next || p.emergency !== emergency || p.idle >= cfg.patience) {
    const priority: Record<string, Focus> = {
      defense: "military",
      food: "expansion",
      budget: "commerce",
      energy: "industry",
      supplies: "industry",
    };
    const urgency: Partial<Record<Focus, number>> = {
      expansion:
        towns.length < 2 ? 36 : towns.length < 4 ? p.behavior.ambition / 4 : 0,
      military: army < towns.length ? 45 : n.war.length ? 35 : 0,
      science: n.known.includes("T86") ? 55 : 0,
      culture: n.tourism > b.balance.thresholds.tourism * 0.55 ? 48 : 0,
      religion: n.known.includes("R3") ? 10 : 0,
      commerce: n.gold > b.balance.thresholds.gold * 0.65 ? 35 : 0,
      diplomacy: n.routes.length >= 2 ? 22 : 0,
    };
    const candidates = focuses
      .map((k) => ({
        k,
        v:
          preferences(g, n, k) +
          (urgency[k] ?? 0) +
          (k === p.objective && !p.emergency ? cfg.commitment : 0) +
          (priority[emergency] === k ? 150 : 0),
      }))
      .sort((x, y) => y.v - x.v);
    const best = candidates[0];
    if (best.k !== p.objective) p.since = g.turn;
    p.objective = best.k;
    p.reason =
      (emergency || "Strategic review") +
      " / " +
      candidates
        .slice(0, 3)
        .map((x) => x.k + " " + Math.round(x.v))
        .join(", ");
    p.next = g.turn + budget[0];
    p.emergency = emergency;
  }
  p.lastCities = towns.length;
  p.lastPop = a.pop;
}
function value(g: Game, n: Nation, d: Def) {
  const p = n.profile;
  const weight = (k: Focus) =>
    preferences(g, n, k) / 12 + (p.objective === k ? 9 : 0);
  let score = 0;
  for (const m of d.mods) {
    const k = keys[m.key];
    if (!k) continue;
    const need =
      (m.key === "Food" && p.emergency === "food") ||
      (m.key === "Energy" && p.emergency === "energy");
    score +=
      (weight(k) + (need ? 35 : 0)) *
      Math.min(2, m.op === "%" ? m.value / 10 : m.value);
  }
  for (const k of focuses) if (cfg.traits[k].includes(d.id)) score += weight(k);
  return score;
}
function research(g: Game, b: Book, n: Nation, a: Assessment) {
  const { p } = a;
  const available = (d: Def) =>
    !d.disabled && d.requires.every((k) => n.known.includes(k));
  for (const kind of tracks) {
    if (n.queue.some((id) => b.by[id]?.kind === kind)) continue;
    const opts = b.items.filter(
      (d) => d.kind === kind && available(d) && !n.known.includes(d.id),
    );
    const useful = new Map<string, number>();
    for (const d of b.items)
      if (
        !d.disabled &&
        d.requires.length &&
        (eligibleBuild(d) ||
          d.kind === "Improvement" ||
          d.kind === "Government" ||
          d.kind === "Supply")
      ) {
        const v =
          d.kind === "Supply" && a.needs.length
            ? 18
            : d.kind === "Improvement"
              ? 14
              : d.kind === "District"
                ? 10 + value(g, n, d)
                : value(g, n, d);
        for (const k of d.requires)
          useful.set(k, Math.max(useful.get(k) ?? 0, v));
      }
    // Carry a fraction of a valuable future unlock to the first available prerequisite.
    const goals = new Map([...useful, ...a.researchBoost]);
    if (p.objective === "science") goals.set("T118", 80);
    if (p.objective === "commerce" || p.objective === "diplomacy")
      goals.set("C9", 50);
    const lookahead = new Map<string, number>();
    function propagate(id: string, v: number, depth: number) {
      const d = b.by[id];
      if (
        !d ||
        d.disabled ||
        n.known.includes(id) ||
        depth > a.budget[2] ||
        v <= (lookahead.get(id) ?? 0)
      )
        return;
      lookahead.set(id, v);
      for (const k of d.requires) propagate(k, v * 0.76, depth + 1);
    }
    for (const [k, v] of goals) propagate(k, v, 0);
    const ranked = opts
      .map((d) => ({
        d,
        v:
          value(g, n, d) +
          (lookahead.get(d.id) || 0) * (p.behavior.planning / 100 + 0.4) +
          (["T06", "T07", "T26", "C9", "R3"].includes(d.id) ? 20 : 0) -
          d.era * 9 -
          Math.sqrt(d.cost) * 0.4,
      }))
      .sort((x, y) => y.v - x.v);
    if (ranked.length) {
      n.queue.push(ranked[0].d.id);
      p.decisions.push(
        kind +
          " / " +
          ranked
            .slice(0, 3)
            .map((x) => x.d.name + " " + Math.round(x.v))
            .join(", "),
      );
    }
  }
  if (g.turn === 1 || g.turn % a.budget[0] === 0) {
    const sorted = (kind: string) =>
      b.items
        .filter(
          (d) => d.kind === kind && available(d) && !successor(b, n, d.id),
        )
        .map((d) => ({
          d,
          v: value(g, n, d) + (d.slots?.reduce((s, v) => s + v, 0) ?? 0) * 12,
        }))
        .sort((x, y) => y.v - x.v);
    n.gov = sorted("Government")[0]?.d.id ?? n.gov;
    n.cards = [];
    for (const { d } of sorted("Policy"))
      if (slots(b, n, [...n.cards, d.id])[5] >= 0) n.cards.push(d.id);
  }
}
function production(w: World, g: Game, b: Book, n: Nation, a: Assessment) {
  const { p, army, towns, projects } = a,
    age = era(b, n);
  const have = (id: string) =>
    n.units.some((x) => x.id === id) ||
    n.cities.some((c) => c.queue.includes(id));
  const guard =
    towns.length +
    Math.floor(p.behavior.readiness / 60) +
    (n.war.length ? 2 : 0);
  const demand = new Set(
    n.units.flatMap((u) => {
      if (!u.person) return [];
      const x = people.find((x) => x.id === u.person);
      return !x || destinations(g, b, g.nations.indexOf(n), x.id).length
        ? []
        : institutionsFor(x.role);
    }),
  );
  const pool = b.items.filter(
    (d) => eligibleBuild(d) && !d.disabled && d.era <= age && d.cost > 0,
  );
  for (const { c, y } of towns) {
    const role = a.danger.some((u) => dist(w, c.at, u.at) <= 4)
      ? "defense"
      : c.pop >= y.Housing
        ? "housing"
        : y.Food <= 0
          ? "growth"
          : c === n.cities[0]
            ? p.objective
            : projects.length
              ? "industry"
              : p.secondary;
    c.focus =
      role === "growth"
        ? "Food"
        : role === "commerce"
          ? "Gold"
          : role === "culture"
            ? "Culture"
            : role === "science"
              ? "Science"
              : role === "religion"
                ? "Faith"
                : "Production";
    p.roles.push(c.name + " / " + role);
    const head = b.by[c.queue[0]];
    if (
      head &&
      (reason(w, g, b, n, c, head) ||
        missing(n, head).length ||
        (role === "defense" &&
          army < towns.length &&
          !military(head) &&
          c.work < price(w, g, b, n, head) * 0.3))
    ) {
      delete c.plans[head.id];
      c.queue.shift();
      p.decisions.push("Replan " + head.name);
    }
    if (c.queue.length) continue;
    const opts: { d: Def; v: number }[] = [];
    for (const d of pool) {
      let v = 10 + value(g, n, d) + (demand.has(d.id) ? 95 : 0);
      if (d.id === "D17") v += n.war.length ? 72 : 42;
      if (
        g.spirit.rules.mode !== "Disabled" &&
        ["D5", "B2", "B3", ...advanced].includes(d.id)
      )
        v +=
          n.profile.primary === "religion"
            ? 85
            : advanced.includes(d.id)
              ? 35
              : !g.spirit.faiths[g.nations.indexOf(n)]
                ? 20
                : 0;
      if (d.kind === "Unit") {
        if (specialist(d.id)) {
          if (
            have("U7") ||
            have("U13") ||
            p.emergency ||
            (!projects.length &&
              (!n.known.includes("T61") ||
                !surveyRadius(w, w.tiles[c.at], 5).some(
                  (j) =>
                    n.seen.includes(j) &&
                    peak(w.tiles[j]) &&
                    !g.tiles[j] &&
                    (!g.roads[j] ||
                      (g.roads[j] === "A5" && tunnelDamage(g, j, "A5"))),
                )))
          )
            continue;
          v = 80;
        } else if (d.id === "U9" || d.id === "U11") {
          if (
            have(d.id) ||
            !fieldTargets(w, g, n, d.id === "U11").some((j) =>
              field(w, g, n, j, d.id === "U11"),
            )
          )
            continue;
          v = 89;
        } else if (d.id === "U4") {
          if (
            have(d.id) ||
            towns.length >= cfg.cityLimit ||
            c.pop < 3 ||
            p.emergency ||
            n.gold < towns.length * 20 ||
            towns.length >= 2 + age + Math.floor(p.behavior.ambition / 40)
          )
            continue;
          v =
            towns.length === 1 ? 104 : 35 + preferences(g, n, "expansion") / 2;
        } else if (d.id === "U2" || d.id === "U3") {
          if (
            !projects.length ||
            have("U2") ||
            have("U3") ||
            n.known.includes(cities.tech)
          )
            continue;
          v = projects[0].value > 5 ? 78 : 39;
        } else if (["U5", "U6"].includes(d.id)) {
          if (
            p.emergency ||
            n.cities.length + n.routes.length < 2 ||
            n.units.filter((u) => ["U5", "U6"].includes(u.id)).length +
              towns.filter((x) => ["U5", "U6"].includes(x.c.queue[0])).length >=
              Math.min(slotsFor(n, g, b), n.routes.length + n.cities.length - 1)
          )
            continue;
          v = n.profile.primary === "commerce" ? 95 : 62;
        } else if (spacecraft(d.id) && !atlas(g) && d.id !== "U67") {
          if (have(d.id)) continue;
          v = 142;
        } else if (d.id === "U67") {
          if (have(d.id)) continue;
          v = 150;
        } else if (military(d)) {
          if (
            army +
              towns.filter(
                (x) => military(b.by[x.c.queue[0]] ?? d) && !!x.c.queue.length,
              ).length >=
              guard ||
            (army >= towns.length && n.gold < cfg.emergency.gold)
          )
            continue;
          v =
            (army < towns.length || role === "defense"
              ? 115
              : n.war.length
                ? 80
                : 26) +
            Math.max(d.str || 0, d.ranged || 0) * 0.6 -
            (d.maintenance || 0) * 2;
          v += mountedPriority(w, g, b, n, c.at, d);
        } else continue;
      } else {
        if (d.kind === "Wonder") {
          if (towns.some((x) => x.c.queue.includes(d.id)) || p.emergency)
            continue;
          v += p.behavior.competition / 6;
        }
        if (d.id === "D18" && !have("U67")) v += 120;
        if (d.kind === "District") v += 12;
        if (
          y.Happiness < 0 &&
          (d.id === "D11" ||
            d.mods.some((m) => m.key === "Happiness" && m.value > 0))
        )
          v += 70;
        if (
          y.Health < 0 &&
          (d.id === "D13" ||
            d.mods.some((m) => m.key === "Health" && m.value > 0))
        )
          v += 60;
        if (
          y.Stability < 30 &&
          (d.id === "D9" ||
            d.mods.some((m) => m.key === "Stability" && m.value > 0))
        )
          v += 75;
        if (
          ["D3", "D8", "B43", "B86"].includes(d.id) &&
          n.routes.length + n.cities.length > slotsFor(n, g, b)
        )
          v += 35;
        if (
          role === "housing" &&
          (d.id === "D2" || d.mods.some((m) => m.key === "Housing"))
        )
          v += 75;
        if (
          role === "growth" &&
          (d.id === "D1" || d.mods.some((m) => m.key === "Food"))
        )
          v += 66;
        if ((role === "defense" || n.war.length) && d.id === "D10") v += 32;
        if (d.maintenance && y.Gold < d.maintenance) v -= 12;
      }
      if (!d.requires.every((k) => n.known.includes(k) || c.built.includes(k)))
        continue;
      if (
        ["D6", "B62", "B63", "B64", "B33", "B69", "D19", "D17"].includes(d.id)
      )
        v +=
          n.profile.primary === "culture"
            ? 85
            : g.heritage.pools[g.nations.indexOf(n)]?.defense
              ? 55
              : 24;
      opts.push({
        d,
        v:
          v /
          Math.pow(1 + price(w, g, b, n, d) / Math.max(1, y.Production), 0.34),
      });
    }
    const held = reservations(n, b);
    let rejected = 0;
    const top = opts
      .sort((x, y) => y.v - x.v)
      .find(({ d, v }) => {
        if (c.built.includes(d.id)) return false;
        const short = Object.entries(bill(n, d)).some(
          ([k, qty]) => (n.stock[k] || 0) < qty + (held[k] || 0),
        );
        const problem = short
          ? "Materials unavailable or reserved"
          : reason(w, g, b, n, c, d);
        if (problem && rejected++ < 2)
          p.decisions.push(
            c.name + " / " + d.name + " " + v.toFixed(1) + " / " + problem,
          );
        return !problem;
      });
    if (!top) {
      p.decisions.push(c.name + " / No legal project");
      continue;
    }
    const d = top.d;
    if (d.kind === "District" || d.kind === "Wonder")
      c.plans[d.id] = choices(w, g, c, d, b)[0].j;
    c.queue.push(d.id);
    p.decisions.push(
      c.name +
        " / " +
        d.name +
        " " +
        top.v.toFixed(1) +
        " / " +
        role +
        " / cost " +
        price(w, g, b, n, d),
    );
  }
}
function outreach(w: World, b: Book, g: Game, n: Nation, a: Assessment) {
  const me = n.factionId,
    { p } = a;
  const partners = contacts(g, me)
    .filter(
      (f) =>
        eligible(g, me, f.id) &&
        f.slot !== undefined &&
        !g.nations[f.slot].minor &&
        (p.cooldown[f.id] ?? 0) <= g.turn,
    )
    .map((f) => {
      const r = relation(g, me, f.id)!,
        v = r.views[me],
        other = g.nations[f.slot!];
      const visibleCities = other.cities.filter((c) => a.seen.has(c.at));
      const nearby = visibleCities.some((c) =>
        n.cities.some((t) => dist(w, c.at, t.at) <= 10),
      );
      const commodityMatch =
        a.needs.length &&
        visibleCities.some((c) =>
          territory(w, g, c).some(
            (j) =>
              a.seen.has(j) &&
              a.needs.includes(w.tiles[j].resource) &&
              discovered(b, n, w.tiles[j].resource),
          ),
        );
      const guards = other.units.filter(
        (u) => a.seen.has(u.at) && military(b.by[u.id]),
      ).length;
      return {
        f,
        r,
        score:
          v.trust +
          v.opinion * 0.3 +
          Number(nearby) * 8 +
          Number(commodityMatch) * 35 +
          (a.danger.length ? guards * 2 : 0) +
          (r.route ? p.behavior.loyalty / 10 : 0) +
          v.cooperation -
          v.grievances +
          (r.state === "war" ? 100 : 0),
      };
    })
    .sort((x, y) => y.score - x.score);
  for (const { f, r } of partners) {
    const other = g.nations[f.slot!],
      war = r.state === "war",
      ai = f.controller === "ai",
      trade = !r.route && canRoute(g, me, f.id) && canRoute(g, f.id, me);
    const visible = other.units.filter(
      (u) => a.seen.has(u.at) && military(b.by[u.id]),
    ).length;
    const rivalTown = other.cities.some(
      (c) => a.seen.has(c.at) && n.cities.some((t) => dist(w, c.at, t.at) < 9),
    );
    const pressure =
      r.views[me].grievances +
      p.behavior.opportunity / 5 +
      p.behavior.aggression / 4 -
      r.views[me].trust / 4;
    const lastConflict = r.history.findLast(
      (e) => e.type === "war" || e.type === "peace",
    );
    if (
      lastConflict &&
      lastConflict.turn + Math.ceil(cfg.cooldown / 2) > g.turn
    )
      continue;
    if (
      !war &&
      !r.route &&
      g.diplomacy.office.settings.aggression !== "Peaceful" &&
      p.behavior.aggression >
        { Low: 82, Normal: 65, High: 48, Extreme: 30, Peaceful: 100 }[
          g.diplomacy.office.settings.aggression
        ] &&
      (!commitments(g, me, f.id).length ||
        (g.diplomacy.office.settings.reliability === "Opportunistic" &&
          pressure > 55)) &&
      (["hostile", "extreme"].includes(attitude(r, me)) ||
        (rivalTown &&
          pressure > 27 &&
          p.behavior.risk > 55 &&
          a.army > visible)) &&
      a.army >= n.cities.length &&
      a.army > a.danger.length &&
      !p.emergency &&
      formal(
        g,
        me,
        f.id,
        "war",
        rivalTown && p.primary === "expansion"
          ? "Capture territory"
          : p.primary === "military"
            ? "Disable rival forces"
            : "Secure borders",
      )
    ) {
      p.cooldown[f.id] = g.turn + cfg.cooldown;
      break;
    }
    if (
      war &&
      a.army > n.cities.length &&
      a.danger.length === 0 &&
      p.behavior.risk > 50
    )
      continue;
    if (!war && !trade && r.views[me].trust < 35) continue;
    const kind = war
      ? "peace"
      : trade
        ? "cooperation"
        : a.needs.length && r.route && ai
          ? "requestResources"
          : "friendship";
    if (!ai && !war && !trade) continue;
    if (
      g.diplomacy.intentions.some(
        (x) =>
          [x.actor, x.target].includes(me) &&
          [x.actor, x.target].includes(f.id) &&
          x.created + cfg.cooldown > g.turn,
      )
    )
      continue;
    const id = "proposal-" + me + "-" + g.turn;
    if (
      !propose(g, {
        id,
        actor: me,
        target: f.id,
        kind,
        priority: war ? 90 : trade ? 60 : 35,
        created: g.turn,
        expires: g.turn + 8,
        status: "pending",
        motivation: war
          ? "Limit military losses"
          : trade
            ? "Open a trade route"
            : kind === "requestResources"
              ? "Shortage of " + a.needs[0]
              : "Build trust after contact",
        terms: {
          route: trade,
          ...(kind === "requestResources" ? { resource: a.needs[0] } : {}),
        },
      })
    )
      continue;
    p.cooldown[f.id] = g.turn + cfg.cooldown;
    const x = g.diplomacy.intentions.at(-1)!;
    if (ai) {
      if (
        (war &&
          other.profile.behavior.flexibility >= 35 &&
          formal(g, me, f.id, "peace")) ||
        (trade &&
          other.profile.behavior.trust + r.views[f.id].trust >= 75 &&
          setRoute(g, me, f.id, true))
      )
        x.status = "fulfilled";
      else if (war || trade) x.status = "rejected";
    } else if (war || trade)
      g.log.push(f.name + " / " + n.name + " / " + x.motivation);
    break;
  }
}
export function planTurn(w: World, g: Game, b: Book, n: Nation) {
  if (g.winner || !n.cities.length || n.profile.last === g.turn) return;
  const a = assess(w, g, b, n);

  a.p.last = g.turn;
  strategy(g, b, n, a);
  outreach(w, b, g, n, a);
  research(g, b, n, a);
  if (a.projects.length && !a.p.emergency && n !== g.nations[0]) {
    for (const u of n.units) {
      const next = b.by[b.by[u.id].upgrade || ""];
      if (
        crewRule(u.id) &&
        next &&
        u.mp > 0 &&
        n.gold > cfg.emergency.gold + 2 * price(w, g, b, n, next) &&
        refit(w, g, b, n, n.cities[0], u)
      )
        break;
    }
  }
  production(w, g, b, n, a);
  if (
    !n.units.some(readyCrew) &&
    n.known.includes(cities.tech) &&
    n.gold > cfg.emergency.gold + a.p.behavior.conservation
  )
    for (const x of a.projects) if (contract(w, g, b, x.j, x.id, n)) break;
  return a;
}

export function assign(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  a: Assessment,
  role: string,
) {
  const p = a.p,
    old = u.assignment;
  const targetValid =
    old?.target !== undefined &&
    a.seen.has(old.target) &&
    !!w.tiles[old.target];
  const job: NonNullable<Unit["assignment"]> = (u.assignment =
    old &&
    old.role === role &&
    old.stuck < 2 &&
    g.turn - old.since <= a.budget[2] &&
    old.objective === p.objective
      ? old
      : {
          role,
          since: g.turn,
          stuck: 0,
          objective: p.objective,
          status: "Assigned",
        });
  if (!targetValid) job.target = undefined;
  if (role === "Improve") {
    job.target = a.projects.find((x) => !g.tiles[x.j])?.j;
    return job;
  }
  if (
    (role === "Patrol" || role === "Intercept") &&
    !a.danger.length &&
    a.army > n.cities.length
  ) {
    const convoy = g.commerce.journeys.find(
      (j) =>
        j.owner === g.nations.indexOf(n) &&
        (j.shipment || j.risk) &&
        ["Outbound", "Returning"].includes(j.status),
    );
    const trader = convoy && n.units.find((x) => x.caravan === convoy.id);
    if (
      trader &&
      !n.units.some(
        (x) =>
          x !== u &&
          military(b.by[x.id]) &&
          (x.at === trader.at || x.assignment?.target === trader.at),
      )
    ) {
      job.target = trader.at;
      return job;
    }
  }
  if (role === "Intercept") {
    job.target = a.danger[0]?.at ?? a.enemies[0]?.at;
    return job;
  }
  if (role === "Mission") return job;
  if (role === "Patrol" && a.army <= n.cities.length) {
    job.target =
      n.cities[
        n.units.filter((x) => military(b.by[x.id])).indexOf(u) % n.cities.length
      ]?.at;
    return job;
  }
  if (job.target !== undefined && job.target !== u.at) return job;
  const settle = role === "Settle";
  const centers = settle
    ? g.nations.flatMap((o) => o.cities.filter((c) => a.seen.has(c.at)))
    : [];
  let best = -Infinity,
    checked = 0;
  for (let i = n.seen.length - 1; i >= 0 && checked < a.budget[1] * 3; i--) {
    const j = n.seen[i],
      t = w.tiles[j];
    if (j === u.at || !passable(w, n, b.by[u.id], j, g)) continue;
    checked++;
    const frontier = getNeighbors(w, t).filter((x) => !a.seen.has(x)).length;
    if (
      settle &&
      (water(t) ||
        peak(t) ||
        t.wonder ||
        centers.some((c) => dist(w, c.at, j) < 3))
    )
      continue;
    if (!settle && !frontier) continue;
    const distance = dist(w, u.at, j);
    const value = settle
      ? getTileYields(t).food * 4 +
        Number(fresh(w, t)) * 5 +
        Number(discovered(b, n, t.resource)) * 3 -
        distance -
        a.enemies.filter((x) => dist(w, x.at, j) <= 3).length * 20
      : frontier * 4 - distance;
    if (value > best) {
      best = value;
      job.target = j;
    }
  }
  return job;
}
export function explore(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  a: Assessment,
  visited: Set<number>,
) {
  const worker = readyCrew(u),
    settler = u.id === "U4";
  const near = getNeighbors(w, w.tiles[u.at]);
  const heritageUnit = ["U9", "U11"].includes(u.id);
  if (u.id === "U1" || heritageUnit) {
    const action = order(w, g, n, u, b);
    if (action?.ready) {
      action.run();
      return true;
    }
  }
  const site = heritageUnit
    ? fieldTargets(w, g, n, u.id === "U11")
        .filter((j) => field(w, g, n, j, u.id === "U11"))
        .sort((x, y) => dist(w, x, u.at) - dist(w, y, u.at))[0]
    : undefined;
  const project =
    worker &&
    a.projects.find(
      (x) =>
        !g.tiles[x.j] && !previewBuild(w, g, b, n, u, b.by[x.id], x.j).reason,
    );
  if (worker && !project) return false;
  if (project && project.j === u.at && build(w, g, b, n, u, b.by[project.id]))
    return true;
  const sailing =
    w.wrapX && b.by[u.id].domain === "Sea" && !n.minor && !sailed(g, n);
  const frontier = (j: number) =>
    getNeighbors(w, w.tiles[j]).filter((x) => !a.seen.has(x)).length;
  const rank = near
    .filter((j) => !visited.has(j) && openStep(w, g, b, n, u, j))
    .map((j) => {
      const t = w.tiles[j],
        seen = a.seen.has(j);
      let v = frontier(j) * 4 + (sailing ? course(w, n, u, j) : 0);
      if (
        seen &&
        siteReward(t.resource) &&
        !g.heritage.discoveries["site:" + j] &&
        discovered(b, n, t.resource)
      )
        v += 30;
      if (branch(u.id) && difficult(t)) v -= branch(u.id) === "light" ? 2 : 8;
      const goal = sailing ? undefined : (site ?? u.assignment?.target);
      if (goal !== undefined) v -= dist(w, j, goal) * (settler ? 28 : 12);
      if (project) v -= dist(w, project.j, j) * 30;
      else if (settler) {
        v += Math.min(5, ...n.cities.map((c) => dist(w, c.at, j))) * 12;
        if ((seen || atlas(g)) && !water(t) && !peak(t))
          v +=
            getTileYields(t).food * 2 +
            Number(fresh(w, t)) * 4 +
            Number(seen && discovered(b, n, t.resource) && !!t.resource) * 3;
      } else if (
        u.id === "U1" &&
        seen &&
        t.resource &&
        discovered(b, n, t.resource) &&
        !g.deposits[j]
      )
        v += 14;
      else if (!sailing && military(b.by[u.id]) && a.army <= n.cities.length)
        v -= Math.max(0, dist(w, j, a.home) - 3) * 30;
      if (a.enemies.some((x) => dist(w, x.at, j) <= 2)) v -= 40;
      return { j, v };
    })
    .sort((x, y) => y.v - x.v || ((x.j + g.turn) % 13) - ((y.j + g.turn) % 13));
  if (!rank.length) return false;
  if (
    !sailing &&
    military(b.by[u.id]) &&
    (u.assignment?.target === u.at || !rank[0].v)
  )
    return false;
  const ok = move(w, g, b, n, u, rank[0].j);
  if (ok) for (const j of getNeighbors(w, w.tiles[u.at])) a.seen.add(j);
  return ok;
}

export function workSite(w: World, g: Game, n: Nation, j: number) {
  const local = n.cities.find((c) => territory(w, g, c).includes(j)),
    c =
      local ??
      n.cities
        .slice()
        .sort((a, b) => dist(w, j, a.at) - dist(w, j, b.at) || a.at - b.at)[0];
  const owner = jurisdiction(w, g)(j);
  return {
    local,
    c,
    land: c ? territory(w, g, c) : [],
    foreign: !!owner && owner.n !== n,
  };
}
export function previewBuild(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  d: Def,
  j = u.at,
  site = workSite(w, g, n, j),
) {
  const { local, c, land, foreign } = site;
  const cost = buildPrice(g, b, j, d);
  const needs = d.requires
    .filter((k) => !n.known.includes(k))
    .map((k) => b.by[k]?.name ?? k);
  const blocked = !c
    ? "No sponsoring city"
    : foreign
      ? "Foreign territory"
      : issue(w, g, c, d, j, land, b) ||
        (d.kind === "Road" &&
        (d.move ?? Infinity) >= (b.by[g.roads[j]]?.move ?? Infinity)
          ? "Requires a faster road"
          : "");
  const reason =
    g.winner ||
    !n.units.includes(u) ||
    !u.hp ||
    !readyCrew(u) ||
    d.disabled ||
    !["Improvement", "Road"].includes(d.kind)
      ? "Construction unavailable"
      : specialized(d.id) && !specialist(u.id)
        ? "Requires Engineer or Automated Builder"
        : needs.length
          ? "Requires " + needs.join(", ")
          : blocked ||
            (u.mp <= 0
              ? "No movement"
              : n.gold < cost
                ? "Insufficient gold"
                : missing(n, d).length
                  ? "Missing materials"
                  : "");
  return { reason, cost, blocked, c, local };
}
export function build(w: World, g: Game, b: Book, n: Nation, u: Unit, d: Def) {
  const j = u.at;
  d = b.by[d.id];
  if (!d) return false;
  const { local, c, cost, reason } = previewBuild(w, g, b, n, u, d);
  if (!c || reason || !consume(n, d)) return false;
  n.gold -= cost;
  (d.kind === "Road" ? g.roads : g.tiles)[j] = d.id;
  if (!local && d.kind === "Improvement") {
    const sponsor = jurisdiction(w, g)(j)?.c ?? c;
    if (!sponsor.outposts.includes(j)) sponsor.outposts.push(j);
    if (n === g.nations[0])
      g.log.push(
        sponsor.name +
          " claimed " +
          d.name +
          " #" +
          j +
          ". Connect it by road.",
      );
  }
  return completeWork(n, u) ? "spent" : true;
}

export function mountedPriority(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  at: number,
  d: Def,
) {
  const k = branch(d.id);
  if (!k && d.role !== "pike") return 0;
  const foes = n.war.flatMap((i) =>
    g.nations[i].units.filter(
      (x) => n.seen.includes(x.at) && dist(w, at, x.at) < 9,
    ),
  );
  if (d.role === "pike")
    return foes.some((x) => b.by[x.id].role === "mounted")
      ? cavalry.aiCounter
      : 0;
  const near = getNeighbors(w, w.tiles[at])
    .map((j) => w.tiles[j])
    .filter((t) => !water(t) && !peak(t));
  const open = near.filter((t) => !difficult(t)).length > near.length / 2;
  const counter = foes.some((x) => b.by[x.id].role === "pike");
  return (
    (open ? cavalry.aiOpen : k === "light" ? 0 : -cavalry.aiRough) +
    (k === "light" && foes.some((x) => x.caravan) ? cavalry.intercept : 0) +
    (counter && d.role === "mounted"
      ? k === "mobile"
        ? 0
        : -cavalry.aiCounter
      : 0) -
    n.units.filter((x) => branch(x.id) === k).length * 5
  );
}
