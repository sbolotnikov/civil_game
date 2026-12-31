import { getNeighbors, getHexDistance } from "../engine/hex";
import { water, type World } from "../engine/model";
import type { Book } from "./rules";
import {
  refit,
  price,
  move,
  type Game,
  type Nation,
  type Unit,
} from "./engine";
import { military, preview, openStep } from "./battle";
import { battery, weapons } from "./tactical";
import { fires } from "./classes";
import { branch } from "./cavalry";
import { movement, terrain } from "./tactics";
import { bill, held } from "./market";

// Refits use the same costs and legality checks as player orders.
export function modernizeVeteran(w: World, g: Game, b: Book, n: Nation) {
  if (n === g.nations[0] || n.minor || !n.cities.length || g.winner) return;
  const seen = new Set(n.seen);
  const threats = n.war.flatMap((i) =>
    g.nations[i].units.filter((x) => seen.has(x.at) && military(b.by[x.id])),
  );
  const options = n.units
    .flatMap((u) => {
      const d = b.by[u.id],
        next = b.by[d.upgrade || ""];
      if (
        !u.mp ||
        !military(d) ||
        !next ||
        !military(next) ||
        d.domain !== next.domain ||
        next.disabled ||
        !next.requires.every((k) => n.known.includes(k))
      )
        return [];
      if (
        d.role !== next.role &&
        !(branch(d.id) && branch(d.id) === branch(next.id)) &&
        !(d.role === "coastal" && next.role === "naval")
      )
        return [];
      if (
        threats.some(
          (x) =>
            getHexDistance(w, w.tiles[u.at], w.tiles[x.at]) <=
            Math.max(1, b.by[x.id].range || 1),
        )
      )
        return [];
      const gain =
        Math.max(next.str || 0, next.ranged || 0) -
        Math.max(d.str || 0, d.ranged || 0);
      const gold =
        Math.max(0, price(w, g, b, n, next) - price(w, g, b, n, d)) * 2;
      if (
        gain <= 0 ||
        n.gold < gold + 50 ||
        Object.entries(bill(n, next)).some(
          ([k, v]) => (n.stock[k] || 0) < held(g, b, n, k) + v,
        )
      )
        return [];
      const tiers = (weapons(next)?.tier ?? 0) - (weapons(d)?.tier ?? 0);
      return [
        { u, priority: gain + tiers * 10 + Math.min(20, u.xp / 3), next },
      ];
    })
    .sort((a, z) => z.priority - a.priority);
  for (const { u, next } of options) {
    const old = b.by[u.id].name;
    if (n.cities.some((c) => refit(w, g, b, n, c, u))) {
      n.profile.orders.push(
        "Upgrade " + old + " to " + next.name + " #" + u.at,
      );
      return u;
    }
  }
}

// Evaluate a single staging step against the same preview used by combat.
// No hypothetical position may mutate the actual unit or spend an assist.
export function stageSupport(w: World, g: Game, b: Book, n: Nation) {
  if (!n.war.length || g.winner) return;
  const seen = new Set(n.seen),
    distance = (a: number, j: number) =>
      getHexDistance(w, w.tiles[a], w.tiles[j]);
  const foes = n.war.flatMap((i) =>
    g.nations[i].units.filter((x) => seen.has(x.at) && military(b.by[x.id])),
  );
  const targets = new Set([
    ...foes.map((x) => x.at),
    ...n.war.flatMap((i) =>
      g.nations[i].cities.filter((c) => seen.has(c.at)).map((c) => c.at),
    ),
  ]);
  const soldiers = n.units.filter(
    (u) =>
      u.hp >= 45 &&
      u.mp > 0 &&
      !u.struck &&
      u.stance === "ready" &&
      military(b.by[u.id]) &&
      b.by[u.id].domain === "Land" &&
      !water(w.tiles[u.at]),
  );
  const melee = soldiers.filter((u) => !fires(b.by[u.id]));
  const front = new Set<Unit>();
  for (const target of targets) {
    const leads = melee.filter((u) => distance(u.at, target) === 1);
    for (const lead of leads) {
      const before = preview(w, g, b, n, lead, target);
      if (!before || before.seize) continue;
      front.add(lead);
      for (const gun of before.support) front.add(gun);
    }
  }
  if (!front.size) return;
  for (const u of soldiers) {
    const gun = battery(b.by[u.id]);
    if (
      front.has(u) ||
      (!gun && fires(b.by[u.id])) ||
      n.cities.some((c) => c.at === u.at) ||
      n.units.some((x) => x.id === "U91" && x.at === u.at)
    )
      continue;
    const range = gun ? b.by[u.id].range || 1 : 1;
    let best = -1,
      value = 0;
    for (const j of targets) {
      if (distance(u.at, j) > range + 1) continue;
      const lead = melee.find(
        (v) => v !== u && front.has(v) && distance(v.at, j) === 1,
      );
      if (!lead) continue;
      const prior = preview(w, g, b, n, lead, j);
      if (!prior || prior.seize || prior.damage >= prior.hp) continue;
      for (const at of getNeighbors(w, w.tiles[u.at])) {
        if (
          !seen.has(at) ||
          water(w.tiles[at]) ||
          distance(at, j) > range ||
          !openStep(w, g, b, n, u, at)
        )
          continue;
        const mp = u.mp - movement(w, g, b, u, at).cost;
        if (mp <= 0) continue;
        const exposed = foes.filter((x) => distance(at, x.at) <= 1).length;
        if ((gun && exposed) || (!gun && exposed > 1)) continue;
        const staged = { ...u, at, mp };
        const projected = {
          ...n,
          units: n.units.map((x) => (x === u ? staged : x)),
        };
        const after = preview(w, g, b, projected, lead, j);
        if (
          !after ||
          after.power <= prior.power ||
          (gun && !after.support.includes(staged))
        )
          continue;
        const cover = terrain(w.tiles[at]).reduce((s, m) => s + m.value, 0);
        const score =
          after.damage -
          prior.damage +
          prior.counter -
          after.counter +
          ((after.power - prior.power) / prior.power) * 100 +
          cover / 10 +
          Number(distance(lead.at, at) === 1) * 2;
        if (score > value) {
          value = score;
          best = at;
        }
      }
    }
    if (best >= 0 && move(w, g, b, n, u, best)) {
      front.add(u);
      n.profile.orders.push(
        (gun ? "Stage supporting fire" : "Flank") + " #" + best,
      );
    }
  }
}
