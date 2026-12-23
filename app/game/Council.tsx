import { useState } from "react";
import type { Game } from "./engine";
import {
  accords,
  labels,
  terms,
  preset,
  type Policies,
  type Scenario,
  type Terms,
} from "../engine/politics";
import {
  draft,
  send,
  answer,
  reasonFor,
  terminate,
  targetNeeded,
} from "./accords";
import { ballot, decide, vote } from "./foreign";
import { key, known, eligible, relation } from "./diplomacy";
import type { Intention } from "./factions";
type Props = { g: Game; play: (fn: (v: Game) => void) => void };
export function PolicyForm({
  s,
  set,
}: {
  s: Policies;
  set: (x: Policies) => void;
}) {
  return (
    <details>
      <summary>International relations</summary>
      <div className="lineup">
        {Object.entries(s).map(([k, v]) => (
          <label key={k}>
            {(
              {
                victory: "Diplomatic victory",
                organizations: "World assembly",
                pause: "Confirm pending urgent messages",
                surprise: "Surprise wars",
                military: "Military alliances",
                defense: "Defensive alliances",
              } as Record<string, string>
            )[k] ?? k[0].toUpperCase() + k.slice(1)}{" "}
            {typeof v === "boolean" ? (
              <input
                type="checkbox"
                checked={v}
                onChange={(e) => set({ ...s, [k]: e.target.checked })}
              />
            ) : (
              <select
                value={v}
                onChange={(e) => set({ ...s, [k]: e.target.value })}
              >
                {(k === "activity"
                  ? ["Low", "Balanced", "Active", "Very active"]
                  : k === "aggression"
                    ? ["Peaceful", "Low", "Normal", "High", "Extreme"]
                    : ["Standard", "Highly reliable", "Opportunistic"]
                ).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
          </label>
        ))}
      </div>
      <small>Diplomatic victory requires the assembly and voting.</small>
    </details>
  );
}
export function ScenarioEditor({
  rows,
  change,
}: {
  rows: Scenario;
  change: (v: Scenario) => void;
}) {
  return (
    <details>
      <summary>Starting diplomacy</summary>
      <p>
        Slots 1 to 4 are civilizations. Independent factions follow in map
        order. Repeat a pair for additional compatible treaties. Campaign setup
        checks all references.
      </p>
      {rows.map((r, i) => (
        <fieldset key={i}>
          {(["a", "b", "trust", "grievances"] as const).map((k) => {
            const slot = k === "a" || k === "b";
            return (
              <label key={k}>
                {slot ? (k === "a" ? "From slot" : "To slot") : k}
                <input
                  type="number"
                  min={slot ? 1 : 0}
                  max={slot ? 28 : 100}
                  value={r[k] + Number(slot)}
                  onChange={(e) => {
                    const next = { ...r, [k]: +e.target.value - Number(slot) };
                    if (preset.safeParse(next).success)
                      change(rows.map((x) => (x === r ? next : x)));
                  }}
                />
              </label>
            );
          })}
          <select
            aria-label="Starting agreement"
            value={r.status}
            onChange={(e) =>
              change(
                rows.map((x) =>
                  x === r ? preset.parse({ ...r, status: e.target.value }) : x,
                ),
              )
            }
          >
            {preset.shape.status.unwrap().options.map((x) => (
              <option key={x} value={x}>
                {x === "contact" || x === "war" ? x : labels[x]}
              </option>
            ))}
          </select>
          <button onClick={() => change(rows.filter((x) => x !== r))}>
            Remove
          </button>
        </fieldset>
      ))}
      <button onClick={() => change([...rows, preset.parse({ a: 0, b: 1 })])}>
        Add relationship
      </button>
    </details>
  );
}
const benefits: Record<string, string> = {
  league:
    "Join the sender's scholars league. Members gain 1 science per invited member, up to 3.",
  research: "+2 science",
  culture: "+2 culture",
  trade: "+3 gold",
  tolerance: "+2 faith and permission to spread religion",
  embassy: "+2 influence",
  alliance: "Mutual defense, military access and +2 production",
  protectorate: "Defend the independent state and gain +2 production",
  friendship: "Improved trust and cooperation",
  nonaggression: "War breaks this promise and costs reputation",
  access: "Civilian and military passage",
  openBorders: "Civilian passage only",
  defense: "Automatically join eligible defensive wars",
  withdraw: "Recipient must remove soldiers in three turns",
  frontier: "Both parties must respect borders within three turns",
  warning: "Withdraw troops and avoid nearby settlement",
  envoy: "Transfer at least 25 gold for 18 influence",
  embargo: "Close trade and block routes",
  ceasefire: "War resumes at expiry unless peace is signed",
  peace: "End the war and settle reparations",
  ultimatum: "Refusal creates a grievance",
  joint: "Your ally joins an existing war",
  mediate: "Seek consent from both sides to end their war",
};
function summary(x: Terms) {
  return (
    labels[x.pact] +
    " / " +
    x.duration +
    " turns / " +
    (x.gold || x.installment
      ? "Sender pays " +
        x.gold +
        " gold and " +
        x.installment +
        " per turn (negative reverses payment)"
      : "No payment")
  );
}
export function Negotiator({
  g,
  play,
  id,
  parent,
  initial,
}: { id: string; parent?: Intention; initial?: Terms } & Props) {
  const me = g.nations[0].factionId,
    old = parent && terms.parse(parent.terms);
  const [x, set] = useState<Terms>(() =>
    old
      ? {
          ...old,
          round: old.round + 1,
          gold: -old.gold,
          installment: -old.installment,
        }
      : (initial ??
        draft(relation(g, me, id)?.state === "war" ? "peace" : "friendship")),
  );
  const busy =
    !parent &&
    g.diplomacy.intentions.some(
      (p) =>
        p.status === "pending" &&
        p.terms?.pact &&
        key(p.actor, p.target) === key(me, id) &&
        p.expires > g.turn,
    );
  const until = g.diplomacy.office.cooldown[key(me, id)] ?? 0;
  const reason = busy
    ? "Proposal pending"
    : !parent && until > g.turn
      ? "Talks resume on turn " + until
      : reasonFor(g, me, id, x);
  return (
    <details className="councilBox">
      <summary>
        {parent
          ? "Counteroffer"
          : initial
            ? "Renew terms"
            : "Negotiate agreement"}
      </summary>
      <div className="lineup">
        <label>
          Agreement{" "}
          <select
            disabled={!!parent}
            value={x.pact}
            onChange={(e) => set(draft(e.target.value as Terms["pact"]))}
          >
            {accords.map((k) => (
              <option value={k} key={k}>
                {labels[k]}
              </option>
            ))}
          </select>
        </label>
        {targetNeeded(x.pact) && (
          <select
            aria-label="Other belligerent"
            value={x.third}
            onChange={(e) => set({ ...x, third: e.target.value })}
          >
            <option value="">Select faction</option>
            {Object.values(g.diplomacy.factions)
              .filter((f) => eligible(g, me, f.id) && f.id !== id)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
          </select>
        )}
        {(["duration", "gold", "installment"] as const).map((k) => (
          <label key={k}>
            {k === "duration"
              ? "Turns"
              : k === "gold"
                ? "Gold now"
                : "Gold per turn"}{" "}
            <input
              type="number"
              min={k === "duration" ? 4 : k === "gold" ? -10000 : -50}
              max={k === "duration" ? 60 : k === "gold" ? 10000 : 50}
              value={x[k]}
              onChange={(e) => set({ ...x, [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <small>
        {benefits[x.pact]} / Positive amounts come from your treasury. Use
        negative amounts to request payment.
      </small>
      <p>
        {g.nations[0].name} gives {Math.max(x.gold, 0)} now and{" "}
        {Math.max(0, x.installment)} per turn. {g.diplomacy.factions[id].name}{" "}
        gives {Math.max(0, -x.gold)} now and {Math.max(0, -x.installment)} per
        turn.
      </p>
      <button
        disabled={!!reason}
        onClick={() =>
          play((v) => {
            if (
              send(
                v,
                me,
                id,
                x,
                "Negotiated terms",
                parent
                  ? v.diplomacy.intentions.find((p) => p.id === parent.id)
                  : undefined,
              ) &&
              v.diplomacy.factions[id].controller === "ai"
            )
              decide(v, v.diplomacy.intentions.at(-1)!);
          })
        }
      >
        Send proposal
      </button>{" "}
      {reason}
    </details>
  );
}
export function Council({ g, play }: Props) {
  const me = g.nations[0].factionId,
    db = g.diplomacy,
    o = db.office,
    name = (id: string) => db.factions[id]?.name ?? "Unknown",
    visible = (i: string) => i === me || known(g, me, i);
  const inbox = db.intentions
    .filter((p) => p.terms?.pact && (p.actor === me || p.target === me))
    .reverse();
  const current = inbox
    .filter((p) => p.status === "pending" && p.expires > g.turn)
    .sort((a, b) => b.priority - a.priority);
  const mine = db.treaties
    .filter((t) => t.members.includes(me) && t.clauses[0]?.pact)
    .reverse();
  const ids = Object.keys(db.factions).filter(visible);
  return (
    <>
      <h3>
        Diplomatic inbox ({current.length}) / Reputation {o.reputation[me] ?? 0}
      </h3>
      {current.map((p) => {
        const x = terms.parse(p.terms),
          reason = reasonFor(g, p.actor, p.target, x);
        return (
          <div className="councilBox" key={p.id}>
            <b>
              {name(p.actor)} to {name(p.target)} / {summary(x)}{" "}
              {x.third && name(x.third)}
            </b>
            <p>
              {p.motivation} / Expires turn {p.expires} / {benefits[x.pact]}
            </p>
            {p.target === me ? (
              <>
                <button
                  disabled={!!reason}
                  onClick={() => play((v) => answer(v, p.id, me, true))}
                >
                  Accept terms
                </button>{" "}
                <button onClick={() => play((v) => answer(v, p.id, me, false))}>
                  Decline
                </button>{" "}
                {reason}
                {x.round < 2 &&
                  ![
                    "aid",
                    "envoy",
                    "protectorate",
                    "withdraw",
                    "warning",
                    "demand",
                    "ultimatum",
                    "joint",
                    "mediate",
                  ].includes(x.pact) && (
                    <Negotiator g={g} play={play} id={p.actor} parent={p} />
                  )}
              </>
            ) : (
              <button
                onClick={() =>
                  play((v) => {
                    v.diplomacy.intentions.find((q) => q.id === p.id)!.status =
                      "cancelled";
                  })
                }
              >
                Withdraw proposal
              </button>
            )}
          </div>
        );
      })}
      <details className="councilBox">
        <summary>
          Treaties and timeline /{" "}
          {mine.filter((t) => t.status === "active").length} active
        </summary>
        {mine.map((t) => {
          const x = terms.parse(t.clauses[0]),
            other = t.members.find((i) => i !== me)!;
          return (
            <div key={t.id}>
              <b>
                {name(t.actor)} to {name(t.members.find((i) => i !== t.actor)!)}{" "}
                / {summary(x)}
              </b>
              <small>
                {t.status} / Turns {t.start} to {t.expires} / {benefits[x.pact]}{" "}
                / {t.history.join(", ")}
              </small>
              {t.status === "active" ? (
                <button
                  disabled={
                    g.turn < t.start + t.minimum || t.kind === "ceasefire"
                  }
                  onClick={() =>
                    play((v) =>
                      terminate(
                        v,
                        v.diplomacy.treaties.find((y) => y.id === t.id)!,
                        me,
                      ),
                    )
                  }
                >
                  Cancel after turn {t.start + t.minimum - 1}
                </button>
              ) : (
                t.status === "expired" &&
                eligible(g, me, other) && (
                  <Negotiator
                    g={g}
                    play={play}
                    id={other}
                    initial={{
                      ...x,
                      round: 0,
                      gold: 0,
                      installment:
                        t.actor === me ? x.installment : -x.installment,
                    }}
                  />
                )
              )}
            </div>
          );
        })}
        {inbox.slice(0, 60).map((p) => (
          <small key={p.id}>
            Turn {p.created} / {name(p.actor)} to {name(p.target)} /{" "}
            {labels[terms.parse(p.terms).pact]} / {p.status}
          </small>
        ))}
      </details>
      <details className="councilBox">
        <summary>International relations map</summary>
        <div style={{ overflowX: "auto" }}>
          <table>
            <thead>
              <tr>
                <th>Faction</th>
                {ids.map((i) => (
                  <th key={i}>{name(i)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ids.map((i) => (
                <tr key={i}>
                  <th style={{ color: db.factions[i].color }}>{name(i)}</th>
                  {ids.map((j) => {
                    const r = relation(g, i, j),
                      bloc = db.treaties.find(
                        (t) =>
                          t.status === "active" &&
                          ["defense", "alliance", "protectorate"].includes(
                            t.kind,
                          ) &&
                          t.members.includes(i) &&
                          t.members.includes(j),
                      );
                    return (
                      <td
                        key={j}
                        style={{
                          color:
                            r?.state === "war"
                              ? "#ffa187"
                              : bloc
                                ? "#72e6bd"
                                : undefined,
                        }}
                      >
                        {i === j ? "-" : (bloc?.kind ?? r?.state ?? "?")}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {o.settings.organizations && (
        <details className="councilBox">
          <summary>
            World assembly /{" "}
            {o.members.includes(me)
              ? o.members.length + " members"
              : "Awaiting membership"}
          </summary>
          <p>
            Major powers need five advances and contact with all major powers.
            Mature states known to all members also vote.
          </p>
          {o.members.includes(me) && o.settings.voting && (
            <>
              <p>
                Chair / {o.chair ? name(o.chair) : "Vacant"} / Vote by turn{" "}
                {o.next}
              </p>
              {o.members
                .filter((i) => db.factions[i]?.kind === "major")
                .map((i) => (
                  <button
                    key={i}
                    disabled={
                      !!o.votes[me] ||
                      (i !== me && relation(g, me, i)?.state !== "peace")
                    }
                    onClick={() => play((v) => vote(v, me, i))}
                  >
                    {o.votes[me] === i ? "Voted for " : "Elect "}
                    {name(i)} / {o.wins[i] ?? 0} consecutive wins
                  </button>
                ))}
              <p>
                {o.agenda} initiative / +2 {o.agenda} per member capital for 16
                turns. Requires a majority of all members.
              </p>
              {[true, false].map((value) => (
                <button
                  key={String(value)}
                  disabled={Object.hasOwn(o.ballots, me)}
                  onClick={() => play((v) => ballot(v, me, value))}
                >
                  {o.ballots[me] === value ? "Voted " : "Vote "}
                  {value ? "for" : "against"}
                </button>
              ))}
              {o.mandate && o.mandate.until > g.turn && (
                <small>
                  Active / {o.mandate.yield} until turn {o.mandate.until}
                </small>
              )}
              {o.settings.victory && (
                <p>
                  Win three consecutive majorities with at least three members,
                  two international partners, reputation 10 and no wars.
                </p>
              )}
              {o.history.slice(-10).map((s, i) => (
                <small key={i}>{s}</small>
              ))}
            </>
          )}
        </details>
      )}
    </>
  );
}
