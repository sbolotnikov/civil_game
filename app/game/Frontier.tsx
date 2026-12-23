import { GameIcon } from "./GameIcon";
import { partnership } from "./cooperation";
import { useState } from "react";
import { keys, type Frontier } from "../engine/frontier";
import { type World } from "../engine/model";
import { type Game, type Nation, territory, era } from "./engine";
import { known, relation, attitude } from "./diplomacy";
import {
  actions,
  deal,
  tier,
  growthCheck,
  factionOf,
  type Deal,
} from "./communities";
import { discovered } from "./progression";
import { military } from "./battle";
import type { Book } from "./rules";
import R from "../../public/rules/frontier.json";
import L from "../../public/locales/en/diplomacy.json";
export function FrontierSettings({
  value,
  onChange,
}: {
  value: Frontier;
  onChange: (f: Frontier) => void;
}) {
  const lists = {
    density: keys(R.landPerCamp),
    aggression: keys(R.aggression),
    evolution: keys(R.pace),
    development: ["Limited", "Standard", "Advanced"],
    independence: keys(R.integration),
  };
  return (
    <details className="frontierSettings">
      <summary>Independent factions / {value.density} density</summary>
      <div className="lineup">
        {keys(lists).map((k) => (
          <label key={k}>
            {k}
            <select
              value={value[k]}
              onChange={(e) => onChange({ ...value, [k]: e.target.value })}
            >
              {lists[k].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ))}
        {(["maximum", "mature"] as const).map((k) => (
          <label key={k}>
            {k === "maximum" ? "Active limit" : "City-state limit"}
            <input
              type="number"
              min="0"
              max="24"
              value={value[k]}
              onChange={(e) =>
                onChange({
                  ...value,
                  [k]: Math.min(24, Math.max(0, Math.floor(+e.target.value))),
                })
              }
            />
          </label>
        ))}
      </div>
      <div className="lineup">
        {(
          [
            "late",
            "relocation",
            "mercenaries",
            "integration",
            "liberation",
          ] as const
        ).map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={value[k]}
              onChange={(e) => onChange({ ...value, [k]: e.target.checked })}
            />
            {k === "late" ? "Late spawning" : k}
          </label>
        ))}
      </div>
      <small>
        Disabled density skips all communities. Disabled evolution keeps their
        current stages. Editor sites count toward both limits.
      </small>
    </details>
  );
}
export function visual(g: Game, b: Book, o: Nation) {
  const c = o.cities[0],
    f = factionOf(g, o),
    m = o.minor!;
  return {
    src: R.art[f.stage],
    emblem: f.stage >= 3 ? "/game/District/" + R.icons[m.school] + ".svg" : "",
    size: Math.min(
      1.75,
      1.22 +
        f.stage * 0.08 +
        c.pop * 0.012 +
        era(b, o) * 0.01 +
        c.built.length * 0.005,
    ),
    damage: c.hp < 50,
  };
}
const labels: Record<Deal, string> = {
  tribute: "Pay tribute / " + R.tribute + " gold / " + R.duration + " turns",
  gift: "Gift " + R.gift + " gold",
  aid: "Development aid / " + R.aid + " gold",
  protect: "Defend for " + R.protection + " turns",
  quest: "Fulfil request",
  hire: "Hire permanently / " + R.hire + " gold",
  integrate: "Agree to integration",
  liberate: "Restore independence",
};
type Props = {
  w: World;
  g: Game;
  b: Book;
  play: (fn: (v: Game) => void) => void;
};
export function CommunityCard({ w, g, b, o, play }: { o: Nation } & Props) {
  const n = g.nations[0],
    id = n.factionId,
    m = o.minor!,
    f = factionOf(g, o),
    r = relation(g, id, f.id);
  if (!r || !m) return null;
  const c = o.cities[0],
    seen = new Set(n.seen),
    local = c && seen.has(c.at),
    q = m.request;
  const resources = c
    ? [
        ...new Set(
          territory(w, g, c)
            .filter((j) => seen.has(j) && discovered(b, n, w.tiles[j].resource))
            .map((j) => w.tiles[j].resource),
        ),
      ]
    : [];
  const visible = o.units.filter((u) => seen.has(u.at) && military(b.by[u.id]));
  const options = actions(g, b, n, o);
  return (
    <article className="community" style={{ borderLeftColor: f.color }}>
      <img alt="" src={R.art[f.stage]} />
      <strong style={{ color: f.color }}>
        {f.flag} {f.name}
      </strong>
      <small>
        {R.stages[f.stage].name} / {m.type} / {L[f.status]}
      </small>
      <p>
        {tier(g, n, o)} / {L[attitude(r, f.id)]} / Influence{" "}
        {r.views[f.id].influence}
      </p>
      {c && (
        <>
          <small>
            {local ? "Population " + c.pop + " / " : ""}
            {visible.length} visible defenders{" "}
            {visible.map((u) => b.by[u.id].name).join(", ")}
          </small>
          {f.stage >= 3 && (
            <p>
              <GameIcon
                accent={f.color}
                className="crest"
                alt=""
                src={visual(g, b, o).emblem}
              />
              {m.school} /{" "}
              {f.stage === 4
                ? R.abilities[m.school][0] +
                  " +" +
                  R.abilities[m.school][2] +
                  " " +
                  R.abilities[m.school][1]
                : "Independent city"}
            </p>
          )}
          {f.stage === 4 && (
            <small>
              Capital benefit / {partnership(g, n, o) * 100}% of this yield.
              Partners receive half, preferred partners receive all.
              Nonexclusive.
            </small>
          )}
          {local && f.stage < 4 && (
            <>
              <progress max={R.stages[f.stage].turns} value={m.progress} />
              <small>
                {g.frontier.evolution === "Disabled"
                  ? "Evolution disabled"
                  : "Next / " +
                    R.stages[f.stage + 1].name +
                    " / requires population " +
                    R.stages[f.stage].pop}
              </small>
            </>
          )}
          {resources.length > 0 && (
            <p>Known deposits / {resources.join(", ")}</p>
          )}
          {q && q.expires > g.turn && !q.completed && (
            <p>
              Request / {q.amount || ""} {q.kind} by turn {q.expires} / +22
              influence
            </p>
          )}
          {m.tribute[id] > g.turn && (
            <small>Tribute until turn {m.tribute[id]}</small>
          )}
          {m.protection[id] > g.turn && (
            <small>Defense pledge until turn {m.protection[id]}</small>
          )}
        </>
      )}
      <div className="lineup">
        {options.map((k) => (
          <button
            key={k}
            onClick={() => {
              if (
                (["integrate", "liberate", "protect"].includes(k) ||
                  (k === "quest" && q?.kind === "Protection")) &&
                !confirm(
                  k === "protect" || k === "quest"
                    ? "Join wars against known aggressors for " +
                        R.protection +
                        " turns?"
                    : labels[k] + "?",
                )
              )
                return;
              play((v) => deal(v, b, v.nations[0], v.nations[f.slot!], k));
            }}
          >
            {labels[k]}
            {k === "hire"
              ? " / " +
                b.by[
                  o.units.find(
                    (u) => b.by[u.id].domain === "Land" && military(b.by[u.id]),
                  )!.id
                ].name
              : ""}
          </button>
        ))}
      </div>
      <details>
        <summary>Known history</summary>
        {f.history.map((e, i) => (
          <small key={i}>
            Turn {e.turn} / {L[e.kind]} /{" "}
            {L[e.status as keyof typeof L] as string}
          </small>
        ))}
        {r.history
          .filter((e) => e.context.action)
          .map((e) => (
            <small key={e.id}>
              Turn {e.turn} / {e.context.action}
            </small>
          ))}
      </details>
    </article>
  );
}
export function Communities(props: Props) {
  const { g, b } = props,
    [filter, change] = useState("All");
  const list = g.nations.filter(
    (o) => o.minor && known(g, g.nations[0].factionId, o.factionId),
  );
  if (
    !g.frontier.maximum ||
    (g.frontier.density === "Disabled" && !list.length)
  )
    return null;
  return (
    <section className="frontierList">
      <h2>Independent factions</h2>
      {list.length ? (
        <>
          <div className="lineup">
            {["All", "City-states", "Requests", "Partners", "Hostile"].map(
              (x) => (
                <button
                  key={x}
                  className={x === filter ? "sel" : ""}
                  onClick={() => change(x)}
                >
                  {x}
                </button>
              ),
            )}
          </div>
          <div className="communityGrid">
            {list
              .filter((o) => {
                const q = o.minor!.request,
                  t = tier(g, g.nations[0], o);
                return (
                  filter === "All" ||
                  (filter === "Requests" &&
                    q &&
                    !q.completed &&
                    q.expires > g.turn) ||
                  (filter === "City-states" && factionOf(g, o).stage === 4) ||
                  (filter === "Partners" &&
                    t.toLowerCase().includes("partner")) ||
                  filter === t
                );
              })
              .map((o) => (
                <CommunityCard key={o.factionId} {...props} o={o} />
              ))}
          </div>
        </>
      ) : (
        <small>Explore to meet independent communities.</small>
      )}
      {process.env.NODE_ENV === "development" && (
        <details>
          <summary>Minor-faction inspector</summary>
          {g.nations
            .filter((n) => n.minor)
            .map((n) => (
              <details key={n.factionId}>
                <summary>
                  {n.name} / {n.cities.length ? growthCheck(g, n) : "Inactive"}
                </summary>
                <pre>
                  {JSON.stringify(
                    {
                      faction: factionOf(g, n),
                      development: n.minor,
                      treasury: n.gold,
                      stock: n.stock,
                      ledger: n.ledger,
                      cities: n.cities,
                      forces: n.units,
                      technology: n.known,
                      orders: n.queue.map((id) => b.by[id].name),
                      contacts: Object.values(g.diplomacy.pairs).filter((r) =>
                        [r.a, r.b].includes(n.factionId),
                      ),
                    },
                    null,
                    2,
                  )}
                </pre>
              </details>
            ))}
        </details>
      )}
    </section>
  );
}
