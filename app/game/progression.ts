import { trimStaff } from "./staff";
import { commodity } from "../engine/commodities";
import type { Book, Def } from "./rules";
import type { Game, Nation, Unit, City } from "./engine";
import type { World } from "../engine/model";
import { getHexDistance } from "../engine/hex";
import cfg from "../../public/rules/progression.json";
import L from "../../public/locales/en/progression.json";

export function discovered(b: Book, n: Nation, key: string) {
  if (!key) return false;
  const good = commodity(key);
  const supply = good
    ? b.by[good.id]
    : b.items.find((d) => d.kind === "Supply" && d.name === key);
  return (
    !!supply &&
    !supply.disabled &&
    supply.requires.every((id) => n.known.includes(id))
  );
}
export function exploredWorld(w: World, b: Book, n: Nation): World {
  const visible = new Set(
    b.items
      .filter(
        (d) =>
          d.kind === "Supply" &&
          !d.disabled &&
          d.requires.every((id) => n.known.includes(id)),
      )
      .map((d) => d.name),
  );
  return {
    ...w,
    tiles: w.tiles.map((t) =>
      t.resource && !visible.has(commodity(t.resource)?.name ?? t.resource)
        ? { ...t, resource: "" }
        : t,
    ),
  };
}
export function successor(b: Book, n: Nation, id: string) {
  const next = (cfg.policies as Record<string, string>)[id];
  const d = b.by[next];
  return d && !d.disabled && d.requires.every((x) => n.known.includes(x))
    ? d
    : undefined;
}
export function superseded(n: Nation, id: string) {
  const next = (cfg.replacedBonuses as Record<string, string>)[id];
  return n.known.includes(id) && n.known.includes(next) ? next : undefined;
}
export function updatePolicies(b: Book, n: Nation) {
  n.cards = [...new Set(n.cards.map((id) => successor(b, n, id)?.id ?? id))];
}
export function spendCharge(n: Nation, u: Unit) {
  if (u.charges <= 0) return false;
  u.charges--;
  if (u.charges === 0) {
    const i = n.units.indexOf(u);
    if (i >= 0) n.units.splice(i, 1);
    return true;
  }
  return false;
}
export function loseCitizen(c: City) {
  if (c.pop <= 1) return false;
  c.pop--;
  trimStaff(c);
  if (Object.values(c.followers).reduce((a, v) => a + v, 0) > c.pop) {
    const key = Object.keys(c.followers).sort(
      (a, b) => c.followers[b] - c.followers[a],
    )[0];
    c.followers[key]--;
  }
  return true;
}
export function closest(w: World, n: Nation, u: Unit) {
  const distance = (c: City) => getHexDistance(w, w.tiles[u.at], w.tiles[c.at]);
  const c = [...n.cities].sort((a, b) => distance(a) - distance(b))[0];
  return c && u.mp > 0 && distance(c) <= cfg.joinRadius ? c : undefined;
}
export function retirementLock(u: Unit, d: Def) {
  if (
    u.person ||
    d.id !== u.id ||
    d.kind !== "Unit" ||
    /^U(22|9[1-9])$/.test(u.id)
  )
    return "Great People cannot be disbanded.";
  if (u.caravan) return "End the trade route first.";
  return "";
}
export function retire(g: Game, n: Nation, u: Unit, d: Def, c?: City) {
  const i = n.units.indexOf(u);
  if (
    g.winner ||
    i < 0 ||
    !g.nations.includes(n) ||
    retirementLock(u, d) ||
    (c && !n.cities.includes(c))
  )
    return false;
  u.journey = undefined;
  u.assignment = undefined;
  n.units.splice(i, 1);
  if (c) {
    c.pop++;
    c.history.push(g.turn + " / " + d.name + " / " + L.joined);
  }
  g.log.push(d.name + " / " + (c ? L.joined + " / " + c.name : L.unit));
  return true;
}
