import abilities from "../../public/rules/wonderAbilities.json";
import exploration from "../../public/rules/exploration.json";
import { terms as agreementTerms } from "../engine/politics";
import type { Game, Nation } from "./engine";
import { standard } from "./rules";
const advanceEras = new Map(standard.items.map((x) => [x.id, x.era]));
import { colors } from "./Colors";
import {
  faction,
  methods,
  type FactionInput,
  stages,
  emptyDiplomacy,
  dimensions,
  event,
  intention,
  treaty,
  type Capability,
  type Faction,
  type Scores,
  type Kind,
  type Relationship,
  type DiplomaticEvent,
  type Treaty,
  type Intention,
} from "./factions";
import cfg from "../../public/rules/diplomacy.json";
import text from "../../public/locales/en/diplomacy.json";
import { change } from "./ledger";
import { commodity } from "../engine/commodities";
export const key = (a: string, b: string) =>
  a < b ? a + ":" + b : b + ":" + a;
export const relation = (
  g: Game,
  a: string,
  b: string,
): Relationship | undefined => g.diplomacy.pairs[key(a, b)];
export const known = (g: Game, a: string, b: string) =>
  a === b || !!relation(g, a, b);
export function contacts(g: Game, a: string) {
  return Object.values(g.diplomacy.pairs)
    .filter((r) => r.a === a || r.b === a)
    .map((r) => g.diplomacy.factions[r.a === a ? r.b : r.a]);
}
export function active(f?: Faction) {
  return !!f && ["active", "developing", "subjugated"].includes(f.status);
}
export function holdings(g: Game, f: Faction) {
  return f.slot === undefined ? f : g.nations[f.slot];
}
export function register(g: Game, input: FactionInput) {
  const f = faction.parse(input),
    db = g.diplomacy;
  if (
    Object.hasOwn(db.factions, f.id) ||
    [f.parent, f.origin].some((k) => k && !db.factions[k]) ||
    f.created > g.turn
  )
    throw Error("Duplicate or invalid faction");
  if (
    f.slot !== undefined &&
    (g.nations[f.slot]?.factionId !== f.id ||
      f.stock ||
      f.cities.length ||
      f.units.length ||
      f.territory.length)
  )
    throw Error("Invalid nation binding");
  if (f.slot === undefined && f.kind === "major") throw Error("Missing nation");
  if (f.territory.length || f.cities.length) {
    const claimed = new Set(
      Object.values(db.factions).flatMap((x) => x.territory),
    );
    const centers = new Set(
      [
        ...g.nations.flatMap((n) => n.cities),
        ...Object.values(db.factions).flatMap((x) => x.cities),
      ].map((c) => c.at),
    );
    if (
      f.territory.some((j) => claimed.has(j) || centers.has(j)) ||
      new Set(f.territory).size !== f.territory.length ||
      f.cities.some((c) => centers.has(c.at)) ||
      new Set(f.cities.map((c) => c.at)).size !== f.cities.length
    )
      throw Error("Duplicate ownership");
  }
  f.stage = Math.max(
    0,
    stages.findIndex((x) => x === f.kind),
  );
  f.history.push({ turn: g.turn, kind: f.kind, status: f.status });
  db.factions[f.id] = f;
  return f;
}
export function updateFaction(
  g: Game,
  id: string,
  patch: Partial<
    Pick<
      Faction,
      | "leader"
      | "personality"
      | "specialization"
      | "religion"
      | "culture"
      | "color"
      | "flag"
      | "blocked"
      | "name"
    >
  >,
) {
  const f = g.diplomacy.factions[id];
  if (!active(f)) return false;
  const fields = faction
    .pick({
      leader: true,
      personality: true,
      specialization: true,
      religion: true,
      culture: true,
      color: true,
      flag: true,
      blocked: true,
      name: true,
    })
    .partial()
    .strict()
    .parse(patch);
  Object.assign(f, fields);
  if (f.slot !== undefined) {
    const n = g.nations[f.slot];
    n.name = f.name;
    n.symbol = f.flag;
    if (fields.religion) n.religion = fields.religion;
  }
  return true;
}
export function develop(g: Game, id: string, kind: Kind, flag?: string) {
  const f = g.diplomacy.factions[id];
  if (!active(f) || stages[f.stage] !== f.kind || stages[f.stage + 1] !== kind)
    return false;
  f.kind = kind;
  f.stage++;
  if (kind === "cityState") welcome(g, id);
  if (flag) f.flag = flag;
  f.history.push({ turn: g.turn, kind, status: f.status });
  return true;
}
export function capabilities(g: Game, id: string) {
  const f = g.diplomacy.factions[id],
    result = new Set<Capability>();
  if (!active(f)) return result;
  const list: string[] = [...cfg.types[f.kind]];
  if (stages.some((k) => k === f.kind))
    list.push(...cfg.stages.slice(0, f.stage + 1).flat());
  for (const c of list) result.add(c as Capability);
  if (f.slot !== undefined) {
    const n = g.nations[f.slot];
    if (!n.known.includes(cfg.limits.routeTech)) result.delete("trade");
    if (!n.known.includes(cfg.limits.religionTech)) result.delete("religion");
  }
  for (const c of f.blocked) result.delete(c);
  return result;
}
export function eligible(g: Game, a: string, b: string) {
  const r = relation(g, a, b);
  return (
    !!r &&
    r.state !== "closed" &&
    capabilities(g, a).has("contact") &&
    capabilities(g, b).has("contact")
  );
}
export function attitude(r: Relationship | undefined, viewer: string) {
  if (!r?.views[viewer]) return "unknown";
  const v = r.views[viewer];
  const total = Object.entries(cfg.weights).reduce((sum, [k, w]) => {
    const x = k as keyof Scores;
    return sum + w * (v[x] - cfg.initial[x]);
  }, 0);
  return (
    (Object.keys(cfg.thresholds) as (keyof typeof cfg.thresholds)[]).find(
      (k) => total < cfg.thresholds[k],
    ) ?? "veryFriendly"
  );
}
function evaluate(g: Game, r: Relationship) {
  for (const a of [r.a, r.b]) {
    const v = { ...cfg.initial };
    for (const e of r.history) {
      const effect = e.effects[a];
      if (!effect || g.turn >= e.expires) continue;
      const left = (e.expires - g.turn) / (e.expires - e.turn);
      for (const k of dimensions)
        v[k] +=
          (effect[k] ?? 0) * Math.pow(left, k === "trust" ? cfg.trustDecay : 1);
    }
    for (const k of dimensions)
      v[k] = Math.round(
        Math.min(
          cfg.maximum,
          Math.max(k === "opinion" ? cfg.minimum : 0, v[k]),
        ),
      );
    r.views[a] = v;
  }
}
type Details = {
  source?: string;
  location?: number;
  context?: DiplomaticEvent["context"];
  severity?: number;
  delta?: Partial<Scores>;
};
function emit(
  g: Game,
  r: Relationship,
  actor: string,
  target: string,
  type: DiplomaticEvent["type"],
  d: Details = {},
) {
  const db = g.diplomacy,
    rule = cfg.events[type],
    serial = db.serial + 1;
  const source = d.source ?? "action-" + serial;
  if (
    Object.hasOwn(r.processed, source) ||
    Object.hasOwn(Object.prototype, source)
  )
    return false;
  // Repeated trades or reopening a route still leave a record but cannot farm trust.
  const repeated =
    cfg.oncePerTurn.includes(type) &&
    r.history.some((x) => x.turn === g.turn && x.type === type);
  const memory = rule.memory as DiplomaticEvent["memory"],
    severity = repeated ? 0 : (d.severity ?? rule.severity);
  const effects: Record<string, Partial<Scores>> = {};
  for (const id of rule.both ? [actor, target] : [target]) {
    const personality = db.factions[id].personality;
    const affinity =
      type === "trade" || type === "route"
        ? "commerce"
        : type === "war" || type === "attack"
          ? "military"
          : type === "crossing" || type === "settlement"
            ? "expansion"
            : type === "debate"
              ? "religion"
              : "diplomacy";
    const delta = d.delta ?? (rule.delta as Partial<Scores>);
    effects[id] = Object.fromEntries(
      Object.entries(delta).map(([k, value]) => [
        k,
        value *
          severity *
          cfg.difficulty *
          (d.delta ? 1 : 1 + (personality?.[affinity] ?? 0) * 0.5),
      ]),
    );
  }
  const e = event.parse({
    id: "event-" + serial,
    source,
    type,
    actor,
    target,
    turn: g.turn,
    era:
      db.factions[actor].slot === undefined
        ? 0
        : g.nations[db.factions[actor].slot!].known.reduce(
            (m, id) => Math.max(m, advanceEras.get(id) ?? 0),
            0,
          ),
    location: d.location,
    severity,
    effects,
    context: d.context ?? {},
    visibility: "participants",
    memory,
    expires: g.turn + Math.max(1, Math.round(cfg.memory[memory] * db.scale)),
  });
  db.serial = serial;
  r.last = g.turn;
  r.processed[source] = g.turn;
  r.history.push(e);
  const player = g.nations[0].factionId,
    old = attitude(r, target),
    trust = r.views[target].trust;
  evaluate(g, r);
  if ((actor === player || target === player) && d.context?.silent !== true) {
    const other = db.factions[actor === player ? target : actor];
    let message = "";
    if (
      [
        "contact",
        "war",
        "peace",
        "ceasefire",
        "capture",
        "integration",
        "elimination",
        "settlement",
        "crossing",
      ].includes(type)
    )
      message = text.events[type];
    else if (target !== player && old !== attitude(r, target))
      message = text.change + " / " + text[attitude(r, target)];
    else if (
      target !== player &&
      r.views[target].trust - trust >= cfg.notifyTrust
    )
      message = text.trustNotice;
    if (message) g.log.push(text.notice + " / " + other.name + " / " + message);
  }
  return true;
}
function welcome(g: Game, id: string) {
  const state = g.diplomacy.factions[id],
    key = "state:" + id;
  if (state?.kind !== "cityState" || g.heritage.discoveries[key] || g.winner)
    return;
  const r = Object.values(g.diplomacy.pairs)
    .filter(
      (r) =>
        (r.a === id || r.b === id) &&
        g.diplomacy.factions[r.a === id ? r.b : r.a]?.kind === "major",
    )
    .sort((a, b) => a.first - b.first)[0];
  if (!r) return;
  const by = r.a === id ? r.b : r.a;
  if (r.method === "legacy") {
    g.heritage.discoveries[key] = { by: "", turn: 0, reward: "" };
    return;
  }
  const reward = "+" + exploration.cityState + " influence in " + state.name;
  if (
    record(g, by, id, "adjustment", {
      source: "welcome-" + id,
      context: { action: "First contact envoy" },
      delta: { influence: exploration.cityState },
    })
  ) {
    g.heritage.discoveries[key] = { by, turn: g.turn, reward };
    if (by === g.nations[0].factionId)
      g.log.push(g.turn + " / First envoy / " + reward);
  }
}
export function firstContact(
  g: Game,
  a: string,
  b: string,
  method: Relationship["method"],
  silent = false,
) {
  if (
    !methods.safeParse(method).success ||
    a === b ||
    known(g, a, b) ||
    !capabilities(g, a).has("contact") ||
    !capabilities(g, b).has("contact")
  )
    return false;
  const r: Relationship = {
    a,
    b,
    state: "peace",
    route: false,
    first: g.turn,
    last: g.turn,
    method,
    views: { [a]: { ...cfg.initial }, [b]: { ...cfg.initial } },
    history: [],
    processed: {},
  };
  g.diplomacy.pairs[key(a, b)] = r;
  const result = emit(g, r, a, b, "contact", {
    source: "first",
    context: { method, silent },
  });
  if (result && !silent) {
    welcome(g, a);
    welcome(g, b);
  }
  return result;
}
export function record(
  g: Game,
  a: string,
  b: string,
  type: Exclude<
    DiplomaticEvent["type"],
    | "contact"
    | "war"
    | "peace"
    | "ceasefire"
    | "route"
    | "close"
    | "elimination"
    | "integration"
  >,
  details: Details,
) {
  const r = relation(g, a, b);
  if (
    ![
      "attack",
      "civilian",
      "capture",
      "crossing",
      "settlement",
      "expansion",
      "trade",
      "mission",
      "debate",
      "adjustment",
    ].includes(type) ||
    (type === "trade" && !r?.route) ||
    (type === "crossing" && r?.state !== "peace") ||
    (type === "adjustment" &&
      (!details.delta ||
        Object.keys(details.delta).some(
          (k) => !Object.hasOwn(cfg.initial, k),
        ))) ||
    details.source?.startsWith("action-") ||
    (details.severity !== undefined &&
      (!Number.isFinite(details.severity) ||
        details.severity < 0 ||
        details.severity > 5)) ||
    !r ||
    !eligible(g, a, b) ||
    !details.source ||
    (details.delta && type !== "adjustment") ||
    (["attack", "civilian", "capture"].includes(type) && r.state !== "war")
  )
    return false;
  return emit(g, r, a, b, type, details);
}
function link(a: number[], i: number, on: boolean) {
  return on ? [...new Set([...a, i])] : a.filter((k) => k !== i);
}
function sync(g: Game, r: Relationship) {
  const a = g.diplomacy.factions[r.a].slot,
    b = g.diplomacy.factions[r.b].slot;
  if (a === undefined || b === undefined) return;
  for (const [i, j] of [
    [a, b],
    [b, a],
  ]) {
    const n = g.nations[i];
    n.war = link(n.war, j, r.state === "war");
    n.routes = link(n.routes, j, r.route);
  }
}
export function formal(
  g: Game,
  a: string,
  b: string,
  state: "war" | "peace" | "ceasefire",
  objective = "Secure borders",
  response = false,
) {
  const r = relation(g, a, b);
  if (
    !["peace", "war", "ceasefire"].includes(state) ||
    g.winner ||
    !r ||
    !eligible(g, a, b) ||
    r.state === state ||
    !capabilities(g, a).has(state === "war" ? "war" : "peace") ||
    (state === "ceasefire" && r.state !== "war")
  )
    return false;
  const db = g.diplomacy,
    office = db.office;
  if (state === "war") {
    const surprise =
      r.views[a].grievances < 12 && !response && objective !== "Retaliation";
    if (
      !response &&
      ((!office.settings.surprise && surprise) || r.state === "ceasefire")
    )
      return false;
    const broken = agreements(g, a, b);
    for (const t of broken) {
      t.status = "violated";
      t.violations.push(a);
      t.history.push(g.turn + " / Breach by " + a);
    }
    if (broken.length || surprise) {
      office.reputation[a] = Math.max(
        -100,
        (office.reputation[a] ?? 0) - (broken.length ? 25 : 10),
      );
      if (broken.length)
        record(g, a, b, "adjustment", {
          source: "war-cost-" + g.turn + "-" + a,
          context: {
            action: broken.length ? "Treaty breach" : "Surprise attack",
          },
          delta: { trust: -24, grievances: 20 },
        });
    }
    delete office.cooldown[key(a, b)];
    for (const p of db.intentions)
      if (p.status === "pending" && key(p.actor, p.target) === key(a, b))
        p.status = "cancelled";
    r.objective = objective;
    r.aggressor = a;
    r.since = g.turn;
    r.fatigue = { [a]: 0, [b]: 0 };
    r.route = false;
    for (const [x, y] of [
      [a, b],
      [b, a],
    ]) {
      const slot = g.diplomacy.factions[x].slot,
        m = slot === undefined ? undefined : g.nations[slot].minor;
      if (!m) continue;
      if ((m.tribute[y] ?? 0) > g.turn || (m.protection[y] ?? 0) > g.turn) {
        m.history.push(
          g.turn + " / Pact broken by " + g.diplomacy.factions[a].name,
        );
        delete m.tribute[y];
        delete m.protection[y];
        record(g, a, b, "adjustment", {
          source: "breach-" + g.turn + "-" + a,
          context: { action: "Broke pact" },
          delta: { trust: -20, grievances: 14 },
        });
      }
    }
  }
  if (state === "peace")
    for (const t of agreements(g, a, b))
      if (t.kind === "ceasefire") t.status = "fulfilled";
  r.state = state;
  if (state === "war") {
    const between = (x: { from: number; to: number }) => {
      const ids = [g.nations[x.from]?.factionId, g.nations[x.to]?.factionId];
      return ids.includes(a) && ids.includes(b);
    };
    for (const table of [db.office.maps, db.office.art])
      for (const [k, x] of Object.entries(table))
        if (between(x)) delete table[k];
  }
  sync(g, r);
  const done = emit(g, r, a, b, state);
  if (done && state === "war" && !response)
    for (const t of db.treaties) {
      if (
        t.status !== "active" ||
        !["defense", "alliance", "protectorate"].includes(t.kind) ||
        !t.members.includes(b) ||
        (t.expires ?? Infinity) <= g.turn ||
        (t.kind === "protectorate" && t.actor === b)
      )
        continue;
      const ally = t.members.find((x) => x !== b)!;
      if (
        ally === a ||
        !active(db.factions[ally]) ||
        agreements(g, a, ally).some((p) =>
          [
            "peace",
            "defense",
            "alliance",
            "nonaggression",
            "ceasefire",
          ].includes(p.kind),
        )
      )
        continue;
      if (!known(g, ally, a)) firstContact(g, ally, a, "intro");
      if (formal(g, ally, a, "war", "Defend " + db.factions[b].name, true))
        t.history.push(g.turn + " / Defense activated");
    }
  return done;
}
export function canRoute(g: Game, a: string, b: string) {
  const f = g.diplomacy.factions[a],
    r = relation(g, a, b);
  if (
    !r ||
    !eligible(g, a, b) ||
    agreements(g, a, b).some((t) => t.kind === "embargo") ||
    r.state !== "peace" ||
    g.winner ||
    f.slot === undefined ||
    g.diplomacy.factions[b].slot === undefined
  )
    return false;
  const n = g.nations[f.slot],
    other = g.diplomacy.factions[b];
  if (!r.route && other.kind !== "major" && !capabilities(g, b).has("trade"))
    return false;
  return (
    r.route ||
    (g.commerce.rules.international &&
      capabilities(g, a).has("trade") &&
      n.routes.length <
        1 +
          2 * Number(n.gov === "G8") +
          abilities.internationalRoutes *
            Number(
              n.cities.some(
                (c) => c.built.includes("W6") || c.built.includes("B86"),
              ),
            ) +
          n.cities.filter(
            (c) =>
              c.built.includes("B43") ||
              c.built.includes("D3") ||
              c.built.includes("D8"),
          ).length)
  );
}
export function setRoute(g: Game, a: string, b: string, on: boolean) {
  const r = relation(g, a, b);
  if (!r || !canRoute(g, a, b) || on === r.route) return false;
  r.route = on;
  sync(g, r);
  return emit(g, r, a, b, on ? "route" : "close");
}

export function tickDiplomacy(g: Game) {
  const db = g.diplomacy;
  if (db.updated >= g.turn) return;
  db.updated = g.turn;
  for (const r of Object.values(db.pairs)) {
    if (r.state === "closed") continue;
    const viewer =
      r.a === g.nations[0].factionId
        ? r.b
        : r.b === g.nations[0].factionId
          ? r.a
          : undefined;
    const before = viewer && attitude(r, viewer);
    r.history = r.history.filter(
      (e) =>
        e.memory !== "short" || e.expires + cfg.retention * db.scale > g.turn,
    );
    evaluate(g, r);
    if (viewer && before !== attitude(r, viewer))
      g.log.push(
        text.change +
          " / " +
          db.factions[viewer].name +
          " / " +
          text[attitude(r, viewer)],
      );
  }
  for (const p of db.intentions)
    if (
      p.expires <= g.turn &&
      ["created", "pending", "presented"].includes(p.status)
    )
      p.status = "expired";
  for (const t of db.treaties)
    if (
      t.expires !== undefined &&
      t.expires <= g.turn &&
      ["proposed", "active", "suspended"].includes(t.status)
    )
      t.status = "expired";
}
export function allowedIntent(g: Game, p: Intention) {
  const cap: Partial<Record<Intention["kind"], Capability>> = {
    peace: "peace",
    gift: "gifts",
    offerResources: "trade",
    requestResources: "trade",
    demandTribute: "tribute",
    religion: "religion",
    culture: "culture",
    research: "research",
  };
  const required = cap[p.kind] ?? "treaties";
  return (
    p.created === g.turn &&
    p.expires > g.turn &&
    eligible(g, p.actor, p.target) &&
    [required, ...p.requires].every((c) => capabilities(g, p.actor).has(c)) &&
    (p.kind === "peace"
      ? relation(g, p.actor, p.target)?.state === "war"
      : relation(g, p.actor, p.target)?.state === "peace")
  );
}
export function propose(g: Game, input: unknown) {
  const result = intention.safeParse(input);
  if (!result.success) return false;
  const p = result.data;
  if (
    g.winner ||
    !["created", "pending"].includes(p.status) ||
    g.diplomacy.intentions.some((x) => x.id === p.id) ||
    !allowedIntent(g, p)
  )
    return false;
  g.diplomacy.intentions.push(p);
  return true;
}
export function validTreaty(g: Game, t: Treaty) {
  if (!treaty.safeParse(t).success) return false;
  return t.members.every(
    (a) =>
      active(g.diplomacy.factions[a]) &&
      ["treaties" as const, ...t.requires].every((c) =>
        capabilities(g, a).has(c),
      ) &&
      t.members.every((b) => a === b || eligible(g, a, b)),
  );
}
export function agreements(g: Game, a: string, b: string) {
  return eligible(g, a, b)
    ? g.diplomacy.treaties.filter(
        (t) =>
          t.status === "active" &&
          t.start <= g.turn &&
          (t.expires === undefined || t.expires > g.turn) &&
          t.members.includes(a) &&
          t.members.includes(b),
      )
    : [];
}
export function deactivate(
  g: Game,
  id: string,
  status: "inactive" | "eliminated" | "integrated",
  successor?: string,
) {
  const db = g.diplomacy,
    f = db.factions[id],
    to = successor ? db.factions[successor] : undefined;
  if (
    !active(f) ||
    successor === id ||
    (successor && !active(to)) ||
    (status === "integrated" && !to)
  )
    return false;
  const src = holdings(g, f);
  if (status === "integrated" && to) {
    const dst = holdings(g, to);
    if (
      !eligible(g, id, to.id) ||
      (f.slot !== undefined && to.slot === undefined) ||
      (src.cities.length && !capabilities(g, to.id).has("cities")) ||
      ("territory" in src && src.territory.length && !("territory" in dst))
    )
      return false;
    const goods = Object.entries(src.stock ?? {});
    if (goods.some(([key]) => !commodity(key))) return false;
    dst.cities.push(...src.cities);
    if (to.slot !== undefined)
      for (const u of src.units)
        if (u.person && g.heritage.hall[u.person])
          g.heritage.hall[u.person].owner = to.slot;
    dst.units.push(...src.units);
    if ("territory" in dst && "territory" in src)
      dst.territory.push(...src.territory);
    for (const [k, v] of goods) {
      if ("ledger" in dst) change(dst, k, "imports", v);
      else {
        dst.stock ??= {};
        dst.stock[k] = (dst.stock[k] || 0) + v;
      }
      if ("ledger" in src) change(src, k, "exports", v);
      else if (src.stock) src.stock[k] = 0;
    }
    src.cities.length = 0;
    src.units.length = 0;
    f.territory = [];
    f.parent = to.id;
  } else if (src.cities.length || src.units.length || f.territory.length)
    return false;
  for (const r of Object.values(db.pairs)) {
    if ((r.a !== id && r.b !== id) || r.state === "closed") continue;
    const other = r.a === id ? r.b : r.a;
    if (status !== "inactive")
      emit(
        g,
        r,
        id,
        other,
        status === "integrated" ? "integration" : "elimination",
        { context: { status } },
      );
    r.route = false;
    r.state = "closed";
    sync(g, r);
  }
  for (const p of db.intentions)
    if (
      (p.actor === id || p.target === id) &&
      ["created", "pending", "presented"].includes(p.status)
    )
      p.status = "cancelled";
  for (const t of db.treaties)
    if (
      t.members.includes(id) &&
      ["active", "suspended", "proposed"].includes(t.status)
    ) {
      t.status = "cancelled";
      t.history.push(g.turn + " / " + id + " / " + status);
    }
  f.status = status;
  f.history.push({ turn: g.turn, kind: f.kind, status });
  return true;
}
export function diagnostics(g: Game) {
  const db = g.diplomacy,
    errors: string[] = [],
    seen = new Set<string>();
  function unique(id: string) {
    if (seen.has(id)) errors.push("Duplicate ID " + id);
    seen.add(id);
  }
  for (const [k, f] of Object.entries(db.factions)) {
    unique(f.id);
    if (
      f.stage !==
        Math.max(
          0,
          stages.findIndex((s) => s === f.kind),
        ) ||
      k !== f.id ||
      (f.slot !== undefined && g.nations[f.slot]?.factionId !== k) ||
      (f.parent && !db.factions[f.parent]) ||
      (f.origin && !db.factions[f.origin]) ||
      f.parent === k
    )
      errors.push("Invalid faction " + k);
    if (
      f.slot !== undefined &&
      (f.units.length || f.cities.length || f.stock || f.territory.length)
    )
      errors.push("Duplicate holdings " + k);
  }
  const cityTiles = new Set<number>(),
    land = new Set<number>();
  for (const f of Object.values(db.factions)) {
    for (const at of f.territory) {
      if (land.has(at)) errors.push("Duplicate territory " + at);
      land.add(at);
    }
    const assets = holdings(g, f);
    if (!assets) continue;
    for (const c of assets.cities) {
      if (cityTiles.has(c.at)) errors.push("Duplicate city " + c.at);
      cityTiles.add(c.at);
    }
    if (
      !active(f) &&
      (assets.cities.length || assets.units.length || f.territory.length)
    )
      errors.push("Inactive owner " + f.id);
  }
  for (const [k, r] of Object.entries(db.pairs)) {
    const a = db.factions[r.a],
      b = db.factions[r.b];
    if (
      k !== key(r.a, r.b) ||
      !a ||
      !b ||
      r.a === r.b ||
      !r.views[r.a] ||
      !r.views[r.b] ||
      (r.state !== "closed" && (!active(a) || !active(b))) ||
      (r.route && r.state !== "peace") ||
      r.first > r.last ||
      r.last > g.turn
    )
      errors.push("Invalid relationship " + k);
    if (a?.slot !== undefined && b?.slot !== undefined)
      for (const [i, j] of [
        [a.slot, b.slot],
        [b.slot, a.slot],
      ])
        if (
          g.nations[i]?.war.includes(j) !== (r.state === "war") ||
          g.nations[i]?.routes.includes(j) !== r.route
        )
          errors.push("Conflicting status " + k);
    if (
      r.history.filter((e) => e.type === "contact").length !== 1 ||
      r.history[0]?.turn !== r.first
    )
      errors.push("Invalid contact " + k);
    const ids = new Set<string>();
    for (const e of r.history) {
      unique(e.id);
      if (
        !/^event-\d+$/.test(e.id) ||
        Number(e.id.slice(6)) > db.serial ||
        r.processed[e.source] !== e.turn
      )
        errors.push("Invalid event index " + e.id);
      if (
        key(e.actor, e.target) !== k ||
        !Object.hasOwn(r.processed, e.source) ||
        ids.has(e.source) ||
        e.turn > g.turn ||
        e.expires <= e.turn ||
        Object.keys(e.effects).some((x) => x !== r.a && x !== r.b)
      )
        errors.push("Invalid event " + e.id);
      ids.add(e.source);
    }
  }
  for (const x of db.intentions) {
    unique(x.id);
    if (x.terms?.pact && !agreementTerms.safeParse(x.terms).success)
      errors.push("Invalid negotiation " + x.id);
    if (!db.factions[x.actor] || !db.factions[x.target])
      errors.push("Invalid intention " + x.id);
  }
  for (const t of db.treaties) {
    unique(t.id);
    if (
      t.clauses[0]?.pact &&
      (!agreementTerms.safeParse(t.clauses[0]).success ||
        t.clauses[0].pact !== t.kind ||
        t.members.length !== 2 ||
        !relation(g, t.members[0], t.members[1]) ||
        t.expires !== t.start + Number(t.clauses[0].duration))
    )
      errors.push("Invalid agreement " + t.id);
    if (t.members.some((id) => !db.factions[id]))
      errors.push("Invalid treaty " + t.id);
  }
  const office = db.office;
  if (
    office.processed > g.turn ||
    [
      ...office.members,
      ...Object.keys(office.ballots),
      ...Object.keys(office.votes),
      ...Object.values(office.votes),
      ...Object.keys(office.wins),
      ...Object.keys(office.reputation),
      ...(office.chair ? [office.chair] : []),
    ].some((id) => !Object.hasOwn(db.factions, id))
  )
    errors.push("Invalid assembly");
  return errors;
}
export function initialize(g: Game, b?: typeof standard) {
  const db = (g.diplomacy ??= emptyDiplomacy());
  if (b) db.scale = cfg.scaleSpeed ? (b.balance.speeds[g.speed]?.[0] ?? 1) : 1;
  const ids = new Set<string>();
  for (const [i, n] of g.nations.entries()) {
    const id = n.factionId || "nation-" + i;
    if (ids.has(id)) throw Error("Duplicate faction " + id);
    ids.add(id);
    n.factionId = id;
    if (!db.factions[id])
      register(g, {
        id,
        kind: "major",
        controller: i ? "ai" : "human",
        name: n.name,
        color: colors[i],
        flag: n.symbol,
        created: 1,
        slot: i,
        religion: n.religion || undefined,
        status: n.cities.length ? "active" : "eliminated",
      });
    const f = db.factions[id];
    if (f.slot !== i) throw Error("Invalid ownership " + id);
    f.name = n.name;
    f.flag = n.symbol;
    f.religion = n.religion || undefined;
  }
  for (const [i, n] of g.nations.entries()) {
    for (const j of new Set([...n.war, ...n.routes])) {
      const o = g.nations[j];
      if (!o || i === j || !o.cities.length || !n.cities.length) {
        db.warnings.push("Legacy link " + i + " / " + j + " inactive");
        continue;
      }
      const a = n.factionId,
        c = o.factionId;
      if (!known(g, a, c)) {
        firstContact(g, a, c, "legacy", true);
        const r = relation(g, a, c)!;
        if (n.war.includes(j) || o.war.includes(i)) r.state = "war";
        else r.route = true;
        if (
          n.war.includes(j) !== o.war.includes(i) ||
          n.routes.includes(j) !== o.routes.includes(i) ||
          (r.state === "war" && (n.routes.includes(j) || o.routes.includes(i)))
        )
          db.warnings.push("Reconciled legacy link " + key(a, c));
      }
    }
  }
  for (const n of g.nations) {
    n.war = [];
    n.routes = [];
  }
  for (const r of Object.values(db.pairs)) {
    if (!db.factions[r.a] || !db.factions[r.b]) throw Error("Missing faction");
    sync(g, r);
  }
  const errors = diagnostics(g);
  if (errors.length) throw Error(errors.join(", "));
  return g;
}
export function interaction(
  g: Game,
  a: Nation,
  b: Nation,
  type: "attack" | "civilian" | "capture" | "mission" | "debate" | "trade",
  location?: number,
  context: Details["context"] = {},
) {
  const x = a.factionId,
    y = b.factionId;
  if (a === b) return;
  if (!known(g, x, y)) {
    firstContact(g, x, y, type === "trade" ? "legacy" : "combat", true);
    const r = relation(g, x, y);
    if (!r) return;
    if (a.war.includes(g.nations.indexOf(b))) r.state = "war";
    else if (a.routes.includes(g.nations.indexOf(b))) r.route = true;
    sync(g, r);
  }
  record(g, x, y, type, {
    source: "operation-" + (g.diplomacy.serial + 1),
    location,
    context,
  });
}

export function actionable(g: Game, target: string) {
  return g.diplomacy.intentions.filter(
    (x) =>
      !g.winner &&
      !x.terms?.pact &&
      x.target === target &&
      x.status === "pending" &&
      x.expires > g.turn &&
      eligible(g, x.actor, target) &&
      (x.kind === "peace"
        ? relation(g, x.actor, target)?.state === "war"
        : x.kind === "cooperation" &&
          x.terms?.route === true &&
          !relation(g, x.actor, target)?.route &&
          canRoute(g, target, x.actor) &&
          canRoute(g, x.actor, target)),
  );
}
export function respond(g: Game, target: string, id: string, accept: boolean) {
  const x = actionable(g, target).find((x) => x.id === id);
  if (!x) return false;
  if (
    accept &&
    !(x.kind === "peace"
      ? formal(g, target, x.actor, "peace")
      : setRoute(g, target, x.actor, true))
  )
    return false;
  x.status = accept ? "fulfilled" : "rejected";
  return true;
}
