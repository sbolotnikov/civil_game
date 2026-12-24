import { earning } from "./freight";
import { useMemo, useState } from "react";
import type { City, Game } from "./engine";
import type { Book } from "./rules";
import type { World } from "../engine/model";
import { priorities, type Journey } from "../engine/commerce";
import {
  activeTrip,
  compatible,
  fleet,
  merchant,
  offer,
  establish,
  manage,
  cargoLimit,
  danger,
  automate,
} from "./tradeJourneys";
import { sources, slotsFor } from "./freight";
import { postKey } from "./transport";
import cfg from "../../public/rules/caravans.json";
import L from "../../public/locales/en/caravans.json";
type Props = {
  g: Game;
  b: Book;
  w: World;
  play: (fn: (v: Game) => void) => void;
  selected: number;
  focus: (at: number) => void;
  go: (tab: string) => void;
};
const name = (g: Game, j: number) =>
  g.nations.flatMap((n) => n.cities).find((c) => c.at === j)?.name || "#" + j;
function manifest(g: Game, r: Journey) {
  const d = g.commerce.deals.find((d) => d.id === r.contract);
  return d ? (
    <span>
      #{d.id} {g.nations[d.terms.from].name} &rarr; {g.nations[d.terms.to].name}{" "}
      / {d.terms.qty} {d.terms.key} / {d.terms.gold} gold / {d.delivered} of{" "}
      {d.terms.count} every {d.terms.interval} turns / {d.state}{" "}
      {r.shipment ? " / In transit #" + r.shipment : ""}
    </span>
  ) : (
    L.goods
  );
}
function benefits(
  p: Pick<Journey, "gold" | "partnerGold" | "food" | "production">,
) {
  return (
    <span>
      {p.gold} gold at origin &middot; {p.food} food, {p.production} production{" "}
      {p.partnerGold ? "at origin" : "at destination"}
      {p.partnerGold ? " / partner +" + p.partnerGold + " gold" : ""}
    </span>
  );
}
export function CityCommerce({ g, b, c }: { g: Game; b: Book; c: City }) {
  const parts = sources(g.nations[0], g, b).filter((x) => x.at === c.at),
    list = g.commerce.journeys.filter(
      (r) => activeTrip(r) && (r.origin === c.at || r.end === c.at),
    );
  return (
    <details className="convoy">
      <summary>
        {c.name} / Trade &middot; {parts.reduce((s, x) => s + x.count, 0)} local
        slots &middot; {list.length} routes
      </summary>
      <p>{parts.map((x) => x.name + " +" + x.count).join(", ") || L.noLocal}</p>
      {list.map((r) => (
        <p key={r.id}>
          {name(g, r.origin)} &rarr; {name(g, r.end)} / {r.status} {r.reason} /{" "}
          {manifest(g, r)} {earning(g, b, r) ? benefits(r) : null}
        </p>
      ))}
    </details>
  );
}
export function Caravans({ g, w, b, play, selected, focus, go }: Props) {
  const n = g.nations[0],
    units = n.units.map((u, j) => ({ u, j })).filter((x) => merchant(x.u)),
    list = fleet(g, 0),
    cap = slotsFor(n, g, b);
  const [idx, pick] = useState(selected),
    [type, setType] = useState("All"),
    [end, choose] = useState(-1),
    [contract, bind] = useState(0),
    [safe, avoid] = useState(false),
    [renew, repeat] = useState(true);
  const item =
      units.find((x) => x.j === idx) ||
      units.find((x) => !x.u.caravan) ||
      units[0],
    u = item?.u;
  const targets = g.nations
    .flatMap((o, k) =>
      o.cities
        .filter((c) => c.at !== u?.at && (!k || n.seen.includes(c.at)))
        .map((c) => ({
          c,
          k,
          o,
          kind: k ? (o.minor ? "Independent" : "International") : "Domestic",
        })),
    )
    .filter((t) => type === "All" || type === t.kind);
  const dest = targets.find((t) => t.c.at === end) || targets[0],
    from = n.cities.find((c) => c.at === u?.at),
    to = dest?.c,
    k = dest?.k;
  const p = useMemo(
    () =>
      u && !u.caravan && from && to
        ? offer(w, g, b, 0, u, k, to, safe)
        : undefined,
    [w, g, b, u, k, from, to, safe],
  );
  const deals = u
    ? g.commerce.deals.filter((d) => compatible(g, 0, k, u, d))
    : [];
  const cargo = deals.find((d) => d.id === contract);
  const stats = (foreign: boolean) =>
    list
      .filter((r) => !!r.partner === foreign && earning(g, b, r))
      .reduce((v, r) => v + r.gold, 0);
  return (
    <section className="convoy">
      <h2>{L.title}</h2>
      <div className="fleet-stats">
        {[
          [L.assigned, list.length + " / " + cap],
          [L.free, Math.max(0, cap - list.length)],
          [L.idle, units.filter((t) => !t.u.caravan).length],
          [L.domestic, stats(false)],
          [L.foreign, stats(true)],
          [L.interrupted, list.filter((r) => r.reason).length],
        ].map(([label, v]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <details>
        <summary>{L.sources}</summary>
        {sources(n, g, b).map((x, j) => (
          <p key={j}>
            {x.at >= 0 ? name(g, x.at) + " / " : ""}
            {x.name} +{x.count}
          </p>
        ))}
      </details>
      <article>
        <h3>{L.establish}</h3>
        {!item ? (
          <p>{L.none}</p>
        ) : (
          <>
            <label>
              Trader / origin
              <select
                value={item.j}
                onChange={(e) => {
                  pick(+e.target.value);
                  choose(-1);
                  bind(0);
                }}
              >
                {units.map(({ u, j }) => (
                  <option key={j} value={j}>
                    {b.by[u.id].name} {j + 1} / {name(g, u.at)}{" "}
                    {u.caravan ? " / #" + u.caravan : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Automation
              <select
                value={u.priority}
                onChange={(e) => {
                  const pref = priorities.find((x) => x === e.target.value)!;
                  play((v) => {
                    const x = v.nations[0].units[item.j];
                    x.priority = pref;
                    if (!x.caravan) automate(w, v, b, 0, x);
                  });
                }}
              >
                {priorities.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {u.caravan ? (
              <p>Assigned to #{u.caravan}. Recall to change destination.</p>
            ) : !from ? (
              <p>
                {L.home}{" "}
                <button onClick={() => focus(u.at)}>Locate Trader</button>
              </p>
            ) : (
              <>
                <label>
                  Type
                  <select
                    value={type}
                    onChange={(e) => {
                      setType(e.target.value);
                      bind(0);
                    }}
                  >
                    {["All", "Domestic", "International", "Independent"].map(
                      (x) => (
                        <option key={x}>{x}</option>
                      ),
                    )}
                  </select>
                </label>
                <label>
                  Destination
                  <select
                    value={to?.at ?? -1}
                    onChange={(e) => {
                      choose(+e.target.value);
                      bind(0);
                    }}
                  >
                    {targets.map((t) => (
                      <option key={t.c.at} value={t.c.at}>
                        {t.c.name} / {t.o.name} / {t.o.minor?.school || t.kind}
                      </option>
                    ))}
                  </select>
                </label>
                {!p ? (
                  <p>{L.explore}</p>
                ) : (
                  <>
                    <label>
                      Cargo / {cargoLimit(u)} units
                      <select
                        value={cargo?.id || 0}
                        onChange={(e) => bind(+e.target.value)}
                      >
                        <option value={0}>{L.goods}</option>
                        {deals.map((d) => (
                          <option key={d.id} value={d.id}>
                            #{d.id} {d.terms.to ? "Export" : "Import"}{" "}
                            {d.terms.qty} {d.terms.key} / {d.terms.gold} gold /{" "}
                            {d.state}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="lineup">
                      <button
                        className={!safe ? "sel" : ""}
                        onClick={() => avoid(false)}
                      >
                        Fastest
                      </button>
                      <button
                        className={safe ? "sel" : ""}
                        onClick={() => avoid(true)}
                      >
                        Avoid danger
                      </button>
                      <label>
                        <input
                          type="checkbox"
                          checked={renew}
                          onChange={(e) => repeat(e.target.checked)}
                        />{" "}
                        Repeat
                      </label>
                    </div>
                    {p.reason ? (
                      <p className="warn">{p.reason}</p>
                    ) : (
                      <>
                        <h4>
                          {from.name} &rarr; {to.name}
                        </h4>
                        <p>
                          {p.path.length - 1} hexes / {p.eta} turns /{" "}
                          {danger(p.risk)} / {Math.round(p.eff * 100)}%
                          efficiency
                        </p>
                        <p>
                          {p.roads} road / {p.rail} rail / {p.sea} sea /{" "}
                          {p.cost.toFixed(1)} of {p.range} range
                        </p>
                        <p>
                          {benefits(p)} per turn. +{cfg.deliveryGold} gold on
                          arrival.
                        </p>
                      </>
                    )}
                    <button
                      disabled={!!p.reason}
                      onClick={() =>
                        play((v) =>
                          establish(
                            w,
                            v,
                            b,
                            0,
                            v.nations[0].units[item.j],
                            k,
                            to.at,
                            cargo?.id,
                            safe,
                            renew,
                          ),
                        )
                      }
                    >
                      {L.confirm}
                    </button>{" "}
                    <button onClick={() => go("Map")}>Cancel</button>
                  </>
                )}
              </>
            )}
          </>
        )}
      </article>
      <h3>Active routes</h3>
      {list.map((r) => {
        const unit = n.units.find((x) => x.caravan === r.id);
        return (
          <article key={r.id}>
            <h3>
              #{r.id} / {name(g, r.origin)} &rarr; {name(g, r.end)}
            </h3>
            <p>
              {r.partner
                ? g.nations[r.partner].minor
                  ? "Independent"
                  : "International"
                : "Domestic"}{" "}
              / {r.status} / {r.back ? "Homebound" : "Outbound"} /{" "}
              {unit && b.by[unit.id].name} at #{unit?.at} /{" "}
              {r.eta || "Next leg"}{" "}
              {r.eta ? (r.eta === 1 ? "turn" : "turns") : ""} / {danger(r.risk)}
            </p>
            {r.reason && <p className="warn">{r.reason}</p>}
            {unit && (
              <div className="voyage-track">
                <span
                  style={{
                    width:
                      (100 * Math.max(0, r.path.indexOf(unit.at))) /
                        Math.max(1, r.path.length - 1) +
                      "%",
                  }}
                />
              </div>
            )}
            <p>
              {Math.max(0, r.path.length - 1)} hexes / {Math.round(r.eff * 100)}
              % efficiency / {r.trips} visits / Last arrival {r.last || "none"}
            </p>
            <p>Projected per turn / {benefits(r)}</p>
            <p>{manifest(g, r)}</p>
            <div className="lineup">
              <button onClick={() => unit && focus(unit.at)}>
                View on map
              </button>
              {(
                [
                  r.status === "Suspended" ? "Resume" : "Suspend",
                  "Renew",
                  "Recall",
                ] as const
              ).map((action) => (
                <button
                  key={action}
                  disabled={!!g.winner || (r.recall && action === "Recall")}
                  onClick={() => play((v) => manage(v, 0, r.id, action))}
                >
                  {action === "Renew"
                    ? r.renew
                      ? "Stop after return"
                      : "Repeat"
                    : action === "Recall"
                      ? unit?.at === r.origin
                        ? "Cancel route"
                        : "Return to origin"
                      : action}
                </button>
              ))}
            </div>
          </article>
        );
      })}
      <h3>Trading posts</h3>
      <p>
        {g.nations
          .flatMap((o) =>
            o.cities
              .filter((c) => g.commerce.posts[postKey(0, c.at)])
              .map(
                (c) =>
                  c.name +
                  " (" +
                  g.commerce.posts[postKey(0, c.at)] +
                  "/" +
                  cfg.postsAfter +
                  ")",
              ),
          )
          .join(", ") ||
          "Complete " + cfg.postsAfter + " visits to establish a post."}
      </p>
      <h3>Agreements and cargo</h3>
      <p>{L.contract}</p>
      {g.commerce.deals
        .filter((d) => !d.terms.from || !d.terms.to)
        .slice(-12)
        .reverse()
        .map((d) => (
          <p key={d.id}>
            #{d.id} {d.terms.from ? "Import" : "Export"} / {d.terms.qty}{" "}
            {d.terms.key} / {d.terms.gold} gold / {d.state} {d.reason} /{" "}
            {d.delivered} of {d.terms.count}{" "}
            {g.commerce.cargo.some(
              (s) => s.contract === d.id && s.state === "Moving",
            )
              ? " / In transit"
              : ""}
          </p>
        ))}
      <button onClick={() => go("Resources")}>Manage contracts</button>{" "}
      <button onClick={() => go("World")}>Commercial access</button>
    </section>
  );
}
