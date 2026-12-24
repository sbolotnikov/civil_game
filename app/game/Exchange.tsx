import {
  merchant,
  cargoLimit,
  establish,
  offer,
  reasonFor,
} from "./tradeJourneys";
import { useMemo, useState } from "react";
import type { Game } from "./engine";
import type { Book } from "./rules";
import type { World } from "../engine/model";
import {
  tradeRules,
  type TradeRules,
  type Order,
  type Supplies,
  type Contract,
} from "../engine/commerce";
import { commodities, commodity } from "../engine/commodities";
import {
  reviseTrade,
  assessOffer,
  check,
  proposeTrade,
  respondTrade,
  routeFor,
  termsCost,
  value,
} from "./commerce";
import { known, canRoute, setRoute } from "./diplomacy";
import { assignLane, authorized } from "./freight";
import { discovered } from "./progression";
import { held } from "./market";
const limit = (s: string, max = 500, min = 0) =>
  Math.min(max, Math.max(min, Math.floor(+s || 0)));
export function TradeSettings({
  rules,
  set,
}: {
  rules: TradeRules;
  set: (v: TradeRules) => void;
}) {
  return (
    <details>
      <summary>Trade and logistics</summary>
      <div className="lineup">
        {Object.entries(rules).map(([k, v]) => (
          <label key={k}>
            {(
              {
                activity: "Trade activity",
                volatility: "Market volatility",
                contracts: "Recurring contracts",
                disruption: "Hostile disruption",
                international: "International trade",
                victory: "Economic victory",
                reserves: "Strategic reserves",
                blockades: "Naval blockades",
              } as Record<string, string>
            )[k] ?? k[0].toUpperCase() + k.slice(1)}{" "}
            {typeof v === "boolean" ? (
              <input
                type="checkbox"
                checked={v}
                onChange={(e) => set({ ...rules, [k]: e.target.checked })}
              />
            ) : (
              <select
                value={v}
                onChange={(e) => set({ ...rules, [k]: e.target.value })}
              >
                {(k === "logistics"
                  ? tradeRules.shape.logistics.unwrap().options
                  : k === "activity"
                    ? tradeRules.shape.activity.unwrap().options
                    : tradeRules.shape.volatility.unwrap().options
                ).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            )}
          </label>
        ))}
      </div>
      <small>
        Simplified waives freight fees. Standard charges by distance. Advanced
        tracks shipments over multiple turns and requires third-party transit
        rights.
      </small>
    </details>
  );
}
export function StockEditor({
  rows,
  change,
}: {
  rows: Supplies;
  change: (rows: Supplies) => void;
}) {
  return (
    <details>
      <summary>Starting stockpiles</summary>
      <p>
        Match the starting diplomacy slots. Each quantity must fit the resource
        storage limit.
      </p>
      {rows.map((r, i) => (
        <fieldset key={i}>
          <select
            aria-label="Starting resource"
            value={r.key}
            onChange={(e) =>
              change(
                rows.map((x) => (x === r ? { ...x, key: e.target.value } : x)),
              )
            }
          >
            {[...commodities.keys()].sort().map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          {(["slot", "stock", "reserve"] as const).map((k) => (
            <label key={k}>
              {k}
              <input
                type="number"
                min={k === "slot" ? 1 : 0}
                max={k === "slot" ? 28 : 500}
                value={r[k] + Number(k === "slot")}
                onChange={(e) =>
                  change(
                    rows.map((x) =>
                      x === r
                        ? {
                            ...x,
                            [k]:
                              k === "slot"
                                ? limit(e.target.value, 28, 1) - 1
                                : limit(e.target.value),
                          }
                        : x,
                    ),
                  )
                }
              />
            </label>
          ))}
          <button onClick={() => change(rows.filter((x) => x !== r))}>
            Remove stock
          </button>
        </fieldset>
      ))}
      <button
        onClick={() =>
          change([...rows, { slot: 0, key: "Iron", stock: 3, reserve: 1 }])
        }
      >
        Add stockpile
      </button>
    </details>
  );
}
type Props = {
  w: World;
  g: Game;
  b: Book;
  play: (fn: (g: Game) => void) => void;
};
const number = (
  label: string,
  v: number,
  set: (v: number) => void,
  max = 50,
  min = 0,
) => (
  <label>
    {label}
    <input
      type="number"
      min={min}
      max={max}
      value={v}
      onChange={(e) => set(limit(e.target.value, max, min))}
    />
  </label>
);
function Deal({
  g,
  w,
  b,
  play,
  d,
  copy,
}: Props & { d: Contract; copy: (x: Order) => void }) {
  const x = d.terms,
    [interval, adjust] = useState(x.interval),
    [gold, change] = useState(x.gold),
    s = g.commerce.cargo.find(
      (t) => t.contract === d.id && t.state === "Moving",
    );
  const respond = (action: "Accept" | "Cancel" | "Reject" | "Counter") =>
    play((v) => {
      if (respondTrade(w, v, b, d.id, 0, action, gold) && action === "Counter")
        assessOffer(
          w,
          v,
          b,
          v.commerce.deals.find((t) => t.id === d.id)!,
        );
    });
  const l = g.commerce.routes.find((t) => t.id === "0-" + (x.from || x.to)),
    cost = l && termsCost(g, x, l),
    why = d.state === "Offered" ? check(g, b, x, l) : "";
  return (
    <article className="bill">
      <strong>
        #{d.id} / {g.nations[x.from].name} to {g.nations[x.to].name} / {d.state}
      </strong>
      <p>
        {x.qty} {x.key} for {x.gold} gold{" "}
        {x.swap && " + " + x.units + " " + x.swap} / {d.delivered} of {x.count}{" "}
        delivered {x.count > 1 && " / every " + x.interval + " turns"}
      </p>
      <small>
        {s
          ? "In transit / #" + s.id + " due turn " + s.eta
          : d.state === "Offered"
            ? "Reply before turn " + d.deadline
            : d.state === "Active" || d.state === "Delayed"
              ? "Next dispatch / " + d.next
              : ""}{" "}
        {d.reason}{" "}
        {cost && " / Freight " + cost.fee + " / Import duty " + cost.tariff}
      </small>
      {d.state === "Offered" && d.author !== 0 ? (
        <div className="lineup">
          <button disabled={!!why} onClick={() => respond("Accept")}>
            Accept trade
          </button>
          <button onClick={() => respond("Reject")}>Decline</button>
          {d.counters < 2 && (
            <>
              {number("New gold price", gold, change, 50000)}
              <button onClick={() => respond("Counter")}>Counter</button>
            </>
          )}
          {why}
        </div>
      ) : !s && ["Active", "Delayed", "Offered"].includes(d.state) ? (
        <button onClick={() => respond("Cancel")}>Cancel contract</button>
      ) : null}
      {!s && ["Active", "Delayed"].includes(d.state) && (
        <details>
          <summary>Renegotiate remaining deliveries</summary>
          {number("Revised price", gold, change, 50000)}
          {number("New interval", interval, adjust, 20, 1)}
          <button
            onClick={() =>
              play((v) => reviseTrade(w, v, b, d.id, 0, gold, interval))
            }
          >
            Request revision
          </button>
          <small>{d.history.at(-1)}</small>
        </details>
      )}
      {!s && <button onClick={() => copy(x)}>Use terms in market</button>}
      <details>
        <summary>Delivery journal</summary>
        {d.history.map((h, i) => (
          <small key={i}>{h}</small>
        ))}
      </details>
    </article>
  );
}
export function Exchange(props: Props) {
  const { g, w, b, play } = props,
    m = g.commerce,
    n = g.nations[0],
    own = m.stats[0];
  const [chosen, pick] = useState(-1),
    [key, select] = useState(""),
    [buy, direction] = useState(true),
    [qty, amount] = useState(1),
    [gold, price] = useState(-1),
    [swap, barter] = useState(""),
    [units, owe] = useState(1),
    [count, times] = useState(1),
    [interval, every] = useState(3),
    [first, start] = useState(-1),
    [last, end] = useState(-1),
    [message, notice] = useState(""),
    [market, open] = useState(false);
  const [origin, home] = useState(-1),
    [destination, away] = useState(-1);
  const contacts = g.nations
    .map((o, i) => i)
    .filter(
      (i) =>
        i &&
        g.nations[i].cities.length &&
        known(g, n.factionId, g.nations[i].factionId),
    );
  const partners = contacts.filter((i) => authorized(g, 0, i)),
    i = contacts.includes(chosen) ? chosen : (partners[0] ?? contacts[0]),
    o = g.nations[i];
  const lane = useMemo(() => o && routeFor(w, g, b, 0, i), [w, g, b, i, o]);
  const keys = [...commodities.keys()]
      .filter((k) => discovered(b, n, k))
      .sort(),
    k = keys.includes(key) ? key : keys[0];
  const source = buy ? o : n,
    quote = k ? value(g, b, n, k) : 0;
  const [carrierIndex, selectCarrier] = useState(-1);
  const x: Order = {
    from: buy ? i : 0,
    to: buy ? 0 : i,
    key: k,
    qty,
    swap: swap === k ? "" : swap,
    units: swap && swap !== k ? units : 0,
    gold:
      gold < 0
        ? Math.max(
            0,
            quote * qty -
              (swap && swap !== k ? value(g, b, n, swap) * units : 0),
          )
        : gold,
    count,
    interval,
  };
  const cost = lane && termsCost(g, x, lane),
    selectedCarrier = n.units[carrierIndex],
    portCity =
      o?.cities.find(
        (c) => c.at === (lane?.a === i ? lane.start : lane?.end),
      ) || o?.cities[0],
    carrierReason =
      carrierIndex < 0
        ? ""
        : !selectedCarrier || !portCity
          ? "Choose a carrier"
          : x.swap
            ? "Barter requires regular freight"
            : x.qty > cargoLimit(selectedCarrier)
              ? "Exceeds caravan capacity"
              : reasonFor(g, b, 0, selectedCarrier, i, portCity) ||
                offer(w, g, b, 0, selectedCarrier, i, portCity).reason,
    why = !k
      ? "Discover a commodity first"
      : carrierReason || check(g, b, x, lane);
  const deals = m.deals.filter((d) => !d.terms.from || !d.terms.to).reverse(),
    live = deals.filter((d) =>
      ["Offered", "Active", "Delayed"].includes(d.state),
    );
  function copy(t: Order) {
    open(true);
    pick(t.from || t.to);
    direction(!!t.from);
    select(t.key);
    amount(t.qty);
    price(t.gold);
    barter(t.swap);
    owe(t.units || 1);
    times(t.count);
    every(t.interval);
    notice("Terms copied. Review the price and delivery schedule.");
  }
  const a = n.cities.find((c) => c.at === first) ?? n.cities[0],
    z = o?.cities.find((c) => c.at === last) ?? o?.cities[0];
  const incoming = m.cargo.filter(
    (s) =>
      s.state === "Moving" &&
      deals.some((d) => s.contract === d.id && d.terms.to === 0),
  );
  return (
    <section className="exchange">
      <div className="tradeHead">
        <div>
          <small>TRADE OFFICE</small>
          <h3>International market</h3>
        </div>
        {[
          ["Export gold", own?.sold],
          ["Import spend", own?.bought],
          ["Transport", own?.freight],
          ["Duties", own?.tax],
          ["In transit", incoming.length],
        ].map(([label, num]) => (
          <div key={label}>
            <small>{label}</small>
            <strong>{num ?? 0}</strong>
          </div>
        ))}
      </div>
      <details open={market} onToggle={(e) => open(e.currentTarget.open)}>
        <summary>Market and new contract / {partners.length} connected</summary>
        {!m.rules.international ? (
          <p>International trade disabled</p>
        ) : !o ? (
          <p>Meet another civilization to trade.</p>
        ) : (
          <>
            <div className="lineup">
              <label>
                Trading partner
                <select
                  value={i}
                  onChange={(e) => {
                    pick(+e.target.value);
                    end(-1);
                    notice("");
                  }}
                >
                  {contacts.map((j) => (
                    <option key={j} value={j}>
                      {g.nations[j].name}
                      {partners.includes(j) ? " / connected" : ""}
                    </option>
                  ))}
                </select>
              </label>
              {!lane ? (
                <button
                  disabled={!canRoute(g, n.factionId, o.factionId)}
                  onClick={() =>
                    play((v) => setRoute(v, n.factionId, o.factionId, true))
                  }
                >
                  Open route
                </button>
              ) : (
                <span>
                  {lane.mode} / {Math.max(0, lane.path.length - 1)} hexes /{" "}
                  {lane.capacity - lane.used} capacity /{" "}
                  {lane.delay ? lane.delay + " turns" : "Immediate"}{" "}
                  {lane.blocked}
                </span>
              )}
            </div>
            {!lane && (
              <p>
                Routes require peaceful contact, available capacity and trade
                knowledge (C9).
              </p>
            )}
            {lane && a && z && (
              <div className="lineup">
                <label>
                  Home city
                  <select value={a.at} onChange={(e) => start(+e.target.value)}>
                    {n.cities.map((c) => (
                      <option key={c.at} value={c.at}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Partner city
                  <select value={z.at} onChange={(e) => end(+e.target.value)}>
                    {o.cities
                      .filter((c) => n.seen.includes(c.at) || c === o.cities[0])
                      .map((c) => (
                        <option key={c.at} value={c.at}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  onClick={() =>
                    play((v) =>
                      notice(
                        assignLane(w, v, b, 0, i, a.at, z.at)
                          ? "Route assigned"
                          : "Wait for shipments to arrive",
                      ),
                    )
                  }
                >
                  Assign cities
                </button>
              </div>
            )}
            <div className="goodsList">
              {keys.map((t) => (
                <button
                  key={t}
                  aria-pressed={k === t}
                  onClick={() => {
                    select(t);
                    price(-1);
                    notice("");
                  }}
                >
                  <img src={commodity(t)!.icon} alt="" />
                  <span>
                    {t}
                    <small>
                      {value(g, b, n, t)} gold /{" "}
                      {buy
                        ? lane &&
                          discovered(b, o, t) &&
                          (o.stock[t] ?? 0) > held(g, b, o, t)
                          ? "Available"
                          : "No offer"
                        : Math.max(0, (n.stock[t] ?? 0) - held(g, b, n, t)) +
                          " free"}
                    </small>
                  </span>
                </button>
              ))}
            </div>
            {k && (
              <>
                <div className="lineup">
                  <label>
                    Direction
                    <select
                      value={buy ? "Buy" : "Sell"}
                      onChange={(e) => {
                        direction(e.target.value === "Buy");
                        price(-1);
                      }}
                    >
                      <option>Buy</option>
                      <option>Sell</option>
                    </select>
                  </label>
                  {number(k + " per delivery", qty, amount, 50, 1)}
                  <label>
                    Barter resource
                    <select
                      value={x.swap}
                      onChange={(e) => {
                        barter(e.target.value);
                        price(-1);
                      }}
                    >
                      <option value="">Gold only</option>
                      {keys
                        .filter((t) => t !== k)
                        .map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                    </select>
                  </label>
                  {x.swap && number("Barter units", units, owe, 50, 1)}
                  {number("Gold per delivery", x.gold, price, 50000)}
                  {m.rules.contracts && (
                    <>
                      {number("Deliveries", count, times, 50, 1)}
                      {count > 1 && number("Interval", interval, every, 20, 1)}
                    </>
                  )}
                </div>
                <p>
                  {source.name} sends {qty} {k}. {buy ? n.name : o.name} pays{" "}
                  {x.gold} gold {x.swap && " and " + units + " " + x.swap}.{" "}
                  {cost &&
                    "Buyer pays " +
                      cost.fee +
                      " freight. Seller pays " +
                      cost.tariff +
                      " import duty."}
                </p>
                <label>
                  Delivery
                  <select
                    value={carrierIndex}
                    onChange={(e) => selectCarrier(+e.target.value)}
                  >
                    <option value={-1}>Regular freight</option>
                    {n.units.map((u, j) =>
                      merchant(u) && !u.caravan ? (
                        <option key={j} value={j}>
                          {b.by[u.id].name} {j + 1} /{" "}
                          {n.cities.find((c) => c.at === u.at)?.name ||
                            "Outside city"}{" "}
                          to {portCity?.name} / {cargoLimit(u)} units
                        </option>
                      ) : null,
                    )}
                  </select>
                </label>
                <button
                  className="primary"
                  disabled={!!why}
                  onClick={() =>
                    play((v) => {
                      const d = proposeTrade(w, v, b, 0, x);
                      if (d && carrierIndex >= 0) {
                        if (
                          !establish(
                            w,
                            v,
                            b,
                            0,
                            v.nations[0].units[carrierIndex],
                            i,
                            portCity.at,
                            d.id,
                          )
                        ) {
                          d.state = "Cancelled";
                          notice("Carrier unavailable");
                          return;
                        }
                        selectCarrier(-1);
                      }
                      if (d) assessOffer(w, v, b, d);
                      notice(
                        d
                          ? "#" + d.id + " / " + d.state
                          : "Resolve the previous offer first",
                      );
                    })
                  }
                >
                  Offer trade
                </button>{" "}
                {why}{" "}
                {why === "No accessible path"
                  ? "Check Sailing, transit rights and port access."
                  : ""}{" "}
                {message}
              </>
            )}
          </>
        )}
      </details>
      <details open={live.length > 0}>
        <summary>Contracts and shipments / {live.length} open</summary>
        {live.map((d) => (
          <Deal {...props} key={d.id + "-" + d.counters} d={d} copy={copy} />
        ))}
        <details>
          <summary>Closed contracts</summary>
          {deals
            .filter((d) => !live.includes(d))
            .map((d) => (
              <Deal {...props} key={d.id} d={d} copy={copy} />
            ))}
        </details>
      </details>
      <details>
        <summary>Routes, dependencies and economic standing</summary>
        {n.cities.length > 1 && (
          <div className="lineup">
            {[origin, destination].map((val, index) => (
              <label key={index}>
                {index ? "Domestic destination" : "Domestic origin"}
                <select
                  value={val}
                  onChange={(e) => (index ? away : home)(+e.target.value)}
                >
                  <option value={-1}>Choose city</option>
                  {n.cities.map((c) => (
                    <option key={c.at} value={c.at}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button
              disabled={origin < 0 || destination < 0 || origin === destination}
              onClick={() =>
                play((v) => assignLane(w, v, b, 0, 0, origin, destination))
              }
            >
              Set domestic route
            </button>
          </div>
        )}
        {m.routes
          .filter((l) => l.a === 0 || l.b === 0)
          .map((l) => (
            <p key={l.id}>
              {g.nations[l.a].cities.find((c) => c.at === l.start)?.name} to{" "}
              {g.nations[l.b].cities.find((c) => c.at === l.end)?.name} /{" "}
              {l.a === l.b ? "Domestic" : g.nations[l.a || l.b].name} / {l.mode}{" "}
              / {l.blocked || l.used + " of " + l.capacity + " used"} / {l.cost}{" "}
              freight
            </p>
          ))}
        <p>
          Use Trade routes in the map layers to see your connections. A domestic
          link supplies its destination with one food and production.
        </p>
        {[
          ...new Set(
            deals
              .filter((d) => d.terms.to === 0 && d.delivered)
              .map((d) => d.terms.key),
          ),
        ].map((t) => {
          const sellers = new Set(
            deals
              .filter(
                (d) => d.terms.to === 0 && d.terms.key === t && d.delivered,
              )
              .map((d) => d.terms.from),
          );
          return (
            <small key={t}>
              {t} / {sellers.size === 1 ? "Single supplier" : "Diversified"} /{" "}
              {[...sellers].map((i) => g.nations[i].name).join(", ")}
            </small>
          );
        })}
        {[0, ...contacts]
          .sort((a, b) => (m.stats[b]?.sold ?? 0) - (m.stats[a]?.sold ?? 0))
          .map((j, k) => (
            <p key={j}>
              {k + 1}. {g.nations[j].name} / {m.stats[j]?.sold ?? 0} export gold
            </p>
          ))}
        {m.rules.victory && (
          <small>
            Commercial leadership / {own?.streak ?? 0} of 10 turns. Complete
            eight shipments, maintain trade connections and peace, and hold the
            leading treasury.
          </small>
        )}
      </details>
      <details>
        <summary>Trade policy and automation</summary>
        {m.rules.tariffs &&
          number(
            "Import duty %",
            m.tariff,
            (t) =>
              play((v) => {
                v.commerce.tariff = t;
              }),
            30,
          )}
        <label>
          <input
            type="checkbox"
            checked={m.auto}
            onChange={() =>
              play((v) => {
                v.commerce.auto = !v.commerce.auto;
              })
            }
          />
          Request missing supplies automatically
        </label>
        {m.auto &&
          number(
            "Maximum gold per order",
            m.budget,
            (t) =>
              play((v) => {
                v.commerce.budget = t;
              }),
            10000,
          )}
        <p>
          Automated orders cover current shortages. Trade agreements waive
          tariffs.
        </p>
      </details>
      {process.env.NODE_ENV === "development" && (
        <details>
          <summary>Commerce inspector</summary>
          <pre>{JSON.stringify(m, null, 2)}</pre>
        </details>
      )}
    </section>
  );
}
