import { explore } from "./exploration";
import { observe } from "./architecture";
import { getHexDistance } from "../engine/hex";
import type { World } from "../engine/model";
import {
  territory,
  type Game,
  type Nation,
  type City,
  type Unit,
} from "./engine";
import {
  canRoute,
  firstContact,
  record,
  active,
  known,
  relation,
  holdings,
  agreements,
  eligible,
  attitude,
  capabilities,
  contacts,
} from "./diplomacy";
import { resourceReport } from "./economy";
import type { Book } from "./rules";
import cfg from "../../public/rules/diplomacy.json";
import { discovered } from "./progression";
import { commodity } from "../engine/commodities";
import type { Delivery } from "./economy";
export type DiplomaticOffer = Pick<
  Delivery,
  "id" | "goods" | "payment" | "gold" | "interval" | "remaining"
> & {
  from: string;
  to: string;
  kind: Delivery["kind"] | "reparations" | "sanction" | "embargo";
};
// Index positions once per discovery pass. Minor factions need no full Nation.
export function discover(
  w: World,
  g: Game,
  b: Book,
  observer?: Nation,
  legacy = false,
) {
  for (const n of observer ? [observer] : g.nations)
    explore(w, g, b, n, legacy);
  if (!observer || observer === g.nations[0]) observe(w, g, b);
  const positions = new Map<
    number,
    { id: string; method: "citySight" | "unit" | "naval" | "border" }[]
  >();
  function index(
    at: number,
    id: string,
    method: "citySight" | "unit" | "naval" | "border",
  ) {
    if (!positions.has(at)) positions.set(at, []);
    positions.get(at)!.push({ id, method });
  }
  for (const f of Object.values(g.diplomacy.factions)) {
    if (!active(f) || (observer && known(g, observer.factionId, f.id)))
      continue;
    const h = holdings(g, f);
    if (!h) continue;
    for (const c of h.cities) index(c.at, f.id, "citySight");
    for (const u of h.units)
      index(u.at, f.id, b.by[u.id]?.domain === "Sea" ? "naval" : "unit");
    for (const j of f.territory) index(j, f.id, "border");
    if (f.slot !== undefined)
      for (const c of h.cities)
        for (const j of territory(w, g, c)) index(j, f.id, "border");
  }
  if (!positions.size) return;
  for (const n of observer ? [observer] : g.nations) {
    if (!n.cities.length) continue;
    const seen = new Set(n.seen);
    for (const [at, targets] of positions)
      if (seen.has(at))
        for (const x of targets) {
          if (!known(g, n.factionId, x.id))
            firstContact(g, n.factionId, x.id, x.method, legacy);
        }
  }
}
export function crossing(w: World, g: Game, n: Nation, u: Unit, from: number) {
  for (const o of contacts(g, n.factionId)) {
    const r = relation(g, n.factionId, o.id);
    if (
      r?.state !== "peace" ||
      agreements(g, r.a, r.b).some((t) =>
        ["openBorders", "access", "alliance", "tolerance"].includes(t.kind),
      )
    )
      continue;
    const land =
      o.slot === undefined
        ? o.territory
        : holdings(g, o).cities.flatMap((c) => territory(w, g, c));
    if (land.includes(u.at) && !land.includes(from))
      record(g, n.factionId, o.id, "crossing", {
        source: "cross-" + n.factionId + "-" + g.turn,
        location: u.at,
      });
  }
}
export function borderEvent(
  w: World,
  g: Game,
  n: Nation,
  c: City,
  type: "settlement" | "expansion",
) {
  for (const o of g.nations) {
    if (
      n === o ||
      !eligible(g, n.factionId, o.factionId) ||
      !o.seen.includes(c.at)
    )
      continue;
    if (
      o.cities.some(
        (x) => getHexDistance(w, w.tiles[c.at], w.tiles[x.at]) <= cfg.proximity,
      )
    )
      record(g, n.factionId, o.factionId, type, {
        source: [type, g.turn, c.at].join("-"),
        location: c.at,
      });
  }
}
export function diplomaticView(w: World, g: Game, b: Book, id: string) {
  const viewer = g.diplomacy.factions[id];
  if (!viewer || !active(viewer)) return [];
  const n = viewer.slot === undefined ? undefined : g.nations[viewer.slot],
    seen = new Set(n?.seen ?? viewer.territory);
  return contacts(g, id).map((f) => {
    const pair = relation(g, id, f.id)!,
      view = pair.views[id],
      stance = attitude(pair, id),
      available = eligible(g, id, f.id);
    const h = holdings(g, f),
      land =
        f.slot === undefined
          ? f.territory
          : h.cities.flatMap((c) => territory(w, g, c));
    const resources = n
      ? land
          .filter((j) => seen.has(j))
          .flatMap((j) => {
            const d = commodity(w.tiles[j].resource);
            return d && discovered(b, n, d.name)
              ? [
                  {
                    id: d.id,
                    category: d.category,
                    scarcity: d.scarcity,
                    tradeable: d.tradeable,
                  },
                ]
              : [];
          })
      : [];
    const agreementsHere = agreements(g, id, f.id);
    return {
      id: f.id,
      name: f.name,
      kind: f.kind,
      flag: f.flag,
      color: f.color,
      status: f.status,
      stance,
      formal: pair.state,
      available,
      view: { ...view },
      friendly: ["friendly", "veryFriendly"].includes(stance),
      hostile: ["extreme", "hostile"].includes(stance),
      threat: view.fear,
      reliability: view.trust,
      resources,
      agreements: agreementsHere.map((t) => t.kind),
      religion: f.religion,
      culture: f.culture,
      protection: f.kind !== "major" && available && pair.state === "peace",
      possibleAlly:
        available &&
        pair.state === "peace" &&
        view.trust >= cfg.initial.trust &&
        ["friendly", "veryFriendly", "cordial"].includes(stance),
      actions:
        available && !g.winner
          ? [
              ...(pair.state !== "war" && capabilities(g, id).has("war")
                ? ["war"]
                : []),
              ...(pair.state !== "peace" && capabilities(g, id).has("peace")
                ? ["peace"]
                : []),
              ...(canRoute(g, id, f.id)
                ? [pair.route ? "close" : "route"]
                : []),
            ]
          : [],
      access: sharedAccess(g, id, f.id),
    };
  });
}
export function economicDisclosure(
  w: World,
  g: Game,
  b: Book,
  viewer: string,
  owner: string,
) {
  const f = g.diplomacy.factions[owner];
  if (!f || f.slot === undefined || !active(f)) return [];
  const own = viewer === owner;
  if (!own && !relation(g, viewer, owner)?.route) return [];
  const slot = g.diplomacy.factions[viewer]?.slot;
  if (slot === undefined) return [];
  return resourceReport(w, g, b, g.nations[f.slot])
    .filter((d) => own || discovered(b, g.nations[slot], d.name))
    .map((d) => ({
      id: d.id,
      category: d.category,
      scarcity: d.scarcity,
      tradeable: d.tradeable,
      available: own ? d.available : undefined,
      exportable: own ? d.exportable : Number(d.exportable > 0),
      importDemand: own ? d.importDemand : undefined,
      importance: own ? d.importance : undefined,
    }));
}

// Inputs for future systems. No automatic scoring, conversion or travel rights.
export function sharedAccess(g: Game, viewer: string, target: string) {
  if (!eligible(g, viewer, target)) return;
  const r = relation(g, viewer, target)!,
    terms = agreements(g, viewer, target).map((t) => t.kind),
    peace = r.state === "peace";
  const ours = capabilities(g, viewer),
    theirs = capabilities(g, target);
  return {
    peace,
    openBorders: peace && terms.includes("openBorders"),
    commerce: g.commerce.routes
      .filter((l) => {
        const a = g.nations[l.a].factionId,
          b = g.nations[l.b].factionId;
        return (a === viewer && b === target) || (a === target && b === viewer);
      })
      .map((l) => ({
        id: l.id,
        connected: peace && !l.blocked,
        mode: l.mode,
        capacity: l.capacity,
      })),
    religiousTolerance: peace && terms.includes("tolerance"),
    culturalExchange: peace && terms.includes("culture"),
    tourism: ours.has("tourism") && peace,
    faith: ours.has("religion"),
    international: ours.has("organizations") && theirs.has("organizations"),
    influence: r.views[target].influence,
    trust: r.views[target].trust,
    cooperation: r.views[target].cooperation,
    grievances: r.views[target].grievances,
  };
}
