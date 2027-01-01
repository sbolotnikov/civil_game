import { Bilateral, Invitations } from "./Bilateral";
import type { World } from "../engine/model";
import { Council, Negotiator } from "./Council";
import { useState } from "react";
import { Market } from "./Strategy";
import type { Game } from "./engine";
import type { Book } from "./rules";
import { labelText } from "./text";
import { exchange } from "./market";
import { dimensions } from "./factions";
import {
  agreements,
  actionable,
  respond,
  attitude,
  contacts,
  eligible,
  formal,
  relation,
  canRoute,
  setRoute,
  capabilities,
  diagnostics,
} from "./diplomacy";
import settings from "../../public/rules/diplomacy.json";
import L from "../../public/locales/en/diplomacy.json";
import S from "../../public/locales/en/strategy.json";
export function Diplomacy({
  w,
  jump,
  g,
  b,
  play,
}: {
  w: World;
  jump: (at: number) => void;
  g: Game;
  b: Book;
  play: (action: (game: Game) => void) => void;
}) {
  const [aim, setAim] = useState("Secure borders");
  const [selected, choose] = useState(""),
    [ours, direction] = useState(false);
  const me = g.nations[0].factionId,
    list = contacts(g, me),
    f = list.find((x) => x.id === selected) ?? list[0];
  const pair = f && relation(g, me, f.id),
    side = ours ? me : f?.id;
  const can = f && eligible(g, me, f.id) && !g.winner;
  return (
    <section className="relations">
      <h2>{L.title}</h2>
      <Invitations {...{ w, g, b, play, jump }} />
      <Council g={g} play={play} />
      {actionable(g, me).map((x) => (
        <div className="lineup" key={x.id}>
          <b>{g.diplomacy.factions[x.actor].name}</b>{" "}
          {x.kind === "peace" ? "Proposes peace" : "Proposes a trade route"} /{" "}
          {L.until} {x.expires}
          <button onClick={() => play((v) => respond(v, me, x.id, true))}>
            Accept
          </button>
          <button onClick={() => play((v) => respond(v, me, x.id, false))}>
            Decline
          </button>
        </div>
      ))}
      {!!g.diplomacy.warnings.length && (
        <small>
          {L.warning} ({g.diplomacy.warnings.length})
        </small>
      )}
      {!list.length && <p>{L.empty}</p>}
      {pair && f && (
        <div className="embassy">
          <div className="delegates">
            {list.map((o) => {
              const r = relation(g, me, o.id)!;
              return (
                <button
                  key={o.id}
                  aria-pressed={f.id === o.id}
                  onClick={() => choose(o.id)}
                  style={{ borderLeftColor: o.color }}
                >
                  <span style={{ color: o.color }}>
                    {o.flag} {o.name}
                  </span>
                  <small>
                    {L[o.kind]} /{" "}
                    {r.state === "closed" ? L[o.status] : L[r.state]}
                  </small>
                  <b>{L[attitude(r, o.id)]}</b>
                </button>
              );
            })}
          </div>
          <div className="dossier">
            <div className="lineup">
              <h3 style={{ color: f.color }}>
                {f.flag} {f.name}
              </h3>
              <span>
                {L[f.kind]} {f.leader}
              </span>
              <b className={pair.state === "war" ? "warring" : ""}>
                {pair.state === "closed" ? L[f.status] : L[pair.state]}
              </b>
            </div>
            <p>
              {L.first} / {L.turn} {pair.first} / {L[pair.method]} &middot;{" "}
              {L.last} / {L.turn} {pair.last}
            </p>
            <div className="lineup">
              {[false, true].map((value) => (
                <button
                  key={String(value)}
                  aria-pressed={ours === value}
                  onClick={() => direction(value)}
                >
                  {value ? L.our : L.their}
                </button>
              ))}
              <b>{L[attitude(pair, side)]}</b>
            </div>
            <div className="metrics">
              {dimensions.map((k) => {
                const v = pair.views[side][k];
                return (
                  <div key={k}>
                    <span>{L[k]}</span>
                    <b>{v}</b>
                    <meter
                      min={k === "opinion" ? -100 : 0}
                      max={100}
                      optimum={k === "grievances" || k === "fear" ? 0 : 100}
                      low={20}
                      high={65}
                      value={v}
                    />
                  </div>
                );
              })}
            </div>
            {can && f.slot !== undefined && pair.state === "peace" && (
              <Bilateral {...{ w, g, b, play, jump }} j={f.slot} />
            )}
            {can && f.slot !== undefined && (
              <Negotiator key={f.id + pair.state} g={g} play={play} id={f.id} />
            )}
            {pair.state === "war" ? (
              <p>
                {pair.objective} / Exhaustion {pair.fatigue?.[me] ?? 0} /
                Opponent {pair.fatigue?.[f.id] ?? 0}
              </p>
            ) : (
              can && (
                <label>
                  War objective{" "}
                  <select value={aim} onChange={(e) => setAim(e.target.value)}>
                    {[
                      "Secure borders",
                      "Capture territory",
                      "Protect partners",
                      "Disable rival forces",
                    ].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  <small>
                    War ends trade and breaks treaties.{" "}
                    {pair.views[me].grievances < 12
                      ? "Surprise attack / reputation penalty"
                      : ""}
                  </small>
                </label>
              )
            )}
            {can ? (
              <div className="lineup">
                {pair.state === "ceasefire" && (
                  <small>War is unavailable until the ceasefire ends.</small>
                )}
                {pair.state === "peace" &&
                  !g.diplomacy.office.settings.surprise &&
                  pair.views[me].grievances < 12 && (
                    <small>
                      War requires 12 grievances. Current grievances /{" "}
                      {pair.views[me].grievances}
                    </small>
                  )}
                {f.slot !== undefined &&
                  pair.state === "peace" &&
                  !canRoute(g, me, f.id) && (
                    <small>
                      {agreements(g, me, f.id).some((t) => t.kind === "embargo")
                        ? "Trade blocked by embargo."
                        : !g.commerce.rules.international
                          ? "International trade is disabled."
                          : !capabilities(g, me).has("trade")
                            ? "Unlock international trade first (C9)."
                            : "Check route capacity and the partner's trading access."}
                    </small>
                  )}
                {(pair.state !== "war" ||
                  (pair.since === g.turn &&
                    !pair.history.some(
                      (e) =>
                        e.turn === g.turn &&
                        ["attack", "capture"].includes(e.type),
                    ))) &&
                  capabilities(g, me).has(
                    pair.state === "war" ? "peace" : "war",
                  ) && (
                    <button
                      disabled={
                        pair.state === "ceasefire" ||
                        (pair.state === "peace" &&
                          !g.diplomacy.office.settings.surprise &&
                          pair.views[me].grievances < 12)
                      }
                      className={pair.state === "war" ? "primary" : "warring"}
                      onClick={() =>
                        play((v) =>
                          formal(
                            v,
                            me,
                            f.id,
                            pair.state === "war" ? "peace" : "war",
                            aim,
                          ),
                        )
                      }
                    >
                      {labelText(
                        pair.state === "war" ? "Make peace" : "Declare war",
                      )}
                    </button>
                  )}
                {f.slot !== undefined && pair.state === "peace" && (
                  <button
                    title={L.trade}
                    disabled={!canRoute(g, me, f.id)}
                    onClick={() =>
                      play((v) => setRoute(v, me, f.id, !pair.route))
                    }
                  >
                    {pair.route
                      ? labelText("Close route")
                      : labelText("Trade \u00b7 C9")}
                  </button>
                )}
              </div>
            ) : (
              <small>{L.closed}</small>
            )}
            {pair.route && f.slot !== undefined && (
              <>
                <p>{S.market}</p>
                <Market
                  g={g}
                  b={b}
                  i={f.slot}
                  trade={(key, buy) =>
                    play((v) => exchange(v, b, f.slot!, key, buy))
                  }
                />
              </>
            )}
            <h3>{L.history}</h3>
            <div className="memories">
              {pair.history
                .slice()
                .reverse()
                .map((e) => (
                  <div key={e.id}>
                    <span>
                      {L.turn} {e.turn}
                    </span>
                    <div>
                      <b>{L.events[e.type]}</b> /{" "}
                      {g.diplomacy.factions[e.actor].name}{" "}
                      {e.location !== undefined &&
                      g.nations[0].seen.includes(e.location)
                        ? "#" + e.location
                        : ""}
                      <small>
                        {dimensions
                          .filter((k) => e.effects[side]?.[k])
                          .map(
                            (k) =>
                              L[k] +
                              " " +
                              (e.effects[side][k]! > 0 ? "+" : "") +
                              e.effects[side][k],
                          )
                          .join(" / ")}
                      </small>
                    </div>
                    <small>
                      {g.turn >= e.expires
                        ? L.expired
                        : L.until + " " + e.expires}
                    </small>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
      {process.env.NODE_ENV === "development" && (
        <details>
          <summary>Diplomacy inspector</summary>
          <pre>
            {JSON.stringify(
              {
                settings,
                issues: diagnostics(g),
                capabilities: Object.fromEntries(
                  Object.keys(g.diplomacy.factions).map((id) => [
                    id,
                    [...capabilities(g, id)],
                  ]),
                ),
                ...g.diplomacy,
              },
              null,
              2,
            )}
          </pre>
        </details>
      )}
    </section>
  );
}
