import { worshipLock } from "./worship";
import { enabled, alignment } from "./spirit";
import { sharedAccess } from "./contacts";
import { interaction, record } from "./diplomacy";
import { spendCharge } from "./progression";
import type { World } from "../engine/model";
import { getHexDistance } from "../engine/hex";
import type { Game, City, Nation, Unit } from "./engine";
import type { Book, Def } from "./rules";
import data from "../../public/rules/faithUnits.json";
import F from "../../public/locales/en/faithUnits.json";
export function convert(c: City, id: number) {
  const total = Object.values(c.followers).reduce((a, b) => a + b, 0);
  if (total >= c.pop) {
    const rival = Object.keys(c.followers).find(
      (k) => +k !== id && c.followers[k] > 0,
    );
    if (!rival) return;
    c.followers[rival]--;
  }
  c.followers[id] = (c.followers[id] || 0) + 1;
}

export const path = (id: string) => data[id as keyof typeof data];
export const roleNote = (id: string) => F[id as keyof typeof data] || F.title;
export const faithRank = (u: Unit) =>
  F.rank[[3, 12, 24].filter((x) => u.xp >= x).length];
export const dist = (w: World, i: number, j: number) =>
  getHexDistance(w, w.tiles[i], w.tiles[j]);
export const home = (w: World, n: Nation, u: Unit) =>
  n.cities.some((c) => dist(w, c.at, u.at) <= 1);
export function strength(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  initiating = false,
) {
  const i = u.alignment ?? g.nations.indexOf(n),
    near = g.nations.some((o) =>
      o.cities.some(
        (c) => dist(w, u.at, c.at) <= 1 && c.followers[i] > c.pop / 2,
      ),
    );
  const support = n.units.filter(
    (a) =>
      a !== u &&
      (a.alignment ?? g.nations.indexOf(n)) === i &&
      b.by[a.id].domain === "Faith" &&
      dist(w, u.at, a.at) <= 1,
  );
  const boost =
    (near ? 15 : 0) +
    Math.min(20, support.length * 5) +
    (support.some((a) => ["U20", "U22"].includes(a.id)) ? 15 : 0) +
    (u.id === "U16" && home(w, n, u) ? 25 : 0) +
    (u.id === "U19" && initiating ? 20 : 0) +
    Math.min(25, u.xp);
  return Math.max(
    1,
    Math.round(
      (b.by[u.id].str || 1) * (1 + boost / 100) * (0.6 + 0.004 * u.resolve),
    ),
  );
}
export function debate(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  if (
    !enabled(g) ||
    !path(u.id)?.debate ||
    g.winner ||
    !u.mp ||
    !n.known.includes("R3") ||
    !n.seen.includes(j) ||
    dist(w, u.at, j) !== 1
  )
    return;
  const rivalFaith = (o: Nation, x: Unit) =>
    x.at === j &&
    b.by[x.id].domain === "Faith" &&
    (x.alignment ?? g.nations.indexOf(o)) !==
      (u.alignment ?? g.nations.indexOf(n));
  const enemy = g.nations.find(
    (o) => o !== n && o.cities.length && o.units.some((x) => rivalFaith(o, x)),
  );
  if (!enemy) return;
  const rival = enemy.units
    .filter((x) => rivalFaith(enemy, x))
    .sort(
      (a, c) => strength(w, g, b, enemy, c) - strength(w, g, b, enemy, a),
    )[0];
  const attack = strength(w, g, b, n, u, true),
    defense = strength(w, g, b, enemy, rival);
  const hit = Math.min(
    rival.resolve,
    Math.max(1, Math.round(38 * Math.sqrt(attack / defense))),
  );
  const loss = Math.min(
    u.resolve,
    Math.max(1, Math.round(28 * Math.sqrt(defense / attack))),
  );
  const win = hit === rival.resolve,
    lose = loss === u.resolve;
  const winner = win === lose ? undefined : win ? n : enemy;
  const id = winner
    ? ((win ? u : rival).alignment ?? g.nations.indexOf(winner))
    : -1;
  const city =
    winner &&
    g.nations
      .flatMap((o) => o.cities)
      .filter((c) => dist(w, j, c.at) <= 3 && (c.followers[id] || 0) < c.pop)
      .sort((a, c) => dist(w, j, a.at) - dist(w, j, c.at) || a.at - c.at)[0];
  return {
    enemy,
    rival,
    attack,
    defense,
    hit,
    loss,
    win,
    lose,
    winner,
    id,
    city,
  };
}
export function contest(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  const p = debate(w, g, b, n, u, j);
  if (!p) return false;
  u.mp = 0;
  u.resolve -= p.loss;
  p.rival.resolve -= p.hit;
  u.xp += 4;
  p.rival.xp += 2;
  const retreat = (x: Unit, o: Nation) => {
    x.at = o.cities[0].at;
    x.mp = 0;
    x.resolve = 50;
  };
  if (p.win) retreat(p.rival, p.enemy);
  if (p.lose) retreat(u, n);
  if (p.city) convert(p.city, p.id);
  interaction(g, n, p.enemy, "debate", j, { hit: p.hit, loss: p.loss });
  if (g.nations[0] === n || g.nations[0] === p.enemy)
    g.log.push(
      F.battle +
        " / " +
        g.nations[u.alignment ?? g.nations.indexOf(n)].religion +
        " -" +
        p.loss +
        " / " +
        g.nations[p.rival.alignment ?? g.nations.indexOf(p.enemy)].religion +
        " -" +
        p.hit +
        (p.winner
          ? " / " +
            g.nations[p.id].religion +
            (p.city ? " +1 " + p.city.name : "")
          : ""),
    );
  return true;
}
export function promotion(g: Game, b: Book, n: Nation, u: Unit, d: Def) {
  const rank = path(u.id),
    cost = Math.max(
      0,
      Math.ceil((d.cost - b.by[u.id].cost) * b.balance.speeds[g.speed][0]),
    );
  return {
    cost,
    ready:
      enabled(g) &&
      g.spirit.rules.promotions &&
      n.cities.some((c) => !worshipLock(g, b, n, c, d.id)) &&
      (u.id !== "U15" || alignment(g, n, n.cities[0]) !== undefined) &&
      d.id !== "U22" &&
      !!rank?.next.some((id) => id === d.id) &&
      !g.winner &&
      u.mp > 0 &&
      !d.disabled &&
      d.requires.every((id) => n.known.includes(id)) &&
      u.xp >= rank.xp &&
      (n.points.Faith || 0) >= cost,
  };
}
export function advance(g: Game, b: Book, n: Nation, u: Unit, d: Def) {
  const p = promotion(g, b, n, u, d);
  if (!p.ready) return false;
  n.points.Faith = (n.points.Faith || 0) - p.cost;
  u.alignment ??= alignment(g, n, n.cities[0]) ?? g.nations.indexOf(n);
  u.id = d.id;
  u.mp = 0;
  u.charges = d.charges || 0;
  u.resolve = 100;
  return true;
}
export function preach(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  c: City,
) {
  const i = u.alignment ?? g.nations.indexOf(n);
  if (
    g.winner ||
    !u.mp ||
    !u.charges ||
    !enabled(g) ||
    !n.units.includes(u) ||
    !g.nations.some((o) => o.cities.includes(c)) ||
    ["U15", "U81", "U82"].includes(u.id) ||
    b.by[u.id].domain !== "Faith" ||
    !n.known.includes("R3") ||
    dist(w, u.at, c.at) > 1 ||
    (c.followers[i] || 0) >= c.pop
  )
    return false;
  const count = Math.min(
    path(u.id)?.spread || 1,
    c.pop - (c.followers[i] || 0),
  );
  u.alignment = i;
  for (let a = 0; a < count; a++) convert(c, i);
  g.spirit.metrics.missions = (g.spirit.metrics.missions || 0) + 1;
  u.xp += 3;
  u.mp = 0;
  spendCharge(n, u);
  const owner = g.nations.find((o) => o.cities.includes(c));
  if (owner && owner !== n) {
    interaction(g, n, owner, "mission", c.at, { count });
    const authorized =
      sharedAccess(g, n.factionId, owner.factionId)?.religiousTolerance ||
      g.spirit.state[g.nations.indexOf(owner)] === i;
    if (!authorized) {
      record(g, n.factionId, owner.factionId, "adjustment", {
        source: "mission-" + g.diplomacy.serial,
        context: { action: "Unauthorized mission" },
        delta: { trust: -2, grievances: 2 },
      });
      g.spirit.metrics.unauthorized = (g.spirit.metrics.unauthorized || 0) + 1;
    }
  }
  if (g.nations[0] === n || owner === g.nations[0])
    g.log.push(c.name + " / " + g.nations[i].religion + " +" + count);
  return true;
}
export function renew(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  const d = b.by[u.id];
  if (
    !enabled(g) ||
    g.winner ||
    !u.mp ||
    d.domain !== "Faith" ||
    !home(w, n, u)
  )
    return false;
  u.mp = 0;
  u.resolve = 100;
  u.charges = Math.max(u.charges, d.charges || 0);
  return true;
}
export function tend(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  if (!enabled(g) || u.id !== "U18" || !u.mp || !u.charges || g.winner)
    return false;
  const allies = n.units.filter(
    (a) =>
      a !== u &&
      b.by[a.id].domain === "Faith" &&
      a.resolve < 100 &&
      dist(w, u.at, a.at) <= 1,
  );
  if (!allies.length) return false;
  for (const a of allies) a.resolve = Math.min(100, a.resolve + 35);
  spendCharge(n, u);
  u.mp = 0;
  u.xp += 3;
  return true;
}
