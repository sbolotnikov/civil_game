import {
  terms,
  labels,
  type Accord,
  type Terms,
  type Policies,
} from "../engine/politics";
import {
  agreements,
  capabilities,
  eligible,
  firstContact,
  formal,
  key,
  known,
  record,
  relation,
  setRoute,
} from "./diplomacy";
import type { Game } from "./engine";
import type { Intention, Treaty } from "./factions";
import type { World } from "../engine/model";
export const nationFor = (g: Game, id: string) =>
  g.nations[g.diplomacy.factions[id]?.slot ?? -1];
export const draft = (pact: Accord): Terms => ({
  pact,
  gold:
    pact === "aid"
      ? 40
      : pact === "envoy"
        ? 25
        : ["demand", "ultimatum"].includes(pact)
          ? -30
          : 0,
  duration: pact === "ceasefire" ? 6 : 20,
  round: 0,
  third: "",
  installment: 0,
});
export const live = (g: Game, a: string, b: string, k: Accord) =>
  agreements(g, a, b).some((t) => t.kind === k);
const alliance = ["defense", "alliance", "protectorate"];
export const targetNeeded = (k: Accord) => k === "joint" || k === "mediate";
export function reasonFor(
  g: Game,
  a: string,
  b: string,
  x: Terms,
  scenario = false,
): string {
  const db = g.diplomacy,
    s = db.office.settings,
    n = nationFor(g, a),
    o = nationFor(g, b),
    r = relation(g, a, b),
    k = x.pact;
  if (
    g.winner ||
    !terms.safeParse(x).success ||
    !n ||
    !o ||
    !r ||
    !eligible(g, a, b) ||
    !n.cities.length ||
    !o.cities.length
  )
    return "Contact required";
  if (
    k === "peace"
      ? r.state === "peace"
      : k === "ceasefire"
        ? r.state !== "war"
        : r.state !== "peace"
  )
    return "Incompatible with current conflict";
  if (
    (x.installment > 0 && x.installment > n.gold - x.gold) ||
    (x.installment < 0 && -x.installment > o.gold + x.gold)
  )
    return "Cannot fund first installment";
  if (k === "league") {
    if (!scenario && (n.known.length < 5 || o.known.length < 5))
      return "Five advances required";
    if (
      db.treaties.some(
        (t) =>
          t.kind === "league" &&
          t.status === "active" &&
          t.members.includes(a) &&
          !t.members.every(
            (i) => i === a || relation(g, i, b)?.state === "peace",
          ),
      )
    )
      return "All league members must know the candidate and be at peace";
  }
  if (k === "ceasefire" && live(g, a, b, "peace")) return "Existing peace";
  if (live(g, a, b, k)) return "Agreement already active";
  if (
    !["peace", "ceasefire", "aid", "demand", "warning", "ultimatum"].includes(
      k,
    ) &&
    ![a, b].every((i) => capabilities(g, i).has("treaties"))
  )
    return "Requires established governments";
  if (
    (k === "access" && live(g, a, b, "withdraw")) ||
    (k === "withdraw" && live(g, a, b, "access"))
  )
    return "Conflicting access terms";
  if (
    k === "protectorate" &&
    (!s.protectorates ||
      n.minor ||
      !o.minor ||
      db.factions[b].stage !== 4 ||
      db.treaties.some(
        (t) => t.kind === k && t.members.includes(b) && t.status === "active",
      ))
  )
    return "Needs an independent unprotected city-state";
  if (
    k === "envoy" &&
    (!o.minor || n.minor || db.factions[b].stage < 2 || x.gold < 25)
  )
    return "Envoys require a settlement and 25 gold";
  if (
    (k === "aid" && x.gold <= 0) ||
    (["demand", "ultimatum"].includes(k) && x.gold >= 0)
  )
    return "Check the direction of payment";
  if (
    (k === "embargo" && !s.sanctions) ||
    (k === "mediate" && !s.mediation) ||
    (k === "defense" && !s.defense) ||
    (["alliance", "joint"].includes(k) && !s.military)
  )
    return "Disabled in campaign settings";
  if (
    [
      "access",
      "defense",
      "alliance",
      "research",
      "embassy",
      "culture",
      "joint",
    ].includes(k) &&
    !scenario &&
    [n, o].some((v) => v.known.length < 3)
  )
    return "Both sides need three advances";
  if (
    k === "tolerance" &&
    ![a, b].every((i) => capabilities(g, i).has("religion"))
  )
    return "Requires religious institutions";
  if (
    k === "trade" &&
    (![a, b].every((i) => capabilities(g, i).has("trade")) ||
      live(g, a, b, "embargo"))
  )
    return "Trade unavailable";
  if (k === "embargo" && live(g, a, b, "trade"))
    return "End economic cooperation first";
  if (
    alliance.includes(k) &&
    (agreements(g, a, b).some((t) => alliance.includes(t.kind)) ||
      db.treaties.some(
        (t) =>
          t.status === "active" &&
          alliance.includes(t.kind) &&
          t.members.some((i) => i === a || i === b) &&
          t.members.some(
            (i) =>
              relation(g, i, t.members.includes(a) ? b : a)?.state === "war",
          ),
      ))
  )
    return "Conflicting alliance obligations";
  if (targetNeeded(k)) {
    if (
      !x.third ||
      !eligible(g, a, x.third) ||
      !eligible(g, b, x.third) ||
      relation(g, k === "joint" ? a : b, x.third)?.state !== "war"
    )
      return "Choose a known belligerent";
    if (
      k === "joint" &&
      (!live(g, a, b, "alliance") ||
        relation(g, b, x.third)?.state !== "peace" ||
        agreements(g, b, x.third).length > 0)
    )
      return "Requires an ally free to enter the war";
    if (
      k === "mediate" &&
      (relation(g, a, x.third)?.state !== "peace" ||
        db.factions[x.third].controller === "human" ||
        !wantsPeace(g, x.third, b))
    )
      return "Both belligerents must consent";
  } else if (x.third) return "Unexpected third party";
  if ((x.gold > 0 && x.gold > n.gold) || (x.gold < 0 && -x.gold > o.gold))
    return "Insufficient treasury";
  return "";
}
function notify(g: Game, a: string, b: string, message: string) {
  const me = g.nations[0].factionId;
  if (a === me || b === me)
    g.log.push(g.diplomacy.factions[me === a ? b : a].name + " / " + message);
}
export function send(
  g: Game,
  a: string,
  b: string,
  x: Terms,
  motivation = "Proposed terms",
  parent?: Intention,
) {
  const db = g.diplomacy;
  if (
    reasonFor(g, a, b, x) ||
    (parent &&
      (!db.intentions.includes(parent) ||
        parent.target !== a ||
        parent.actor !== b ||
        parent.status !== "pending" ||
        parent.expires <= g.turn ||
        !parent.terms?.pact ||
        parent.terms.pact !== x.pact)) ||
    (!parent && x.round !== 0)
  )
    return false;
  if (parent) {
    const old = terms.parse(parent.terms);
    if (
      old.round + 1 !== x.round ||
      old.third !== x.third ||
      targetNeeded(x.pact) ||
      [
        "protectorate",
        "envoy",
        "aid",
        "withdraw",
        "warning",
        "demand",
        "ultimatum",
      ].includes(x.pact)
    )
      return false;
  }
  if (
    db.intentions.some(
      (p) =>
        p !== parent &&
        p.terms?.pact &&
        p.status === "pending" &&
        p.expires > g.turn &&
        key(p.actor, p.target) === key(a, b),
    )
  )
    return false;
  if (!parent && (db.office.cooldown[key(a, b)] ?? 0) > g.turn) return false;
  if (parent) parent.status = "cancelled";
  const urgent = [
    "peace",
    "ceasefire",
    "ultimatum",
    "joint",
    "mediate",
  ].includes(x.pact);
  db.intentions.push({
    actor: a,
    target: b,
    kind: x.pact === "peace" ? "peace" : "cooperation",
    created: g.turn,
    expires: g.turn + (urgent ? 5 : 9),
    id: "offer-" + ++db.serial,
    priority: urgent ? 95 : 50,
    status: "pending",
    motivation,
    terms: { ...x },
    requires: [],
  });
  db.office.cooldown[key(a, b)] =
    g.turn +
    { Low: 18, Balanced: 10, Active: 6, "Very active": 4 }[
      db.office.settings.activity
    ];
  notify(
    g,
    a,
    b,
    (parent ? "Counteroffer / " : "Proposal / ") + labels[x.pact],
  );
  return true;
}
function reputation(g: Game, id: string, amount: number) {
  const rep = g.diplomacy.office.reputation;
  rep[id] = Math.max(-100, Math.min(100, (rep[id] ?? 0) + amount));
}
export function terminate(g: Game, t: Treaty, id: string, breach = false) {
  if (
    g.winner ||
    !g.diplomacy.treaties.includes(t) ||
    !t.members.includes(id) ||
    t.status !== "active" ||
    !t.clauses[0]?.pact ||
    (!breach && g.turn < t.start + t.minimum) ||
    (t.kind === "ceasefire" && !breach)
  )
    return false;
  const b = t.members.find((i) => i !== id)!;
  t.status = breach ? "violated" : "cancelled";
  t.history.push(g.turn + " / " + t.status + " / " + id);
  if (
    breach &&
    t.kind === "ceasefire" &&
    relation(g, id, b)?.state === "ceasefire"
  )
    formal(g, id, b, "war", "Ceasefire default", true);
  if (breach) {
    t.violations.push(id);
    reputation(g, id, -15);
  }
  record(g, id, b, "adjustment", {
    source: t.id + "-end",
    context: { action: t.status + " " + t.kind },
    delta: { trust: breach ? -22 : -3, grievances: breach ? 15 : 1 },
  });
  notify(g, id, b, t.kind + " / " + t.status);
  return true;
}
function sign(g: Game, a: string, b: string, x: Terms) {
  const db = g.diplomacy,
    k = x.pact,
    n = nationFor(g, a),
    o = nationFor(g, b);
  if (k === "peace" || k === "ceasefire") {
    if (!formal(g, a, b, k)) return false;
    for (const t of agreements(g, a, b))
      if (t.kind === "ceasefire") t.status = "fulfilled";
  }
  if (k === "joint" && !formal(g, b, x.third, "war", "Joint campaign", true))
    return false;
  if (k === "mediate" && !formal(g, b, x.third, "peace")) return false;
  if (k === "embargo" && relation(g, a, b)?.route) setRoute(g, a, b, false);
  n.gold -= x.gold;
  o.gold += x.gold;
  const t: Treaty = {
    id: "accord-" + ++db.serial,
    kind: k,
    members: [a, b],
    actor: a,
    start: g.turn,
    expires: g.turn + x.duration,
    minimum: Math.min(5, x.duration),
    status: "active",
    clauses: [{ ...x }],
    requires: [],
    obligations: x.installment ? [{ gold: x.installment }] : [],
    effects: [],
    renewal: "Mutual consent",
    cancellation: "After minimum term",
    violations: [],
    history: [g.turn + " / Signed"],
  };
  db.treaties.push(t);
  for (const [i, j] of [
    [a, b],
    [b, a],
  ]) {
    const coercion = ["warning", "demand", "ultimatum", "embargo"].includes(k);
    record(g, i, j, "adjustment", {
      source: t.id + "-" + i,
      context: { action: labels[k], gold: x.gold },
      delta: {
        cooperation: coercion ? 0 : 7,
        trust: coercion ? -5 : k === "friendship" ? 14 : 5,
        opinion: coercion ? -7 : 5,
        influence: k === "envoy" && i === a ? 18 : 0,
        familiarity: k === "embassy" ? 20 : 3,
      },
    });
  }
  notify(g, a, b, "Signed / " + labels[k]);
  return true;
}
export function answer(g: Game, id: string, who: string, accept: boolean) {
  const p = g.diplomacy.intentions.find((x) => x.id === id);
  if (
    g.winner ||
    !p ||
    p.status !== "pending" ||
    p.target !== who ||
    p.expires <= g.turn
  )
    return false;
  const parsed = terms.safeParse(p.terms);
  if (!parsed.success) return false;
  const x = parsed.data;
  if (accept && (reasonFor(g, p.actor, who, x) || !sign(g, p.actor, who, x)))
    return false;
  p.status = accept ? "fulfilled" : "rejected";
  if (!accept) {
    notify(g, p.actor, who, "Declined / " + labels[x.pact]);
    if (x.pact === "ultimatum")
      record(g, who, p.actor, "adjustment", {
        source: p.id,
        context: { action: "Ultimatum refused" },
        delta: { grievances: 16 },
      });
  }
  return true;
}
export function wantsPeace(g: Game, a: string, b: string) {
  const r = relation(g, a, b),
    n = nationFor(g, a);
  return (
    !!r &&
    ((r.aggressor === a &&
      r.history.some(
        (e) =>
          e.turn >= (r.since ?? g.turn) &&
          e.actor === a &&
          (r.objective === "Capture territory"
            ? e.type === "capture"
            : r.objective === "Disable rival forces"
              ? e.type === "attack"
              : false),
      )) ||
      (r.fatigue?.[a] ?? 0) >= 12 ||
      n.gold < 15 ||
      n.units.length < 2 ||
      g.turn - (r.since ?? g.turn) >= 18)
  );
}
export function configureWorld(w: World, g: Game, settings?: Policies) {
  if (settings) g.diplomacy.office.settings = { ...settings };
  for (const row of w.relations ?? []) {
    const a = g.nations[row.a]?.factionId,
      b = g.nations[row.b]?.factionId;
    if (!a || !b) throw Error("Scenario refers to an unavailable faction slot");
    if (!known(g, a, b)) firstContact(g, a, b, "intro");
    const k = row.status;
    if (
      relation(g, a, b)?.state !== "peace" ||
      (k === "war" && agreements(g, a, b).length)
    )
      throw Error("Conflicting starting relationships");
    if (k === "war") {
      if (!formal(g, a, b, "war", "Scenario conflict", true))
        throw Error("War unavailable for this pair");
    } else if (k !== "contact") {
      const x = draft(k),
        why = reasonFor(g, a, b, x, true);
      if (why || !sign(g, a, b, x))
        throw Error(why || "Invalid starting treaty");
    }
    for (const [i, j] of [
      [a, b],
      [b, a],
    ]) {
      const v = relation(g, i, j)!.views[j];
      record(g, i, j, "adjustment", {
        source: "scenario-" + ++g.diplomacy.serial,
        context: { action: "Scenario" },
        delta: {
          trust: row.trust - v.trust,
          grievances: row.grievances - v.grievances,
        },
      });
    }
  }
  return g;
}
