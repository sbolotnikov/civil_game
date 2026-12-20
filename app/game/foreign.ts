import type { World } from "../engine/model";
import { terms, labels, type Terms, type Accord } from "../engine/politics";
import {
  answer,
  send,
  draft,
  nationFor,
  reasonFor,
  terminate,
  wantsPeace,
} from "./accords";
import { active, agreements, formal, known, relation, key } from "./diplomacy";
import { territory, type Game, type Nation } from "./engine";
import type { Intention } from "./factions";
import type { Book } from "./rules";
import { military } from "./battle";
const strategic: Record<string, Accord> = {
  science: "research",
  industry: "trade",
  culture: "culture",
  commerce: "trade",
  religion: "tolerance",
  military: "defense",
  expansion: "access",
  diplomacy: "embassy",
};
export function valuation(g: Game, a: string, b: string, x: Terms) {
  const n = nationFor(g, b),
    r = relation(g, a, b)!,
    v = r.views[b],
    k = x.pact,
    p = n.profile,
    rep = g.diplomacy.office.reputation[a] ?? 0;
  const risk = [
    "alliance",
    "protectorate",
    "defense",
    "joint",
    "access",
  ].includes(k);
  return {
    relations:
      (v.trust - 40) * 0.6 +
      v.opinion * 0.25 +
      v.cooperation * 0.2 -
      v.grievances * 0.65,
    reputation: rep * 0.25,
    personality: n.minor
      ? (50 - n.minor.temper) / 6
      : (g.diplomacy.office.settings.reliability === "Highly reliable"
          ? 4
          : 0) +
        (p.behavior.trust - 50) / 6 +
        (strategic[p.primary] === k ? 14 : 0),
    treasury: (x.gold + x.installment * x.duration * 0.8) / 3,
    interest:
      k === "peace" || k === "ceasefire"
        ? wantsPeace(g, b, a)
          ? 35 + Math.min(65, r.fatigue?.[b] ?? 0)
          : -18
        : k === "protectorate"
          ? 10 - n.minor!.independence * 0.45 + (n.units.length < 2 ? 20 : 0)
          : k === "mediate"
            ? wantsPeace(g, b, x.third)
              ? 20
              : -50
            : k === "joint"
              ? -28
              : risk
                ? -12
                : [
                      "warning",
                      "withdraw",
                      "demand",
                      "ultimatum",
                      "embargo",
                    ].includes(k)
                  ? v.fear * 0.35 - 15
                  : 7,
    duration: risk ? -x.duration * 0.25 : 0,
  };
}
const total = (values: Record<string, number>) =>
  Object.values(values).reduce((s, v) => s + v, 0);
export function decide(g: Game, p: Intention) {
  const x = terms.safeParse(p.terms);
  if (!x.success || p.status !== "pending" || p.expires <= g.turn) return false;
  const a = p.actor,
    b = p.target,
    t = x.data;
  if (reasonFor(g, a, b, t)) return answer(g, p.id, b, false);
  const score = total(valuation(g, a, b, t));
  if (score >= 0) return answer(g, p.id, b, true);
  if (
    score >= -32 &&
    t.round < 2 &&
    ![
      "aid",
      "envoy",
      "protectorate",
      "warning",
      "demand",
      "ultimatum",
      "embargo",
      "joint",
      "mediate",
    ].includes(t.pact)
  ) {
    const counter = {
      ...t,
      round: t.round + 1,
      gold: -t.gold - Math.ceil(6 - score * 3),
      installment: -t.installment,
      duration: Math.max(4, t.duration - 4),
    };
    if (send(g, b, a, counter, "Shorter commitment with compensation", p))
      return true;
  }
  return answer(g, p.id, b, false);
}
export function vote(g: Game, voter: string, candidate: string) {
  const d = g.diplomacy,
    o = d.office;
  if (
    g.winner ||
    !o.next ||
    g.turn > o.next ||
    !o.settings.organizations ||
    !o.settings.voting ||
    o.votes[voter] ||
    !o.members.includes(voter) ||
    !o.members.includes(candidate) ||
    !active(d.factions[voter]) ||
    !active(d.factions[candidate]) ||
    d.factions[candidate].kind !== "major" ||
    (voter !== candidate && relation(g, voter, candidate)?.state !== "peace")
  )
    return false;
  o.votes[voter] = candidate;
  return true;
}
export function ballot(g: Game, id: string, support: boolean) {
  const o = g.diplomacy.office;
  if (
    g.winner ||
    !o.settings.organizations ||
    !o.settings.voting ||
    !o.next ||
    g.turn > o.next ||
    !o.members.includes(id) ||
    !active(g.diplomacy.factions[id]) ||
    Object.hasOwn(o.ballots, id)
  )
    return false;
  o.ballots[id] = support;
  return true;
}
function council(g: Game) {
  const db = g.diplomacy,
    o = db.office;
  if (!o.settings.organizations) return;
  const majors = g.nations.filter((n) => !n.minor && n.cities.length),
    members = majors
      .filter(
        (n) =>
          n.known.length >= 5 &&
          majors.every((m) => m === n || known(g, m.factionId, n.factionId)),
      )
      .map((n) => n.factionId);
  if (members.length < 2) {
    o.ballots = {};
    o.wins = {};
    o.members = [];
    o.next = 0;
    o.votes = {};
    o.chair = "";
    return;
  }
  o.members = [
    ...members,
    ...g.nations
      .filter(
        (n) =>
          n.minor &&
          n.cities.length &&
          db.factions[n.factionId].stage === 4 &&
          members.every((id) => known(g, id, n.factionId)),
      )
      .map((n) => n.factionId),
  ];
  if (!o.settings.voting) return;
  if (!o.next) {
    o.next = g.turn + 12;
    o.history.push(g.turn + " / Assembly convened");
  }
  if (g.turn < o.next) return;
  for (const id of o.members) {
    if (db.factions[id].controller !== "ai" || o.votes[id]) continue;
    const rank = (a: string) => {
      const v = relation(g, id, a)?.views[id];
      return id === a
        ? 54 + nationFor(g, id).profile.behavior.ambition / 5
        : (v?.trust ?? 0) +
            (v?.influence ?? 0) * 0.5 +
            (v?.cooperation ?? 0) * 0.5 +
            (o.reputation[a] ?? 0) -
            (v?.grievances ?? 0);
    };
    const choice = members
      .filter((a) => id === a || relation(g, id, a)?.state === "peace")
      .sort((a, b) => rank(b) - rank(a))[0];
    if (choice) vote(g, id, choice);
  }
  for (const id of o.members) {
    const n = nationFor(g, id);
    if (db.factions[id].controller === "ai") {
      const aligned =
        o.agenda === "Science"
          ? "science"
          : o.agenda === "Culture"
            ? "culture"
            : "expansion";
      ballot(
        g,
        id,
        n.profile.primary === aligned ||
          n.profile.secondary === aligned ||
          n.profile.primary === "diplomacy" ||
          (!n.war.length && n.profile.behavior.trust >= 40),
      );
    }
  }
  const support = o.members.filter((id) => o.ballots[id]).length,
    pass = support > o.members.length / 2;
  o.history.push(
    g.turn +
      " / " +
      o.agenda +
      " initiative " +
      (pass ? "passed" : "failed") +
      " / " +
      support +
      " of " +
      o.members.length,
  );
  if (pass) o.mandate = { yield: o.agenda, until: g.turn + 16 };
  o.ballots = {};
  o.agenda =
    o.agenda === "Science"
      ? "Culture"
      : o.agenda === "Culture"
        ? "Food"
        : "Science";
  const tally = members
    .map((a) => ({
      a,
      count: o.members.filter(
        (i) =>
          o.votes[i] === a && (i === a || relation(g, i, a)?.state === "peace"),
      ).length,
    }))
    .sort((a, b) => b.count - a.count);
  o.chair = tally[0].count > o.members.length / 2 ? tally[0].a : "";
  for (const id of members)
    o.wins[id] = o.chair === id ? (o.wins[id] ?? 0) + 1 : 0;
  if (o.chair)
    o.reputation[o.chair] = Math.min(100, (o.reputation[o.chair] ?? 0) + 4);
  const result =
    g.turn +
    " / " +
    tally.map((t) => db.factions[t.a].name + " " + t.count).join(", ") +
    " / " +
    (db.factions[o.chair]?.name ?? "No majority");
  o.history.push(result);
  if (o.members.includes(g.nations[0].factionId))
    g.log.push("Assembly / " + result);
  o.next = g.turn + 16;
  o.votes = {};
}
export function leader(g: Game, n: Nation) {
  const o = g.diplomacy.office,
    id = n.factionId;
  return (
    o.settings.victory &&
    o.settings.voting &&
    o.settings.organizations &&
    o.chair === id &&
    o.members.includes(id) &&
    o.members.length >= 3 &&
    o.wins[id] >= 3 &&
    (o.reputation[id] ?? 0) >= 10 &&
    !n.war.length &&
    o.members.filter((i) =>
      agreements(g, i, id).some((t) =>
        [
          "friendship",
          "defense",
          "alliance",
          "embassy",
          "research",
          "culture",
          "protectorate",
        ].includes(t.kind),
      ),
    ).length >= 2
  );
}
export function international(w: World, g: Game, b: Book) {
  const db = g.diplomacy,
    o = db.office;
  if (o.processed >= g.turn || g.winner) return;
  o.processed = g.turn;
  for (const r of Object.values(db.pairs)) {
    if (r.state !== "war") continue;
    r.fatigue ??= {};
    for (const id of [r.a, r.b]) {
      const n = nationFor(g, id);
      if (n)
        r.fatigue[id] = Math.min(
          100,
          (r.fatigue[id] ?? 0) +
            1 +
            Number(n.gold < 0) +
            r.history.filter(
              (e) =>
                e.turn === g.turn &&
                e.target === id &&
                ["capture", "attack"].includes(e.type),
            ).length,
        );
    }
  }
  for (const t of db.treaties) {
    if (t.status !== "active" || !t.clauses[0]?.pact || t.start >= g.turn)
      continue;
    const a = t.actor,
      c = t.members.find((i) => i !== a)!,
      n = nationFor(g, a),
      m = nationFor(g, c),
      r = relation(g, a, c)!;
    if (!n || !m || !active(db.factions[a]) || !active(db.factions[c])) {
      t.status = "cancelled";
      continue;
    }
    const x = terms.parse(t.clauses[0]);
    if (x.installment) {
      const payer = x.installment > 0 ? n : m,
        receiver = payer === n ? m : n;
      if (payer.gold < Math.abs(x.installment)) {
        terminate(g, t, payer.factionId, true);
        continue;
      }
      payer.gold -= Math.abs(x.installment);
      receiver.gold += Math.abs(x.installment);
    }
    if (t.expires! <= g.turn) {
      t.status = "expired";
      t.history.push(g.turn + " / Completed");
      if (t.kind === "ceasefire" && r.state === "ceasefire")
        formal(g, a, c, "war", "Ceasefire ended", true);
      for (const id of t.members)
        o.reputation[id] = Math.min(100, (o.reputation[id] ?? 0) + 1);
      if (t.members.includes(g.nations[0].factionId))
        g.log.push(
          labels[x.pact] +
            " expired / " +
            (n === g.nations[0] ? m.name : n.name),
        );
      continue;
    }
    if (
      ["withdraw", "warning", "frontier"].includes(t.kind) &&
      g.turn >= t.start + 3
    ) {
      for (const [owner, guest] of [
        [n, m],
        [m, n],
      ]) {
        if (guest === n && t.kind !== "frontier") continue;
        const land = new Set(
          owner.cities.flatMap((city) => territory(w, g, city)),
        );
        if (
          guest.units.some((u) => land.has(u.at) && military(b.by[u.id])) ||
          r.history.some(
            (e) =>
              e.actor === guest.factionId &&
              e.turn > t.start &&
              e.type === "settlement",
          )
        ) {
          terminate(g, t, guest.factionId, true);
          break;
        }
      }
    }
  }
  for (const p of db.intentions.slice())
    if (
      p.terms?.pact &&
      p.status === "pending" &&
      db.factions[p.target]?.controller === "ai"
    )
      decide(g, p);
  for (const n of g.nations) {
    const a = n.factionId;
    if (
      !n.cities.length ||
      db.factions[a].controller !== "ai" ||
      (n.minor && db.factions[a].stage !== 4)
    )
      continue;
    const focus = n.minor ? "friendship" : strategic[n.profile.primary];
    const pairs = Object.values(db.pairs)
      .filter((r) => r.state !== "closed" && (r.a === a || r.b === a))
      .sort(
        (r, s) =>
          Number(s.state === "war") - Number(r.state === "war") ||
          s.views[a].trust - r.views[a].trust,
      );
    for (const r of pairs) {
      const c = r.a === a ? r.b : r.a,
        m = nationFor(g, c);
      if (
        !m ||
        (m.minor && n.minor) ||
        (o.cooldown[key(a, c)] ?? 0) > g.turn ||
        db.intentions.some(
          (p) =>
            p.status === "pending" &&
            p.expires > g.turn &&
            (key(p.actor, p.target) === key(a, c) ||
              (p.target === c &&
                db.factions[c].controller === "human" &&
                db.intentions.filter(
                  (q) => q.status === "pending" && q.target === c,
                ).length >= 3)),
        )
      )
        continue;
      const border = r.history.some(
        (e) =>
          e.actor === c &&
          e.turn + 8 >= g.turn &&
          ["crossing", "settlement"].includes(e.type),
      );
      const choices: Accord[] =
        r.state === "war"
          ? wantsPeace(g, a, c)
            ? ["peace", "ceasefire"]
            : []
          : r.state === "ceasefire"
            ? ["peace"]
            : border
              ? ["warning", "frontier", "withdraw"]
              : r.views[a].grievances > 25
                ? ["embargo", "demand"]
                : m.minor
                  ? ["envoy", "protectorate", "friendship"]
                  : [
                      focus,
                      "friendship",
                      "nonaggression",
                      "openBorders",
                      "research",
                      "defense",
                      "alliance",
                      "culture",
                      "embassy",
                    ];
      if (r.state === "peace" && !border && r.views[a].grievances < 20) {
        const v = r.views[a];
        if (!n.minor && !m.minor && v.trust >= 55) {
          if (
            n.profile.primary === "science" ||
            n.profile.primary === "diplomacy"
          )
            choices.unshift("league");
          if (n.war.length || n.profile.primary === "military")
            choices.unshift("alliance");
          else if (v.trust >= 62) choices.unshift("defense");
        }
        if (m.minor && v.trust > 60) choices.unshift("protectorate");
        if (
          !m.minor &&
          !n.minor &&
          n.profile.primary === "diplomacy" &&
          o.settings.mediation
        ) {
          const third = g.nations.find(
            (t) =>
              !reasonFor(g, a, c, { ...draft("mediate"), third: t.factionId }),
          );
          if (
            third &&
            send(
              g,
              a,
              c,
              { ...draft("mediate"), third: third.factionId },
              "Settle a conflict between neighbors",
            )
          )
            break;
        }
        if (
          n.war.length &&
          agreements(g, a, c).some((t) => t.kind === "alliance")
        ) {
          const target = n.war
            .map((i) => g.nations[i])
            .find(
              (t) =>
                !reasonFor(g, a, c, { ...draft("joint"), third: t.factionId }),
            );
          if (
            target &&
            send(
              g,
              a,
              c,
              { ...draft("joint"), third: target.factionId },
              "Request allied intervention",
            )
          )
            break;
        }
      }
      const choice = choices.find(
        (k) =>
          !db.intentions.some(
            (p) =>
              p.actor === a &&
              p.target === c &&
              p.terms?.pact === k &&
              p.status === "rejected" &&
              p.created + 25 > g.turn,
          ) &&
          !reasonFor(g, a, c, draft(k)) &&
          (!["defense", "alliance", "protectorate"].includes(k) ||
            r.views[a].trust >= 56),
      );
      if (!choice) continue;
      if (
        send(
          g,
          a,
          c,
          draft(choice),
          r.state !== "peace"
            ? "Limit wartime losses"
            : border
              ? "Resolve a border dispute"
              : choice === focus
                ? "Advance " + n.profile.primary + " interests"
                : "Build a stable relationship",
        )
      ) {
        if (db.factions[c].controller === "ai")
          decide(g, db.intentions.at(-1)!);
        break;
      }
    }
  }
  for (const t of db.treaties)
    if (
      t.kind === "league" &&
      t.status === "active" &&
      db.treaties.some(
        (u) =>
          u.kind === "league" &&
          u.status === "active" &&
          u.actor === t.actor &&
          u.start <= t.start &&
          relation(g, t.members[1], u.members[1])?.state === "war",
      )
    )
      terminate(g, t, t.actor, true);
  council(g);
}
