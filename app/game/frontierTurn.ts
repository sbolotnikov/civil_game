import { aiAction } from "./damage";
import type { World } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import {
  type Game,
  type Nation,
  type Unit,
  move,
  reveal,
  reason,
  choices,
  territory,
  issue,
  price,
  era,
} from "./engine";
import { type Book, tracks } from "./rules";
import {
  type Deal,
  actions,
  deal,
  note,
  placeable,
  seedCommunities,
  factionOf,
  advanceCommunity,
  minors,
} from "./communities";
import {
  formal,
  known,
  relation,
  record,
  canRoute,
  setRoute,
} from "./diplomacy";
import { condemn, military, preview, openStep, posture } from "./battle";
import { dist } from "./faith";
import { missing } from "./market";
import { build } from "./planner";
import { discovered } from "./progression";
import { improvement } from "../engine/commodities";
import { water } from "../engine/model";
import R from "../../public/rules/frontier.json";
export function raid(
  w: World,
  g: Game,
  b: Book,
  o: Nation,
  u: Unit,
  n: Nation,
) {
  const m = o.minor,
    c = n.cities.find(
      (c) => dist(w, c.at, u.at) === 1 && o.seen.includes(c.at),
    );
  if (
    !m ||
    !c ||
    n.minor ||
    g.winner ||
    !o.units.includes(u) ||
    u.mp <= 0 ||
    !military(b.by[u.id]) ||
    m.raid > g.turn ||
    !o.war.includes(g.nations.indexOf(n)) ||
    n.gold < 1 ||
    (m.tribute[n.factionId] ?? 0) > g.turn ||
    n.units.some((x) => x.at === c.at && military(b.by[x.id]))
  )
    return false;
  const loot = Math.min(R.raid, Math.floor(n.gold));
  n.gold -= loot;
  o.gold += loot;
  u.mp = 0;
  m.raid = g.turn + R.raidCooldown;
  record(g, o.factionId, n.factionId, "adjustment", {
    source: "raid-" + g.turn + "-" + o.factionId,
    location: c.at,
    context: { action: "raid", gold: loot },
    delta: { grievances: 10, trust: -5, opinion: -10 },
  });
  note(g, o, "Raid on " + c.name + " / " + loot + " gold", n === g.nations[0]);
  return true;
}
function army(w: World, g: Game, b: Book, n: Nation) {
  const m = n.minor!,
    id = n.factionId,
    seen = new Set(n.seen);
  const nearby = g.nations.filter(
    (o) =>
      !o.minor &&
      o.cities.length &&
      known(g, id, o.factionId) &&
      o.cities.some((c) => seen.has(c.at) && dist(w, c.at, m.home) <= 9),
  );
  if (
    !n.war.length &&
    n.units.length >= 2 &&
    m.temper * R.aggression[g.frontier.aggression] > 64 &&
    g.turn >= m.raid &&
    g.turn - m.since >= 4
  ) {
    const target = nearby.find((o) => {
      const r = relation(g, id, o.factionId)!;
      return (
        r.state === "peace" &&
        !r.route &&
        r.views[id].trust < 55 &&
        (m.tribute[o.factionId] ?? 0) <= g.turn &&
        (m.protection[o.factionId] ?? 0) <= g.turn &&
        !r.history.some(
          (e) => e.type === "peace" && e.turn + R.duration > g.turn,
        ) &&
        o.cities.some(
          (c) =>
            seen.has(c.at) &&
            !o.units.some((u) => u.at === c.at && military(b.by[u.id])),
        )
      );
    });
    if (target) formal(g, id, target.factionId, "war");
  }
  const foes = g.nations.filter((o, i) => n.war.includes(i)),
    targets = foes.flatMap((o) => o.units.filter((u) => seen.has(u.at)));
  const guards = n.units.filter((u) => military(b.by[u.id]));
  for (const [index, u] of guards.entries()) {
    if (u.mp <= 0 || aiAction(w, g, b, n, u) || condemn(g, b, n, u)) continue;
    const retreat = u.hp < 45 || m.raid > g.turn;
    if (retreat && u.at === m.home) {
      if (!posture(w, g, b, u, "resting")) posture(w, g, b, u, "fortified");
      continue;
    }
    const attack = targets
      .map((t) => ({ j: t.at, p: preview(w, g, b, n, u, t.at) }))
      .filter((x) => x.p?.defender && x.p.counter < u.hp)
      .sort((a, b) => b.p!.damage - a.p!.damage)[0];
    if (attack && !retreat && move(w, g, b, n, u, attack.j)) {
      m.task = "Defend territory";
      continue;
    }
    if (!index && u.at === m.home) {
      posture(w, g, b, u, "fortified");
      continue;
    }
    if (!retreat && foes.some((o) => raid(w, g, b, n, u, o))) {
      m.task = "Return with plunder";
      continue;
    }
    const goal =
      retreat || !index
        ? m.home
        : (targets.find((t) => dist(w, t.at, m.home) < 6)?.at ??
          foes
            .flatMap((o) => o.cities)
            .find((c) => seen.has(c.at) && dist(w, c.at, m.home) <= 10)?.at);
    const options = getNeighbors(w, w.tiles[u.at]).filter(
      (j) =>
        openStep(w, g, b, n, u, j) &&
        !g.nations.some((o) => o !== n && o.cities.some((c) => c.at === j)),
    );
    const score = (j: number) =>
      goal === undefined
        ? Number(!seen.has(j)) * 6 -
          Math.abs(dist(w, m.home, j) - 3) +
          ((j + g.turn) % 7) * 0.25
        : -dist(w, j, goal);
    const dest = options.sort((a, b) => score(b) - score(a))[0];
    if (dest !== undefined && move(w, g, b, n, u, dest))
      m.task = retreat
        ? "Retreat"
        : goal === undefined
          ? "Patrol"
          : "Pursue threat";
  }
}
function projects(w: World, g: Game, b: Book, n: Nation) {
  const m = n.minor!,
    c = n.cities[0],
    f = factionOf(g, n),
    land = territory(w, g, c);
  const worker = n.units.find((u) => u.id === "U2");
  if (worker && !aiAction(w, g, b, n, worker)) {
    const sites = land
      .filter((j) => !g.tiles[j])
      .map((j) => {
        const t = w.tiles[j],
          has = discovered(b, n, t.resource);
        return {
          j,
          has,
          d: b.by[has ? improvement(t.resource, water(t)) : "I1"],
        };
      })
      .filter(
        ({ j, d }) =>
          d &&
          !d.disabled &&
          d.requires.every((k) => n.known.includes(k)) &&
          !issue(w, g, c, d, j, land, b),
      )
      .sort((x, y) => Number(y.has) - Number(x.has));
    const site = sites[0];
    if (site) {
      if (worker.at === site.j) build(w, g, b, n, worker, site.d);
      else
        getNeighbors(w, w.tiles[worker.at])
          .filter((j) => openStep(w, g, b, n, worker, j))
          .sort((x, y) => dist(w, x, site.j) - dist(w, y, site.j))
          .some((j) => move(w, g, b, n, worker, j));
    }
  }
  if (c.queue.length && missing(n, b.by[c.queue[0]]).length) c.queue.shift();
  if (c.queue.length) return;
  const count = n.units.filter((x) => military(b.by[x.id])).length;
  const cap = Math.min(
    R.stages[f.stage].army,
    c.pop,
    1 + Math.floor(n.gold / (R.recruit * 2)) + Number(m.type === "Warrior"),
  );
  const guard = count < cap && n.gold >= R.recruit && m.recruit <= g.turn;
  const preferred = {
    Agricultural: "D1",
    Military: "D10",
    Maritime: "D8",
    Commercial: "D3",
    Cultural: "D6",
    Scientific: "D4",
    Religious: "D5",
    Industrial: "D7",
  }[m.school];
  const pool = b.items.filter((d) => {
    if (
      d.disabled ||
      !d.cost ||
      d.era > Math.min(f.stage, era(b, n)) ||
      !d.requires.every((k) => n.known.includes(k) || c.built.includes(k)) ||
      c.built.includes(d.id)
    )
      return false;
    if (d.kind === "Unit")
      return d.id === "U2"
        ? f.stage >= 2 &&
            !worker &&
            land.some(
              (j) => !g.tiles[j] && discovered(b, n, w.tiles[j].resource),
            )
        : guard &&
            military(d) &&
            (d.domain === "Land" ||
              (m.type === "Maritime" && d.domain === "Sea" && count > 0)) &&
            (!f.stage ? d.id === "U23" : true);
    if (d.kind === "District") return f.stage >= 2;
    return (
      d.kind === "Building" &&
      (f.stage >= 3 ||
        (f.stage > 0 && ["B12", "B14", "B15", "B17", "B18"].includes(d.id)))
    );
  });
  const score = (d: (typeof pool)[number]) =>
    (d.kind === "Unit"
      ? d.id === "U2"
        ? 58
        : (!count || n.war.length ? 180 : 55) + (d.str ?? 0)
      : d.id === preferred
        ? 100
        : d.kind === "District" &&
            !Object.keys(c.sites).some((id) => id.startsWith("D"))
          ? 85
          : d.id === "B12"
            ? 63
            : 35) -
    price(w, g, b, n, d) * 0.09;
  const best = pool
    .sort((a, b) => score(b) - score(a))
    .find((d) => !missing(n, d).length && !reason(w, g, b, n, c, d));
  if (best) {
    if (best.kind === "District" || best.kind === "Wonder")
      c.plans[best.id] = choices(w, g, c, best, b)[0].j;
    c.queue.push(best.id);
    m.task = "Produce " + best.name;
  }
}
export function prepareMinor(w: World, g: Game, b: Book, n: Nation) {
  const m = n.minor!,
    c = n.cities[0],
    f = factionOf(g, n);
  if (m.acted >= g.turn || !c) return;
  m.acted = g.turn;
  m.task = "Develop home";
  if (
    g.frontier.relocation &&
    m.type === "Nomad" &&
    !f.stage &&
    !n.war.length &&
    g.turn - m.moved >= 12 &&
    !c.built.length
  ) {
    const j = n.seen.find((j) => dist(w, m.home, j) <= 5 && placeable(w, g, j));
    if (j !== undefined) {
      const old = m.home;
      c.at = m.home = j;
      for (const u of n.units) if (u.at === old) u.at = j;
      m.moved = g.turn;
      note(g, n, "Moved camp to #" + j);
      reveal(w, n, b);
    }
  }
  if (f.stage >= 3 && (!m.request || m.request.expires <= g.turn)) {
    const kind =
      n.war.length || n.units.length < 2
        ? "Protection"
        : m.school === "Religious" &&
            g.spirit.rules.mode !== "Disabled" &&
            (n.points.Faith || 0) < 100
          ? "Faith"
          : n.gold < 100
            ? "Gold"
            : c.food < 20
              ? "Food"
              : undefined;
    if (kind) {
      m.request = {
        kind,
        expires: g.turn + R.questTurns,
        amount:
          kind === "Faith"
            ? 30
            : kind === "Gold"
              ? 50
              : kind === "Food"
                ? 12
                : 0,
      };
      note(g, n, "Requested " + kind.toLowerCase());
    }
  }
  for (const kind of tracks) {
    if (
      n.queue.some((id) => b.by[id].kind === kind) ||
      !f.stage ||
      (kind === "Religion" && f.stage < 3)
    )
      continue;
    const priority = [
      "T02",
      "T06",
      "T03",
      "T07",
      "T04",
      "T11",
      "T01",
      "T09",
      "T14",
      "C1",
      "C3",
      "C9",
      "C5",
      "R1",
    ];
    const rank = (id: string) =>
      priority.includes(id) ? priority.indexOf(id) : 100;
    const d = b.items
      .filter(
        (d) =>
          d.kind === kind &&
          !d.disabled &&
          d.era <= Math.max(0, f.stage - 1) &&
          !n.known.includes(d.id) &&
          d.requires.every((k) => n.known.includes(k)),
      )
      .sort((x, y) => rank(x.id) - rank(y.id) || x.cost - y.cost)[0];
    if (d) n.queue.push(d.id);
  }
  army(w, g, b, n);
  projects(w, g, b, n);
}
export function majorRelations(g: Game, b: Book, n: Nation) {
  if (g.turn % 4 !== g.nations.indexOf(n) % 4) return;
  const { primary, secondary, behavior } = n.profile;
  const priority = (o: Nation) => {
    const focus = (
      {
        Commercial: "commerce",
        Industrial: "industry",
        Maritime: "commerce",
        Agricultural: "expansion",
        Military: "military",
        Religious: "religion",
        Cultural: "culture",
        Scientific: "science",
      } as const
    )[o.minor!.school];
    const trust = relation(g, n.factionId, o.factionId)!.views[n.factionId]
      .trust;
    return (
      trust +
      (primary === focus ? 24 : secondary === focus ? 12 : 0) +
      (o.minor!.request && !o.minor!.request.completed
        ? behavior.loyalty / 5
        : 0) +
      (n.war.includes(g.nations.indexOf(o)) ? 60 : 0)
    );
  };
  const partners = minors(g)
    .filter((o) => known(g, n.factionId, o.factionId))
    .sort((x, y) => priority(y) - priority(x));
  for (const o of partners) {
    const options = actions(g, b, n, o),
      m = o.minor!;
    if (!options.length) continue;
    const war = n.war.includes(g.nations.indexOf(o));
    const wanted: Deal[] = war
      ? behavior.aggression > 65 && n.units.length > o.units.length * 2
        ? []
        : ["tribute"]
      : [
          "integrate",
          "quest",
          ...(n.war.length ? ["hire" as const] : []),
          ...(primary === "diplomacy" || behavior.loyalty >= 50
            ? ["protect" as const]
            : []),
          m.type === "Merchant" ||
          primary === "commerce" ||
          factionOf(g, o).stage === 4
            ? "gift"
            : "aid",
        ];
    if (
      !war &&
      !relation(g, n.factionId, o.factionId)?.route &&
      canRoute(g, n.factionId, o.factionId) &&
      canRoute(g, o.factionId, n.factionId) &&
      setRoute(g, n.factionId, o.factionId, true)
    )
      break;
    if (n.gold < 70 + behavior.conservation && !war) continue;
    const k = wanted.find((k) => options.includes(k));
    if (k && deal(g, b, n, o, k)) break;
  }
}
export function finishFrontier(w: World, g: Game, b: Book) {
  for (const o of minors(g)) {
    const m = o.minor!;
    for (const [id, end] of Object.entries(m.protection)) {
      const f = g.diplomacy.factions[id],
        n = f?.slot === undefined ? undefined : g.nations[f.slot];
      if (!n?.cities.length || end <= g.turn) continue;
      for (const i of o.war) {
        const enemy = g.nations[i];
        if (
          !enemy ||
          enemy === n ||
          !known(g, id, enemy.factionId) ||
          !known(g, o.factionId, enemy.factionId)
        )
          continue;
        const r = relation(g, o.factionId, enemy.factionId)!;
        if (
          r.history.findLast((e) => e.type === "war")?.actor ===
            enemy.factionId &&
          !n.war.includes(i)
        )
          formal(g, id, enemy.factionId, "war");
      }
    }
    advanceCommunity(g, o);
  }
  if (g.frontier.late && g.turn % R.spawnEvery === 0)
    seedCommunities(w, g, b, true);
}
