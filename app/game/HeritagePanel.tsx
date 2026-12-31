import { known } from "./diplomacy";
import { GameIcon } from "./GameIcon";
import heritageRules from "../../public/rules/heritage.json";
import pack from "./unitPack.json";
import { useState } from "react";
import { opening, options } from "../engine/heritage";
import type { World } from "../engine/model";
import { price, income, era, type Game } from "./engine";
import type { Book } from "./rules";
import {
  roles,
  people,
  candidate,
  activate,
  capacity,
  gallery,
  moveWork,
  artPartners,
  artPrice,
  artQuote,
  offerArt,
  returnsFor,
  genre,
  destinations,
  travel,
  remainingWorks,
  relics,
  institutionsFor,
  operational,
  profile,
  progress,
  curate,
  recruit,
  venues,
  theme,
  collection,
  exchange,
  project,
  connection,
  field,
} from "./heritage";
type H = Game["heritage"];
export function CultureSettings({
  rules,
  set,
}: {
  rules: H["rules"];
  set: (r: H["rules"]) => void;
}) {
  return (
    <details>
      <summary>Culture and Great People</summary>
      {(Object.keys(rules) as (keyof typeof rules)[])
        .filter((k) => k !== "patronage")
        .map((k) => {
          const v = rules[k],
            schema = options.shape[k].unwrap();
          const update = (value: unknown) =>
            set(options.parse({ ...rules, [k]: value }));
          return (
            <label key={k}>
              {k}{" "}
              {"options" in schema ? (
                <select
                  value={String(v)}
                  onChange={(e) => update(e.target.value)}
                >
                  {schema.options.map((s) => (
                    <option key={s}>{s}</option>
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
                  min={1}
                  max={30}
                  value={v}
                  onChange={(e) =>
                    update(Math.max(1, Math.min(30, +e.target.value)))
                  }
                />
              )}
            </label>
          );
        })}
    </details>
  );
}
export function CultureEditor({
  w,
  change,
}: {
  w: World;
  change: (s: World["heritageSetup"]) => void;
}) {
  const [raw, edit] = useState(
      JSON.stringify(
        w.heritageSetup ?? {
          sites: [],
          parks: [],
          exclude: [],
          players: [
            {
              points: { Writer: 40 },
              people: ["Writer0"],
              display: { "Writer0-2": "B13" },
              culture: 10,
              tourism: 5,
              influence: { "1": 25 },
            },
          ],
        },
        null,
        2,
      ),
    ),
    [msg, say] = useState("");
  return (
    <details>
      <summary>Heritage scenario</summary>
      <p>
        Players follow starting order. Set sites and parks by tile number. Use
        the diplomacy editor for cultural agreements. See
        public/rules/heritage.json for IDs.
      </p>
      <textarea
        rows={12}
        style={{ width: "100%" }}
        value={raw}
        onChange={(e) => edit(e.target.value)}
      />
      <button
        onClick={() => {
          try {
            const s = opening.parse(JSON.parse(raw));
            if ([...s.sites, ...s.parks].some((j) => !w.tiles[j]))
              throw Error("Unknown tile");
            const ids = s.players.flatMap((x) => x.people);
            if (
              new Set(ids).size !== ids.length ||
              ids.some(
                (id) =>
                  !people.some((x) => x.id === id) || s.exclude.includes(id),
              )
            )
              throw Error("Invalid or repeated person");
            change(s);
            say("Applied. Capital placements are checked at launch.");
          } catch (e) {
            say(String(e));
          }
        }}
      >
        Apply heritage
      </button>
      <button
        onClick={() => {
          change(undefined);
          say("Cleared");
        }}
      >
        Clear
      </button>
      {msg}
    </details>
  );
}
const fmt = (x: number) => Number(x.toFixed(1));
function Icon({ role }: { role: string }) {
  const id = heritageRules.units[role as keyof typeof heritageRules.units];
  if (role === "Diplomat" || role === "Explorer")
    return (
      <GameIcon
        width={52}
        height={52}
        alt=""
        src={"/Heritage/Great" + role + ".svg"}
      />
    );
  if (id?.startsWith("U9"))
    return (
      <GameIcon
        alt=""
        width={52}
        height={52}
        src={"/game/Unit/Unit_pack/" + pack[id as keyof typeof pack]}
      />
    );
  return (
    <img alt="" width={52} height={52} src={"/Heritage/" + role + ".svg"} />
  );
}
export function Heritage({
  worksOnly = false,
  w,
  g,
  b,
  play,
  jump,
  focus,
}: {
  w: World;
  g: Game;
  b: Book;
  play: (fn: (v: Game) => void) => void;
  jump: (j: number) => void;
  worksOnly?: boolean;
  focus: (index: number) => void;
}) {
  const n = g.nations[0],
    h = g.heritage,
    p = profile(g, 0),
    goal = progress(g, b, 0);
  const [tab, open] = useState(worksOnly ? "Gallery" : "Great People"),
    [priority, prioritize] = useState("Culture"),
    [filter, filterBy] = useState(""),
    [partner, visit] = useState(-1),
    [msg, say] = useState("");
  const mine = Object.entries(h.works).filter(
    ([, x]) => (x.guest ?? x.owner) === 0,
  );
  const rivals = g.nations.flatMap((o, j) =>
    j &&
    o.cities.length &&
    g.diplomacy.factions[o.factionId] &&
    goal.rows.some((r) => r.j === j && r.visible)
      ? [j]
      : [],
  );
  const act = (fn: (v: Game) => boolean) =>
    play((v) =>
      say(
        fn(v)
          ? "Done"
          : "Unavailable. Check the target, diplomatic access and free slots.",
      ),
    );
  return (
    <div className="heritage">
      <header>
        <Icon role="Museum" />
        <div>
          <strong>
            {Object.keys(h.hall).length} global recruits / {mine.length} works
            here / {fmt(p.visitors)} Tourism last turn
          </strong>
          <p>
            Domestic culture {fmt(p.domestic)} / Visitor income +
            {fmt(p.revenue)} gold / Legacy renown {fmt(n.renown)}
          </p>
        </div>
      </header>
      {!worksOnly &&
        [
          "Great People",
          "Hall of Fame",
          "Museums",
          "Gallery",
          "Fieldwork",
          "Tourism",
        ].map((k) => (
          <button
            key={k}
            className={k === tab ? "sel" : ""}
            onClick={() => {
              open(k);
              say("");
            }}
          >
            {k}
          </button>
        ))}
      {process.env.NODE_ENV === "development" && (
        <details>
          <summary>Culture inspector</summary>
          <pre>{JSON.stringify(h, null, 2)}</pre>
        </details>
      )}
      <p role="status">{msg}</p>
      {tab === "Great People" && (
        <>
          <label>
            Cultural policy{" "}
            <select
              value={h.policy}
              onChange={(e) =>
                play((v) => (v.heritage.policy = e.target.value))
              }
            >
              <option value="Patronage">Patronage / +10% points</option>
              <option value="Travel">Travel / +2 Tourism per city</option>
              <option value="Education">Education / +3 Culture per city</option>
            </select>
          </label>
          {h.rules.automation && (
            <>
              {" "}
              Automatic orders{" "}
              {["Activate", "Curate"].map((k) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    checked={h.auto.includes(k)}
                    onChange={() =>
                      play(
                        (v) =>
                          (v.heritage.auto = h.auto.includes(k)
                            ? h.auto.filter((x) => x !== k)
                            : [...h.auto, k]),
                      )
                    }
                  />
                  {k}
                </label>
              ))}
            </>
          )}
          <p>
            Recruit now or receive your unit automatically at turn resolution.
            Highest progress wins ties, then rotating turn order. Move to a gold
            hex to activate.
          </p>
          <p>
            Religions / {capacity(g).founded} founded / {capacity(g).reserved}{" "}
            reserved / {capacity(g).remaining} free.{" "}
            {!capacity(g).remaining &&
              "All founding slots are taken or reserved."}
          </p>
          <section>
            {roles.map((role) => {
              const r = candidate(g, b, 0, role),
                x = r.person,
                rate = p.rates[role] || 0;
              return (
                <article key={role}>
                  <Icon role={role} />
                  <small>
                    {role}{" "}
                    {role === "General"
                      ? "/ Battle victories"
                      : role === "Prophet"
                        ? "/ Faith treasury"
                        : "/ +" + fmt(rate) + " per turn"}
                  </small>
                  <h3>{x?.name || "Pool complete"}</h3>
                  {x && (
                    <>
                      <small>
                        {x.origin} / {b.balance.eras[x.era]}{" "}
                        {!r.eligible &&
                          (role === "Prophet"
                            ? " / Founding unavailable"
                            : " / Requires " + b.balance.eras[x.era])}
                      </small>
                      <p>
                        {x.effect}{" "}
                        {x.works.length > 0 && " / " + x.works.join(" / ")}
                        <br />
                        {role === "General"
                          ? "Leadership / support nearby land troops"
                          : institutionsFor(role)
                              .map((k) => b.by[k]?.name)
                              .join(", ")}
                      </p>
                      <progress value={r.points} max={r.cost} />
                      <p>
                        {fmt(r.points)} / {r.cost}{" "}
                        {role === "Prophet"
                          ? "Faith"
                          : role === "General"
                            ? "Leadership"
                            : "points"}{" "}
                        {rate > 0 && r.missing > 0
                          ? " / " + Math.ceil(r.missing / rate) + " turns"
                          : ""}
                      </p>
                      <small>
                        {rivals
                          .map(
                            (j) =>
                              g.nations[j].name +
                              " " +
                              fmt(candidate(g, b, j, role).points),
                          )
                          .join(" / ")}
                      </small>
                      {(role === "Prophet" ? r.available : [x]).map((y) => (
                        <button
                          key={y.id}
                          disabled={!r.eligible || !!r.missing}
                          onClick={() => act((v) => recruit(v, b, 0, y.id))}
                        >
                          Recruit {y.name}
                        </button>
                      ))}
                    </>
                  )}
                </article>
              );
            })}
          </section>
        </>
      )}
      {tab === "Hall of Fame" && (
        <>
          <label>
            Find a Great Person{" "}
            <input
              type="search"
              placeholder="Name, role or work"
              value={filter}
              onChange={(e) => filterBy(e.currentTarget.value)}
            />
          </label>{" "}
          <p>Select Locate to give orders on the map.</p>
          <section>
            {Object.entries(h.hall).map(([id, a]) => {
              const x = people.find((x) => x.id === id)!;
              if (
                ![x.role, x.name, ...x.works]
                  .join(" ")
                  .toLowerCase()
                  .includes(filter.trim().toLowerCase())
              )
                return null;
              return (
                <article key={id}>
                  <Icon role={x.role} />
                  <small>
                    {a.owner && !rivals.includes(a.owner)
                      ? "Unknown civilization"
                      : g.nations[a.owner].name}{" "}
                    / Turn {a.turn}
                  </small>
                  <h3>{x.name}</h3>
                  <strong>Great {x.role}</strong>
                  <p>{x.bio}</p>
                  <small>
                    {x.origin} / {b.balance.eras[x.era]}
                  </small>
                  <p>{x.effect}</p>
                  {!a.owner && !!a.left && (
                    <button
                      onClick={() =>
                        focus(n.units.findIndex((u) => u.person === id))
                      }
                    >
                      Locate / {a.left} left
                    </button>
                  )}
                  {!a.left && "Retired"}
                  {!a.owner &&
                    a.history.map((s, i) => <small key={i}>{s}</small>)}
                </article>
              );
            })}
          </section>
        </>
      )}
      {tab === "Museums" && (
        <>
          <button onClick={() => play((v) => curate(v, 0, b))}>
            Arrange all collections
          </button>
          <p>
            Use Gallery to move works. Fill matching slots for +4 Culture and +6
            Tourism from a themed collection.
          </p>
          <section>
            {n.cities.map((c) => (
              <article key={c.at}>
                <Icon role="Museum" />
                <h3>{c.name}</h3>
                {venues(n, c, true).map((s) => {
                  const items = collection(g, c, s.id);
                  return (
                    <div key={s.id}>
                      <strong>
                        {b.by[s.id].name} / {s.type} {items.length}/{s.capacity}
                      </strong>
                      <small>
                        {!operational(g, b, n, c, s.id)
                          ? "Offline"
                          : theme(items, s.capacity) ||
                            "Fill with one creator, era or nation, or all different nations"}
                      </small>
                      {items.map((x) => (
                        <p key={x.title}>{x.title}</p>
                      ))}
                    </div>
                  );
                })}
                {h.rules.preservation && (
                  <button
                    disabled={h.protected.includes(c.at) || n.gold < 80}
                    onClick={() => act((v) => project(v, 0, c.at, false))}
                  >
                    {h.protected.includes(c.at)
                      ? "Protected"
                      : "Preserve / 80 gold"}
                  </button>
                )}
                <button
                  disabled={n.gold < 80 || p.festival >= g.turn}
                  onClick={() => act((v) => project(v, 0, c.at, true))}
                >
                  Festival / 80 gold
                </button>
                <small>
                  Preserve for +2 Culture and +3 Tourism. Festivals double these
                  bonuses across the empire for eight turns.
                </small>
              </article>
            ))}
          </section>
        </>
      )}

      {tab === "Gallery" &&
        (() => {
          const { totals, options, mine: keys } = gallery(w, g, b);
          const moves = Object.fromEntries(keys.map((k) => [k, options(k)]));
          const all = Object.values(moves).flat();
          const best = all
            .filter((m) =>
              priority === "Culture"
                ? m.culture > 0 || (m.culture === 0 && m.visitors > 0)
                : m.visitors > 0 || (m.visitors === 0 && m.culture > 0),
            )
            .sort((a, b) =>
              priority === "Culture"
                ? b.culture - a.culture || b.visitors - a.visitors
                : b.visitors - a.visitors || b.culture - a.culture,
            )[0];
          const signed = (v: number) => (v > 0 ? "+" : "") + v;
          const delta = (m: typeof best) =>
            signed(m.culture) +
            " Culture / " +
            signed(m.tourism) +
            " Tourism / " +
            signed(m.visitors) +
            " visitors";
          const partners = artPartners(g);
          return (
            <>
              <article>
                <h3>
                  On display / {totals.culture} Culture / {totals.tourism}{" "}
                  Tourism / ~{totals.visitors.toFixed(1)} visitors
                </h3>
                <p>
                  Base yields per turn including themes. Visitor estimates
                  account for connections and era. Fill a venue with works from
                  one era, creator or nation, or all different nations for a
                  theme.
                </p>
                <label>
                  Prioritize{" "}
                  <select
                    value={priority}
                    onChange={(e) => prioritize(e.target.value)}
                  >
                    <option>Culture</option>
                    <option>Tourism</option>
                  </select>
                </label>
                {best ? (
                  <>
                    <p>
                      {h.works[best.key].title} &rarr; {best.name}
                    </p>
                    <strong>{delta(best)}</strong>{" "}
                    <button onClick={() => act((v) => moveWork(v, b, best))}>
                      Apply suggested move
                    </button>
                  </>
                ) : (
                  <p>
                    {mine.length
                      ? "No single move or swap improves this priority."
                      : "Create works with Great People or acquire them through trade."}
                  </p>
                )}
                {h.auto.includes("Curate") && (
                  <p>Moving a work turns off automatic curation.</p>
                )}
              </article>
              <p>
                Trade with civilizations at peace without an embargo. Loans
                require a cultural agreement and last ten turns.
              </p>
              <label>
                Exchange partner{" "}
                <select
                  value={partners.includes(partner) ? partner : -1}
                  onChange={(e) => visit(+e.target.value)}
                >
                  <option value={-1}>
                    {partners.length
                      ? "Choose civilization"
                      : "No eligible civilizations"}
                  </option>
                  {partners.map((i) => (
                    <option key={i} value={i}>
                      {g.nations[i].name}
                    </option>
                  ))}
                </select>
              </label>
              {partners.includes(partner) && (
                <ArtMarket key={partner} {...{ g, b, act }} j={partner} />
              )}

              <section>
                {mine.map(([key, x]) => (
                  <article key={key}>
                    <Icon role={x.role} />
                    <small>
                      {people.find((a) => a.id === x.creator)?.name ||
                        x.creator}{" "}
                      / {b.balance.eras[x.era]}
                    </small>
                    <h3>{x.title}</h3>
                    {relics
                      .filter((r) => r.title === x.title)
                      .map((r) => (
                        <p key={r.title}>
                          {r.note}{" "}
                          <a href={r.source} target="_blank" rel="noreferrer">
                            Collection reference
                          </a>
                        </p>
                      ))}
                    <small>
                      {genre(x)} / {returnsFor(x)[0]} Culture /{" "}
                      {returnsFor(x)[1] + (x.guest !== undefined ? 4 : 0)}{" "}
                      Tourism / {returnsFor(x)[2] || 0} Faith per turn on
                      display
                    </small>
                    <small>
                      {g.nations[x.origin].name} / Turn {x.turn}{" "}
                      {x.guest !== undefined && " / Borrowed until " + x.until}
                    </small>
                    <small>
                      {x.city === undefined
                        ? "Storage"
                        : n.cities.find((c) => c.at === x.city)?.name +
                          " / " +
                          b.by[x.building!]?.name}
                    </small>
                    <select
                      aria-label={"Place " + x.title}
                      value=""
                      disabled={!moves[key].length}
                      onChange={(e) => {
                        const move = moves[key][+e.target.value];
                        if (move) act((v) => moveWork(v, b, move));
                      }}
                    >
                      <option value="" disabled>
                        {moves[key].length
                          ? "Move or swap..."
                          : "No compatible venue"}
                      </option>
                      {moves[key].map((m, i) => (
                        <option key={i} value={i}>
                          {m.name} / {delta(m)}
                        </option>
                      ))}
                    </select>

                    {partners.includes(partner) && x.guest === undefined && (
                      <>
                        {h.rules.exhibitions && (
                          <button
                            onClick={() =>
                              act((v) =>
                                exchange(v, 0, partner, key, "loan", b),
                              )
                            }
                          >
                            Lend
                          </button>
                        )}
                        {h.rules.trading && (
                          <>
                            {x.origin === partner && (
                              <button
                                onClick={() =>
                                  act((v) =>
                                    exchange(v, 0, partner, key, "return", b),
                                  )
                                }
                              >
                                Return to origin
                              </button>
                            )}
                          </>
                        )}
                      </>
                    )}
                    <details>
                      <summary>Provenance</summary>
                      {x.history.map((s, i) => (
                        <p key={i}>{s}</p>
                      ))}
                    </details>
                  </article>
                ))}
              </section>
              {Object.values(h.works)
                .filter((x) => x.owner === 0 && x.guest !== undefined)
                .map((x) => (
                  <p key={x.title}>
                    {x.title} on loan until turn {x.until}
                  </p>
                ))}
            </>
          );
        })()}
      {tab === "Fieldwork" && (
        <>
          <p>
            Enable Heritage in map layers. Take an Archaeologist to a marked
            site. Foreign sites require a cultural agreement and open borders.
            Naturalists can protect an unimproved forest or natural wonder in
            your territory.
          </p>
          <section>
            {n.seen.flatMap((j) => {
              const park = field(w, g, n, j, true),
                site =
                  h.rules.archaeology !== "Disabled" &&
                  h.sites[j] &&
                  !h.sites[j].dug;
              return site || park || h.parks.includes(j)
                ? [
                    <article key={j}>
                      <Icon role={site ? "Artifact" : "Park"} />
                      <h3>
                        {w.tiles[j].terrain} #{j}
                      </h3>
                      {site && (
                        <p>
                          {field(w, g, n, j)
                            ? "Excavation available"
                            : "Access required"}
                        </p>
                      )}
                      {park && "Park candidate"}
                      {h.parks.includes(j) && "National park"}
                      <button onClick={() => jump(j)}>Locate</button>
                    </article>,
                  ]
                : [];
            })}
          </section>
        </>
      )}
      {tab === "Tourism" && (
        <>
          <h3>
            {h.rules.victory
              ? "Cultural victory / " +
                goal.streak +
                " of " +
                goal.turns +
                " consecutive turns"
              : "Victory disabled"}
          </h3>
          <p>
            {era(b, n) >= 4 ? "Renaissance reached" : "Reach the Renaissance"} /{" "}
            {goal.infrastructure
              ? "Infrastructure ready"
              : "Build a cultural district, harbor, airport, nature reserve or transport hub"}{" "}
            / Reach 100% in every surviving major civilization.
          </p>
          <section>
            {goal.rows.map((r) => (
              <article key={r.j}>
                {r.visible ? (
                  <>
                    <h3>
                      {g.nations[r.j].name} / {r.percent}%
                    </h3>
                    <progress value={r.percent} max={100} />
                    <p>
                      {fmt(r.total)} / {fmt(r.resistance)} resistance
                    </p>
                    <strong>
                      +{fmt(r.rate)} per turn / x{fmt(r.mult)}
                    </strong>
                    <p>
                      {!r.mult
                        ? "Travel blocked"
                        : (r.border
                            ? "Open borders +25%"
                            : "Seek open borders") +
                          " / " +
                          (r.route ? "Trade +25%" : "Connect trade") +
                          " / " +
                          (r.treaty ? "Exchange +50%" : "Negotiate culture")}
                    </p>
                  </>
                ) : (
                  "Undiscovered rival"
                )}
              </article>
            ))}
          </section>
          <h3>Tourism sources</h3>
          <section>
            {n.cities.map((c) => {
              const { y, land, sources } = income(w, g, b, n, c);
              return (
                <article key={c.at}>
                  <Icon role="Park" />
                  <h3>{c.name}</h3>
                  <p>
                    {fmt(y.Tourism)} base /{" "}
                    {Math.round(connection(g, land, c) * 100)}% access /{" "}
                    {Math.round((0.5 + era(b, n) * 0.12) * 100)}% era
                  </p>
                  {sources
                    .filter((s) => s.m.key === "Tourism")
                    .map((s, i) => (
                      <small key={i}>
                        {s.name} {s.m.op}
                        {s.m.value}
                      </small>
                    ))}
                  <p>Improve roads, ports and transport to attract visitors.</p>
                </article>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}

export function PersonOrders({
  g,
  b,
  w,
  ui,
  play,
  found,
  center,
}: {
  g: Game;
  b: Book;
  w: World;
  ui: number;
  play: (fn: (v: Game) => void) => void;
  found: () => void;
  center: (at: number) => void;
}) {
  const u = g.nations[0].units[ui],
    x = people.find((x) => x.id === u.person),
    [message, say] = useState("");
  if (!x) return null;
  const sites = destinations(g, b, 0, x.id, w),
    titles = remainingWorks(g, x),
    piece = { role: x.role, title: titles[0] || "" };
  return (
    <section
      style={{
        borderLeft: "3px solid #ecc374",
        padding: "0.6rem",
        background: "#172d35",
      }}
    >
      <strong style={{ color: "#ffe39e" }}>&#9733; {x.name}</strong>
      <p>
        Great {x.role} / {b.balance.eras[x.era]} /{" "}
        {x.role === "General" ? "Active command" : u.charges + " left"}
      </p>
      <p>
        {x.effect} {titles.length > 0 && " / " + titles.join(" / ")}
      </p>
      {titles.length === 1 && x.role !== "Scientist" && (
        <small>
          {genre(piece)} / {returnsFor(piece)[0]} Culture /{" "}
          {returnsFor(piece)[1]} Tourism / {returnsFor(piece)[2] || 0} Faith
        </small>
      )}
      {x.role === "General" ? (
        <p>
          Move with an escort. Nearby troops receive command automatically. An
          exposed General can be captured.
        </p>
      ) : !sites.length ? (
        <p>
          {x.role === "Engineer"
            ? "Start construction of a building, district or wonder in an owned city, then use the Engineer at its center."
            : x.role === "Admiral"
              ? "Deploy naval forces. "
              : piece.title
                ? "Free a compatible slot. "
                : ""}
          {x.role !== "Engineer" && "Build or repair "}
          {x.role !== "Engineer" &&
            institutionsFor(x.role)
              .map((k) => b.by[k]?.name)
              .join(", ")}
          .
        </p>
      ) : (
        sites.map(({ c, k, j, title }) => (
          <button
            className="project"
            key={c.at + k + title}
            disabled={u.at !== j && !u.mp}
            onClick={() => {
              say("");
              if (j === u.at && x.role === "Prophet") return found();
              play((v) => {
                const actor = v.nations[0].units[ui];
                if (j === u.at) {
                  if (!activate(w, v, b, 0, x.id, c.at, k, title))
                    say("Check project eligibility or naval readiness.");
                } else if (travel(w, v, b, 0, actor, [j])) center(actor.at);
                else say("No open route to this destination.");
              });
            }}
          >
            {u.at !== j
              ? "Move toward"
              : x.role === "Prophet"
                ? "Found religion"
                : x.role === "Musician"
                  ? "Compose"
                  : piece.title && x.role !== "Scientist"
                    ? "Create work"
                    : "Activate"}{" "}
            {title && (
              <strong>
                {title} / {genre({ role: x.role, title })} /{" "}
                {returnsFor({ role: x.role, title })[0]} Culture /{" "}
                {returnsFor({ role: x.role, title })[1]} Tourism /{" "}
                {returnsFor({ role: x.role, title })[2] || 0} Faith
              </strong>
            )}{" "}
            / {c.name} / {b.by[k]?.name ?? "City Center"} #{j}{" "}
            {x.role === "Engineer" && (
              <strong>
                {b.by[c.queue[0]].name} +
                {Math.min(
                  100,
                  price(w, g, b, g.nations[0], b.by[c.queue[0]]) - c.work,
                )}{" "}
                production
              </strong>
            )}
          </button>
        ))
      )}
      <small role="status">{message}</small>
    </section>
  );
}

export function ArtMarket({
  g,
  b,
  j,
  act,
}: {
  g: Game;
  b: Book;
  j: number;
  act: (fn: (v: Game) => boolean) => void;
}) {
  const [selected, set] = useState<string[]>([]);
  const [bid, change] = useState<number>(),
    [response, respond] = useState("");
  const works = g.heritage.works;
  const side = (i: number) => selected.filter((k) => works[k]?.owner === i);
  const give = side(0),
    take = side(j),
    { gold, error, counter } = artQuote(g, j, give, take, b, bid);
  return (
    <article>
      <h3>Trade Great Works</h3>
      <p>
        Choose works on either side. Both museums need suitable open slots.
        Offers can be refused. Loans must return first.
      </p>
      <section>
        {[0, j].map((i) => {
          const list = Object.entries(works).filter(
            ([, x]) => x.owner === i && x.guest === undefined,
          );
          return (
            <div key={i}>
              <strong>
                {i ? "Receive from " : "Offer from "}
                {g.nations[i].name} / {Math.floor(g.nations[i].gold)} gold
              </strong>
              {!list.length && <p>No available works</p>}
              {list.map(([k, x]) => (
                <label key={k} style={{ display: "block", padding: "5px 0" }}>
                  <input
                    type="checkbox"
                    checked={selected.includes(k)}
                    onChange={(e) => {
                      change(undefined);
                      respond("");
                      set(
                        e.target.checked
                          ? [...selected, k]
                          : selected.filter((a) => a !== k),
                      );
                    }}
                  />{" "}
                  {x.title} / {artPrice(x)} base Gold
                  <small>
                    {people.find((p) => p.id === x.creator)?.name ?? x.creator}{" "}
                    / Origin{" "}
                    {known(
                      g,
                      g.nations[0].factionId,
                      g.nations[x.origin]?.factionId,
                    )
                      ? g.nations[x.origin].name
                      : "Unknown"}
                  </small>
                  <small>
                    {genre(x)} / {returnsFor(x)[0]} Culture / {returnsFor(x)[1]}{" "}
                    Tourism /{" "}
                    {x.city === undefined
                      ? "Storage"
                      : g.nations[i].cities.find((c) => c.at === x.city)?.name}
                  </small>
                </label>
              ))}
            </div>
          );
        })}
      </section>
      <strong>
        Give {give.length} / Receive {take.length} /{" "}
        {gold < 0 ? "Pay " : "Collect "}
        {Math.abs(gold)} gold
      </strong>
      <label>
        Gold adjustment (positive to collect, negative to pay){" "}
        <input
          type="number"
          step="1"
          min="-1000000"
          max="1000000"
          value={bid ?? gold}
          onChange={(e) => {
            change(Number(e.target.value));
            respond("");
          }}
        />
      </label>
      <p role="status">
        {response ||
          error ||
          (g.diplomacy.factions[g.nations[j].factionId].controller === "ai"
            ? g.nations[j].name + " accepts these terms."
            : "Requires the receiving player\u0027s approval.")}
      </p>
      {counter !== undefined && (
        <button
          onClick={() => {
            change(counter);
            respond("");
          }}
        >
          Use counteroffer / {counter < 0 ? "Pay" : "Collect"}{" "}
          {Math.abs(counter)} Gold
        </button>
      )}
      <button
        disabled={!!error}
        onClick={() => {
          act((v) => {
            const ok = offerArt(v, b, 0, j, give, take, gold);
            if (!ok) {
              respond(
                "Offer unavailable. Check pending offers, ownership and storage.",
              );
              return false;
            }
            respond(
              g.diplomacy.factions[g.nations[j].factionId].controller === "ai"
                ? "Trade completed. Works placed in compatible venues."
                : "Offer sent.",
            );
            change(undefined);
            set([]);
            return true;
          });
        }}
      >
        Confirm trade
      </button>
      <button
        onClick={() => {
          change(undefined);
          respond("");
          set([]);
        }}
      >
        Clear offer
      </button>
    </article>
  );
}
