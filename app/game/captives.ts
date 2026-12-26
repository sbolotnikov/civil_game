import type { Game, Nation, Unit } from "./engine";
import type { World } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import type { Book } from "./rules";
import { known } from "./diplomacy";
import { military, passable } from "./battle";
import { capacity, personName, reservedProphet } from "./heritage";
import cfg from "../../public/rules/captives.json";
type Prisoner = Nation["captives"][number];
export function civilian(b: Book, u: Unit) {
  const d = b.by[u.id];
  return (
    !!d &&
    !military(d) &&
    d.domain !== "Faith" &&
    !u.group &&
    !u.caravan &&
    u.hp > 0
  );
}
function eligible(g: Game, p: Prisoner, i: number) {
  const o = g.nations[i];
  if (!o?.cities.length) return false;
  if (p.unit.id !== "U96" || p.from === i) return true;
  return (
    !o.minor &&
    !g.spirit.faiths[i] &&
    !reservedProphet(g, i) &&
    (capacity(g).remaining > 0 ||
      (!g.spirit.faiths[p.from] &&
        !g.nations[p.from].units.some((u) => u.id === "U96")))
  );
}
function clear(g: Game, o: Nation, j: number) {
  return !g.nations.some(
    (other) =>
      other !== o &&
      (other.units.some((x) => x.at === j) ||
        other.cities.some((c) => c.at === j)),
  );
}
function destination(w: World, g: Game, b: Book, o: Nation, u: Unit) {
  return o.cities
    .flatMap((c) => [c.at, ...getNeighbors(w, w.tiles[c.at])])
    .find((j) => passable(w, o, b.by[u.id], j) && clear(g, o, j));
}
export function offers(w: World, g: Game, b: Book, n: Nation, p: Prisoner) {
  if (!n.captives.includes(p) || g.winner) return [];
  const u = p.unit,
    value =
      u.person || u.id === "U91"
        ? cfg.greatPerson
        : u.id === "U4"
          ? cfg.settler
          : Math.min(cfg.maximum, cfg.base + Math.floor(b.by[u.id].cost * 0.4));
  return g.nations
    .flatMap((o, i) => {
      if (o === n || !eligible(g, p, i)) return [];
      const home = i === p.from;
      if (
        !home &&
        (!known(g, n.factionId, o.factionId) ||
          n.war.includes(i) ||
          (o.minor && g.diplomacy.factions[o.factionId]?.kind !== "cityState"))
      )
        return [];
      const at = destination(w, g, b, o, u);
      if (at == null) return [];
      const gold = Math.min(
        Math.floor(o.gold),
        Math.floor(value * (home ? 1 : cfg.thirdParty)),
      );
      if (gold < cfg.minimum) return [];
      return [{ i, at, gold, home }];
    })
    .sort((a, z) => +z.home - +a.home || z.gold - a.gold);
}
export function canKeep(g: Game, n: Nation, p: Prisoner) {
  return eligible(g, p, g.nations.indexOf(n));
}
export function settleCaptive(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  p: Prisoner,
  to: number,
  release = false,
) {
  const index = n.captives.indexOf(p),
    i = g.nations.indexOf(n),
    o = g.nations[to],
    u = p.unit;
  if (g.winner || i < 0 || index < 0 || !civilian(b, u) || !eligible(g, p, to))
    return false;
  const a = u.person ? g.heritage.hall[u.person] : undefined;
  if (u.person && (!a?.left || a.owner !== p.from)) return false;
  let at = u.at,
    gold = 0;
  if (to === i && (!clear(g, n, at) || !passable(w, n, b.by[u.id], at))) {
    const safe = destination(w, g, b, n, u);
    if (safe == null) return false;
    at = safe;
  }
  if (release) {
    if (to !== p.from) return false;
    const j = destination(w, g, b, o, u);
    if (j == null) return false;
    at = j;
  } else if (to !== i) {
    const offer = offers(w, g, b, n, p).find((x) => x.i === to);
    if (!offer) return false;
    at = offer.at;
    gold = offer.gold;
  }
  n.captives.splice(index, 1);
  o.gold -= gold;
  n.gold += gold;
  u.at = at;
  u.mp = 0;
  if (a) a.owner = to;
  if (!o.seen.includes(at)) o.seen.push(at);
  o.units.push(u);
  if (!i || !to)
    g.log.push(
      g.turn +
        " / " +
        personName(b, u) +
        " / " +
        (to === i
          ? "Joined " + n.name
          : release
            ? "Returned to " + o.name
            : "Ransomed to " + o.name + " / " + gold + " gold"),
    );
  return true;
}
export function detain(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  enemy: Nation,
  j: number,
) {
  const taken = enemy.units.filter((x) => x.at === j && civilian(b, x));
  for (const u of taken) {
    enemy.units.splice(enemy.units.indexOf(u), 1);
    u.mp = 0;
    u.struck = false;
    u.stance = "ready";
    u.assignment = undefined;
    const p = { unit: u, from: g.nations.indexOf(enemy), turn: g.turn };
    n.captives.push(p);
    if (enemy === g.nations[0] || n === g.nations[0])
      g.log.push(
        g.turn +
          " / " +
          n.name +
          " captured " +
          personName(b, u) +
          " from " +
          enemy.name,
      );
    if (
      n !== g.nations[0] &&
      !settleCaptive(w, g, b, n, p, g.nations.indexOf(n))
    )
      settleCaptive(w, g, b, n, p, p.from, true);
  }
  return taken.length;
}
