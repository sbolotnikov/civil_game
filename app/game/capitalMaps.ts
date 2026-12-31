import type { Game } from "./engine";
import type { World } from "../engine/model";
import { getTilesInRadius } from "../engine/hex";
import { eligible, relation, attitude, agreements } from "./diplomacy";

type Offer = Game["diplomacy"]["office"]["maps"][string];
export type Direction = Offer["mode"];
const pair = (i: number, j: number) =>
  [Math.min(i, j), Math.max(i, j)].join("/");
function allowed(g: Game, i: number, j: number) {
  const a = g.nations[i],
    b = g.nations[j];
  return (
    !g.winner &&
    a &&
    b &&
    i !== j &&
    !a.minor &&
    !b.minor &&
    !!a.cities.length &&
    !!b.cities.length &&
    !a.war.includes(j) &&
    !b.war.includes(i) &&
    eligible(g, a.factionId, b.factionId) &&
    relation(g, a.factionId, b.factionId)?.state === "peace"
  );
}
export function mapOffer(g: Game, i: number, j: number) {
  const x = g.diplomacy.office.maps[pair(i, j)];
  if (
    !x ||
    !allowed(g, i, j) ||
    pair(x.from, x.to) !== pair(i, j) ||
    x.from === x.to
  )
    return;
  if (x.mode !== "request" && g.nations[x.from]?.cities[0]?.at !== x.home)
    return;
  if (x.mode !== "share" && g.nations[x.to]?.cities[0]?.at !== x.away) return;
  return x;
}
function willing(g: Game, i: number, j: number, mode: Direction) {
  const n = g.nations[i],
    a = n.factionId,
    b = g.nations[j].factionId;
  const r = relation(g, a, b)!,
    v = r.views[a],
    p = n.profile.behavior;
  if (["hostile", "extreme"].includes(attitude(r, a))) return false;
  const friendly = agreements(g, a, b).some((t) =>
    ["embassy", "alliance", "friendship"].includes(t.kind),
  );
  return (
    v.trust +
      v.opinion -
      v.grievances +
      (p.trust - p.caution) * 0.32 +
      (friendly ? 30 : 0) +
      (n.profile.style === "Cooperative"
        ? 12
        : n.profile.style === "Cautious"
          ? -12
          : 0) >=
    (mode === "share" ? 10 : mode === "mutual" ? 38 : 58)
  );
}
function log(g: Game, x: Offer) {
  if (!x.from || !x.to)
    g.log.push(
      g.turn + " / " + g.nations[x.from || x.to].name + " / " + x.message,
    );
}
export function answerMap(
  w: World,
  g: Game,
  i: number,
  j: number,
  yes: boolean,
) {
  const x = mapOffer(g, i, j);
  if (
    !x ||
    x.status !== "pending" ||
    x.to !== i ||
    x.from !== j ||
    g.turn >= x.turn + 6
  )
    return false;
  const ai = g.diplomacy.factions[g.nations[i].factionId].controller === "ai";
  if (ai) yes = willing(g, i, j, x.mode);
  x.status = yes ? "accepted" : "declined";
  x.message = yes
    ? "Capital information shared."
    : ai
      ? "Declined. Trust is too low for this exchange."
      : "Capital exchange declined.";
  if (yes) {
    const reveal = (viewer: number, source: number) => {
      const n = g.nations[viewer],
        c = g.nations[source].cities[0];
      n.seen = [
        ...new Set([...n.seen, ...getTilesInRadius(w, w.tiles[c.at], 1)]),
      ];
      if (!viewer) x.message += " " + c.name + " #" + c.at + " charted.";
    };
    if (x.mode !== "request") reveal(i, j);
    if (x.mode !== "share") reveal(j, i);
  }
  log(g, x);
  return true;
}
export function proposeMap(
  w: World,
  g: Game,
  i: number,
  j: number,
  mode: Direction,
) {
  if (!allowed(g, i, j) || !["mutual", "share", "request"].includes(mode))
    return false;
  const old = mapOffer(g, i, j);
  if (
    old &&
    ((old.status === "pending" && g.turn < old.turn + 6) ||
      (old.status !== "pending" && old.turn === g.turn))
  )
    return false;
  const maps = g.diplomacy.office.maps;
  const x: Offer = {
    from: i,
    to: j,
    mode,
    home: g.nations[i].cities[0].at,
    away: g.nations[j].cities[0].at,
    turn: g.turn,
    status: "pending",
    message: "Capital proposal pending.",
  };
  maps[pair(i, j)] = x;
  if (g.diplomacy.factions[g.nations[j].factionId].controller === "ai")
    return answerMap(w, g, j, i, true);
  x.message =
    g.nations[i].name + " proposes a capital exchange. Respond in Diplomacy.";
  log(g, x);
  return true;
}
export function mapTurn(w: World, g: Game) {
  const maps = g.diplomacy.office.maps;
  for (const [k, x] of Object.entries(g.diplomacy.office.art))
    if (!allowed(g, x.from, x.to) || g.turn >= x.turn + 6)
      delete g.diplomacy.office.art[k];
  for (const [k, x] of Object.entries(maps))
    if (
      !mapOffer(g, x.from, x.to) ||
      (x.status === "pending" && g.turn >= x.turn + 6)
    )
      delete maps[k];
  for (const [i, n] of g.nations.entries()) {
    if (n.minor || g.diplomacy.factions[n.factionId]?.controller !== "ai")
      continue;
    for (const [j, o] of g.nations.entries()) {
      if (!allowed(g, i, j) || maps[pair(i, j)]) continue;
      const r = relation(g, n.factionId, o.factionId)!;
      if (g.turn - r.first > 1 || !willing(g, i, j, "mutual")) continue;
      proposeMap(w, g, i, j, "mutual");
    }
  }
}
