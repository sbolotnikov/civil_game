import { useState } from "react";
import { spiritual, spiritualSetup } from "../engine/religion";
import { income, type Game } from "./engine";
import type { Book } from "./rules";
import type { World } from "../engine/model";
import D from "../../public/rules/religions.json";
import { destinations, candidate, recruit } from "./heritage";
import {
  enabled,
  adopt,
  dedicate,
  free,
  pantheon,
  limit,
  opportunity,
  prophet,
  foundFaith,
  identityFree,
  feast,
  majority,
  local,
  vacant,
  retention,
  reform,
  suggested,
  religiousGoal,
} from "./spirit";
import { known } from "./diplomacy";
type Rules = Game["spirit"]["rules"];
export function ReligionSettings({
  rules,
  set,
}: {
  rules: Rules;
  set: (rules: Rules) => void;
}) {
  return (
    <details>
      <summary>Religion and spiritual traditions</summary>
      <p>
        Limit 0 uses the world default. Set 1 to 4 to choose the maximum.
        Stability is measured in standard turns.
      </p>
      {(Object.keys(rules) as (keyof Rules)[]).map((k) => {
        const v = rules[k],
          schema = spiritual.shape[k].unwrap();
        const update = (value: unknown) =>
          set(spiritual.parse({ ...rules, [k]: value }));
        return (
          <label key={k}>
            {k}{" "}
            {"options" in schema ? (
              <select
                value={String(v)}
                onChange={(e) => update(e.target.value)}
              >
                {schema.options.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            ) : typeof v === "boolean" ? (
              <input
                type="checkbox"
                checked={v}
                onChange={(e) => update(e.target.checked)}
              />
            ) : (
              <input
                type="number"
                min={k === "limit" ? 0 : 1}
                max={k === "limit" ? 4 : 30}
                value={v}
                onChange={(e) =>
                  update(
                    k === "limit"
                      ? Math.min(4, Math.max(0, +e.target.value))
                      : Math.min(30, Math.max(1, +e.target.value)),
                  )
                }
              />
            )}
          </label>
        );
      })}
    </details>
  );
}
export function ReligionEditor({
  w,
  change,
}: {
  w: World;
  change: (s: World["religionSetup"]) => void;
}) {
  const [txt, set] = useState(
      JSON.stringify(
        w.religionSetup ?? {
          rules: { identities: "Scenario" },
          sacred: {},
          players: [
            {
              faith: 100,
              pantheon: "N14",
              religion: {
                name: "Morning Star",
                symbol: "*",
                founder: "F1",
                follower: "L1",
                worship: "Study houses",
                enhancement: "Living tradition",
              },
              followers: { 0: 1 },
              state: 0,
              pressure: { 0: 2 },
              units: [{ unit: "U16", alignment: 0 }],
            },
          ],
        },
        null,
        2,
      ),
    ),
    [error, report] = useState("");
  return (
    <details>
      <summary>Religious scenario</summary>
      <p>
        Use starting player order, beginning at 0. A founder's capital becomes
        the Holy City. Configure tolerance agreements under diplomacy.
      </p>
      <textarea
        rows={12}
        style={{ width: "100%" }}
        value={txt}
        onChange={(e) => set(e.target.value)}
      />
      <button
        onClick={() => {
          try {
            const setup = spiritualSetup.parse(JSON.parse(txt));
            for (const p of setup.players) {
              if (
                p.local +
                  Object.values(p.followers).reduce((a, x) => a + x, 0) >
                1
              )
                throw Error("Starting population is one");
              for (const u of p.units)
                if (
                  u.alignment !== undefined &&
                  !setup.players[u.alignment]?.religion
                )
                  throw Error("Unknown affiliation");
            }
            change(setup);
            report("Applied. Starting locations are checked on launch.");
          } catch (e) {
            report(String(e));
          }
        }}
      >
        Apply religion
      </button>
      <button
        onClick={() => {
          change(undefined);
          report("Cleared");
        }}
      >
        Clear
      </button>
      {error}
    </details>
  );
}
export function SpiritualLife({
  preferred,
  w,
  g,
  b,
  play,
  jump,
}: {
  w: World;
  g: Game;
  b: Book;
  play: (fn: (v: Game) => void) => void;
  jump: (j: number) => void;
  preferred?: string;
}) {
  const s = g.spirit,
    n = g.nations[0],
    faith = s.faiths[0],
    p = pantheon(n),
    x = prophet(g, 0, preferred) ?? prophet(g, 0),
    r = candidate(g, b, 0, "Prophet"),
    goal = religiousGoal(g, b, 0);
  const site =
    x &&
    destinations(g, b, 0, x.id).find((t) =>
      n.units.some((u) => u.person === x.id && u.at === t.j),
    );
  const [at, host] = useState(site?.c.at ?? n.cities[0]?.at),
    [d, set] = useState(() => faith ?? suggested(g, b, 0)),
    [message, report] = useState(""),
    [tab, open] = useState(site ? "Founding" : "Tradition");
  if (!enabled(g))
    return <p>Organized religion is disabled for this campaign.</p>;
  const act = (fn: (v: Game) => boolean) =>
    play((v) =>
      report(
        fn(v)
          ? "Order completed"
          : "Order unavailable. Check costs, cooldowns, beliefs and founding requirements.",
      ),
    );
  const available = Object.entries(s.faiths).filter(
    ([k]) =>
      !+k ||
      known(g, n.factionId, g.nations[+k].factionId) ||
      n.cities.some((c) => c.followers[k] > 0),
  );
  const choice = (kind: "founder" | "follower" | "worship" | "enhancement") => {
    const items =
      kind === "founder" || kind === "follower"
        ? b.items
            .filter(
              (x) =>
                x.kind === (kind === "founder" ? "Founder" : "Belief") &&
                !x.disabled,
            )
            .map((x) => [x.id, x.name + " / " + x.info])
        : Object.entries(D[kind]);
    return (
      <label key={kind}>
        {kind}{" "}
        <select
          value={d[kind]}
          onChange={(e) => set({ ...d, [kind]: e.target.value })}
        >
          {items
            .filter(([id]) => free(g, 0, id))
            .map(([id, label]) => (
              <option value={id} key={id}>
                {label}
              </option>
            ))}
        </select>
      </label>
    );
  };
  return (
    <details
      className="heritage spirit"
      open={preferred?.startsWith("Prophet")}
    >
      <summary>
        {faith?.name || "Organize your faith"} / {p ? b.by[p].name : "Pantheon"}{" "}
        / {Object.keys(s.faiths).length} of {limit(g)} religions
      </summary>
      {["Tradition", "Founding", "Communities", "World faiths"].map((k) => (
        <button
          key={k}
          className={tab === k ? "sel" : ""}
          onClick={() => {
            open(k);
            report("");
          }}
        >
          {k}
        </button>
      ))}
      <p role="status">{message}</p>
      {s.rules.automation && (
        <p>
          Automatic orders{" "}
          {["Pantheon", "Found"].map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={s.auto.includes(k)}
                onChange={() =>
                  play(
                    (v) =>
                      (v.spirit.auto = s.auto.includes(k)
                        ? s.auto.filter((a) => a !== k)
                        : [...s.auto, k]),
                  )
                }
              />
              {k}
            </label>
          ))}
        </p>
      )}
      {tab === "Tradition" && (
        <>
          <p>
            Research Spirituality for a Shaman. Pray to earn Faith or consecrate
            friendly ground. Research Pantheon and spend {D.pantheonCost} Faith
            to choose a lasting tradition. Then reach Organized Religion and
            recruit a Great Prophet in Founding.
          </p>
          {!s.rules.pantheons ? (
            "Pantheons disabled"
          ) : p ? (
            <h3>
              {b.by[p].name} / {b.by[p].info}
            </h3>
          ) : (
            <section>
              {b.items
                .filter(
                  (x) =>
                    x.kind === "Pantheon" && !x.disabled && free(g, 0, x.id),
                )
                .map((x) => (
                  <article key={x.id}>
                    <h3>{x.name}</h3>
                    <p>{x.info}</p>
                    <button
                      disabled={
                        !n.known.includes("R2") ||
                        !(n.points.Faith >= D.pantheonCost)
                      }
                      onClick={() => act((v) => dedicate(v, b, 0, x.id))}
                    >
                      Choose / {D.pantheonCost} Faith
                    </button>
                  </article>
                ))}
            </section>
          )}
        </>
      )}
      {tab === "Founding" && (
        <>
          {!faith ? (
            <>
              <h3>{x?.name || r.person?.name || "No remaining prophets"}</h3>
              {n.units.filter((u) => u.id === "U96").length > 1 && (
                <p>
                  Practice game / Founding with this Prophet retires the other
                  founders. Reload the practice file to try another.
                </p>
              )}
              <p>
                Faith {Math.floor(r.points)} / {r.cost}. Move the Prophet to an
                operational Religious District or sacred wonder in the chosen
                city.
              </p>
              {!opportunity(g, 0) && (
                <p>
                  Requires R3, a pantheon when enabled, and an available
                  founding slot. Scenario identities are fixed.
                </p>
              )}
              {!x && (
                <button
                  disabled={!r.eligible || !!r.missing}
                  onClick={() => act((v) => recruit(v, b, 0, r.person.id))}
                >
                  Recruit Great Prophet
                </button>
              )}
              <div>
                <label>
                  Holy City{" "}
                  <select value={at} onChange={(e) => host(+e.target.value)}>
                    {n.cities
                      .filter(
                        (c) =>
                          !Object.values(s.faiths).some(
                            (f) => f.holy === c.at,
                          ) &&
                          (!x || site?.c.at === c.at),
                      )
                      .map((c) => (
                        <option key={c.at} value={c.at}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </label>
                {s.rules.identities !== "Custom" && (
                  <select
                    aria-label="Religion identity"
                    value={D.identities.includes(d.name) ? d.name : ""}
                    onChange={(e) =>
                      set({
                        ...d,
                        name: e.target.value,
                        symbol:
                          D.symbols[D.identities.indexOf(e.target.value)] ||
                          "*",
                      })
                    }
                  >
                    <option disabled value="">
                      Choose identity
                    </option>
                    {D.identities
                      .filter((name) => identityFree(g, name))
                      .map((name) => (
                        <option key={name}>{name}</option>
                      ))}
                  </select>
                )}
                {s.rules.identities !== "Historical" && (
                  <input
                    aria-label="Custom religion"
                    value={d.name}
                    maxLength={48}
                    onChange={(e) => set({ ...d, name: e.target.value })}
                  />
                )}
                <input
                  aria-label="Religion symbol"
                  maxLength={6}
                  value={d.symbol}
                  onChange={(e) => set({ ...d, symbol: e.target.value })}
                />
              </div>
              {choice("founder")}
            </>
          ) : (
            <h3>
              {faith.symbol} {faith.name} / {b.by[faith.founder].name}
            </h3>
          )}
          {choice("follower")}
          {choice("worship")}
          {choice("enhancement")}
          <p>
            {faith
              ? "Reform after R8. Reforms have a 20-turn cooldown."
              : "Founding consumes the prophet once. Religious identity gives no fixed bonuses."}
          </p>
          {faith ? (
            <button
              disabled={
                !s.rules.reform ||
                !n.known.includes("R8") ||
                !(n.points.Faith >= D.reformCost)
              }
              onClick={() => act((v) => reform(v, b, 0, d))}
            >
              Reform / {D.reformCost} Faith
            </button>
          ) : (
            <button
              disabled={
                !site ||
                site.c.at !== at ||
                !identityFree(g, d.name) ||
                !opportunity(g, 0)
              }
              onClick={() => act((v) => foundFaith(w, v, b, 0, at, d, x?.id))}
            >
              Found religion
            </button>
          )}
        </>
      )}

      {tab === "Communities" && (
        <>
          {s.rules.state && (
            <label>
              State religion{" "}
              <select
                value={s.state[0] ?? -1}
                onChange={(e) => act((v) => adopt(v, 0, +e.target.value))}
              >
                <option value={-1}>No state religion</option>
                {available
                  .filter(
                    ([k]) =>
                      +k === 0 || n.cities.some((c) => c.followers[k] > 0),
                  )
                  .map(([k, f]) => (
                    <option key={k} value={k}>
                      {f.name}
                    </option>
                  ))}
              </select>
            </label>
          )}
          <label>
            Policy{" "}
            <select
              value={s.policies[0] || "Tolerance"}
              onChange={(e) =>
                play(
                  (v) =>
                    (v.spirit.policies[0] = e.target.value as
                      "Tolerance" | "Orthodoxy" | "Secular"),
                )
              }
            >
              <option value="Tolerance">
                Tolerance / Culture in mixed cities
              </option>
              <option value="Orthodoxy">
                Orthodoxy / state pressure and Faith
              </option>
              <option value="Secular">Secular / education and retention</option>
            </select>
          </label>
          <p>
            Changing state religion has a ten-turn cooldown. Demographics change
            through pressure and unit actions. A festival provides six turns of
            Culture, Happiness and Tourism.
          </p>
          <section>
            {g.nations.flatMap((o, i) =>
              o.cities
                .filter((c) => !i || n.seen.includes(c.at))
                .map((c) => {
                  const a = s.cities[c.at],
                    m = majority(c);
                  return (
                    <article key={c.at}>
                      <h3>
                        {c.name} / {c.pop}
                      </h3>
                      <p>
                        {m < 0 ? "No majority" : g.nations[m].religion} /
                        Retention {retention(g, c, i)}
                      </p>
                      {g.nations.map(
                        (r, k) =>
                          !!(c.followers[k] || a?.pressure[k]) && (
                            <div key={k}>
                              <small>
                                {r.symbol} {r.religion} / {c.followers[k] || 0}{" "}
                                followers
                              </small>
                              <progress
                                max={c.pop}
                                value={c.followers[k] || 0}
                              />
                              <small>
                                Pressure {(a?.pressure[k] || 0).toFixed(1)} /
                                Stored {(a?.carry[k] || 0).toFixed(1)}
                              </small>
                            </div>
                          ),
                      )}
                      <p>
                        Local {local(g, c)} / Unaffiliated{" "}
                        {vacant(c) - local(g, c)}
                      </p>
                      <small>
                        {i === 0 && (
                          <>
                            Faith +{income(w, g, b, n, c).y.Faith.toFixed(1)} /{" "}
                            {c.built
                              .filter(
                                (id) =>
                                  id === "D5" ||
                                  b.by[id]?.district === "Religious District",
                              )
                              .map((id) => b.by[id].name)
                              .join(", ") || "No religious buildings"}
                            <br />
                          </>
                        )}
                        {a?.shrine !== undefined && (
                          <>
                            Institution / {g.nations[a.shrine].religion}
                            <br />
                          </>
                        )}
                        {a?.festival >= g.turn && (
                          <>
                            Festival through turn {a.festival}
                            <br />
                          </>
                        )}
                        Outgoing pressure {(a?.outgoing || 0).toFixed(1)}
                        <br />
                        Pilgrims {a?.pilgrims || 0} / Tension {a?.tension || 0}{" "}
                        {a?.ward >= g.turn ? " / Guarded" : ""}
                      </small>
                      <button onClick={() => jump(c.at)}>Locate</button>
                      {!i && (
                        <button
                          disabled={
                            !(n.points.Faith >= D.festivalCost) ||
                            a?.festival >= g.turn
                          }
                          onClick={() =>
                            act((v) =>
                              feast(
                                v,
                                0,
                                v.nations[0].cities.find((x) => x.at === c.at)!,
                              ),
                            )
                          }
                        >
                          Festival / {D.festivalCost} Faith
                        </button>
                      )}
                    </article>
                  );
                }),
            )}
          </section>
        </>
      )}
      {tab === "World faiths" && (
        <>
          <h3>
            {s.rules.victory
              ? "Religious victory / " +
                goal.streak +
                " of " +
                goal.turns +
                " turns"
              : "Religious victory disabled"}
          </h3>
          <p>
            Found a religion and reach R7. Meet all surviving major
            civilizations and maintain more than half of each population,
            including your own.
          </p>
          <section>
            {goal.rows.map((r) => (
              <article key={r.j}>
                {r.visible ? (
                  <>
                    <h3>{g.nations[r.j].name}</h3>
                    <progress max={r.total} value={r.count} />
                    <p>
                      {r.count} / {r.total} followers /{" "}
                      {r.majority
                        ? "Majority"
                        : Math.floor(r.total / 2) +
                          1 -
                          r.count +
                          " more needed"}
                    </p>
                  </>
                ) : (
                  "Undiscovered rival"
                )}
              </article>
            ))}
          </section>
          <section>
            {available.map(([k, f]) => {
              const cities = g.nations.flatMap((o) => o.cities),
                holy = cities.find((c) => c.at === f.holy);
              return (
                <article key={k}>
                  <h3>
                    {f.symbol} {f.name}
                  </h3>
                  <p>
                    {g.nations[+k].name} / Turn {f.turn} /{" "}
                    {holy?.name || "Holy City lost"}
                  </p>
                  <small>
                    {cities.reduce((a, c) => a + (c.followers[k] || 0), 0)}{" "}
                    followers /{" "}
                    {cities.filter((c) => majority(c) === +k).length} majority
                    cities
                  </small>
                  <p>
                    {[
                      b.by[f.founder].name,
                      b.by[f.follower].name,
                      f.worship,
                      f.enhancement,
                    ].join(" / ")}
                  </p>
                  <button
                    onClick={() =>
                      play((v) => {
                        v.spirit.focus = +k;
                      })
                    }
                  >
                    {s.focus === +k
                      ? "Selected on faith map"
                      : "Select for faith map"}
                  </button>
                </article>
              );
            })}
          </section>
        </>
      )}
      {process.env.NODE_ENV === "development" && (
        <details>
          <summary>Religion inspector</summary>
          <pre>{JSON.stringify(s, null, 2)}</pre>
        </details>
      )}
    </details>
  );
}
