import { Exchange } from "./Exchange";
import { value as marketValue } from "./commerce";
import { useMemo, useState } from "react";
import type { Book } from "./rules";
import { income, type Game } from "./engine";
import type { World } from "../engine/model";
import { resourceReport, type ResourceSummary } from "./economy";
import { categories, commodities, commodity } from "../engine/commodities";
import industry from "../../public/rules/industry.json";
import L from "../../public/locales/en/economy.json";
const details = [
  "available",
  "opening",
  "closing",
  "production",
  "consumption",
  "net",
  "reserved",
  "domestic",
  "imports",
  "exports",
  "exportable",
  "importDemand",
  "unmet",
  "forecast",
  "recycled",
  "loss",
] as const;
const owned = (r: ResourceSummary) => r.sites.filter((s) => s.owned);
function state(r: ResourceSummary) {
  if (r.critical) return L.critical;
  if (r.importDemand || r.unmet) return L.short;
  if (owned(r).length && owned(r).every((s) => !s.left)) return L.empty;
  return r.net > 0 ? L.surplus : L.balance;
}
export function Resources({
  g,
  b,
  w,
  play,
  jump,
}: {
  g: Game;
  b: Book;
  w: World;
  play: (fn: (v: Game) => void) => void;
  jump: (j: number) => void;
}) {
  const n = g.nations[0],
    rows = useMemo(() => resourceReport(w, g, b, n), [w, g, b, n]);
  const [category, group] = useState(""),
    [status, filter] = useState(""),
    [key, select] = useState("");
  const list = rows.filter(
    (r) =>
      (!category || r.category === category) &&
      (!status ||
        status === state(r) ||
        (status === L.rare && r.scarcity > 1) ||
        (status === L.importance && r.importance > 1) ||
        (status === L.owned && owned(r).length) ||
        (status === L.active && r.stock > 0)),
  );
  const [expanded, expand] = useState(false);
  const columns = expanded
    ? details
    : details.filter((k) =>
        [
          "production",
          "consumption",
          "net",
          "reserved",
          "available",
          "exportable",
          "importDemand",
        ].includes(k),
      );
  const current = list.find((r) => r.name === key) ?? list[0];
  const label = (id: string) => b.by[id]?.name ?? id;
  const other = Object.entries(n.stock).filter(([k]) => !commodity(k));
  const energy = useMemo(
    () =>
      n.cities.map((c) => [c.name, income(w, g, b, n, c).y.Energy] as const),
    [g, n, b, w],
  );
  const controls = [
    "deposit",
    "extraction",
    "consumption",
    "storage",
    "recovery",
    "difficulty",
    "penalty",
    "grace",
    "speed",
    "mapScale",
    "depletion",
  ] as const;
  const visible = (k: string) => rows.some((r) => r.name === k);
  return (
    <div className="economy">
      <Exchange w={w} g={g} b={b} play={play} />
      <div className="lineup power-strip">
        <strong>{L.supply}</strong>
        {energy.map(([name, y], i) => (
          <span key={i} className={y < 0 ? "deficit" : ""}>
            {name} {y > 0 ? "+" : ""}
            {y}
          </span>
        ))}
        <span>
          {L.hidden} {commodities.size - rows.length}
        </span>
      </div>
      {Object.values(n.ledger.off).some((a) => a.length > 0) && (
        <p className="deficit">
          {L.offline} /{" "}
          {Object.values(n.ledger.off).flat().map(label).join(", ")}
        </p>
      )}
      {Object.keys(n.ledger.chains).length > 0 && (
        <p>
          {L.chain} /{" "}
          {Object.keys(n.ledger.chains)
            .map((x) => x.split(".")[1])
            .join(", ")}
        </p>
      )}
      <details>
        <summary>{L.settings}</summary>
        <p>{L.criticalNote}</p>
        <p>
          {L.depositNote} {L.settingsHelp}
        </p>
        <div className="lineup">
          {controls.map((k) => {
            const value = g.economy[k];
            return (
              <label key={k}>
                {L[k === "consumption" ? "consumptionRate" : k]}{" "}
                {typeof value === "boolean" ? (
                  <input
                    type="checkbox"
                    checked={value}
                    onChange={() =>
                      play((v) => {
                        Object.assign(v.economy, { [k]: !value });
                      })
                    }
                  />
                ) : (
                  <select
                    value={value}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      play((v) => {
                        Object.assign(v.economy, { [k]: next });
                      });
                    }}
                  >
                    {[
                      ...new Set([
                        ...(k === "recovery"
                          ? [0, 0.2, 0.4, 0.6, 0.8]
                          : k === "grace"
                            ? [0, 1, 2, 3, 5, 10]
                            : k === "penalty"
                              ? [0, 20, 35, 50, 70]
                              : [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4]),
                        value,
                      ]),
                    ]
                      .sort((a, b) => a - b)
                      .map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                  </select>
                )}
              </label>
            );
          })}
        </div>
      </details>
      <p>{L.hint}</p>
      <div className="lineup">
        <label>
          {L.category}{" "}
          <select value={category} onChange={(e) => group(e.target.value)}>
            <option value="">{L.all}</option>
            {categories.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          {L.status}{" "}
          <select value={status} onChange={(e) => filter(e.target.value)}>
            <option value="">{L.all}</option>
            {[
              L.active,
              L.owned,
              L.short,
              L.critical,
              L.surplus,
              L.balance,
              L.empty,
              L.rare,
              L.importance,
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={expanded}
            onChange={(e) => expand(e.target.checked)}
          />{" "}
          {L.detailed}
        </label>
      </div>
      {current ? (
        <>
          <section className="supply-detail">
            <img src={current.icon} alt="" />
            <div>
              <b>
                {current.name} / {current.category}
              </b>{" "}
              / {current.description} / {L.price}{" "}
              {marketValue(g, b, n, current.name)}
              {g.commerce.rules.reserves && (
                <label>
                  {" "}
                  Export reserve{" "}
                  <input
                    type="number"
                    min={0}
                    max={current.capacity}
                    value={g.commerce.reserves[0]?.[current.name] ?? 0}
                    onChange={(e) => {
                      const amount = Math.max(
                        0,
                        Math.min(current.capacity, Math.floor(+e.target.value)),
                      );
                      play((v) => {
                        (v.commerce.reserves[0] ??= {})[current.name] = amount;
                      });
                    }}
                  />
                </label>
              )}
              <small>
                Next turn estimate /{" "}
                {Math.min(
                  current.capacity,
                  Math.max(0, current.stock + current.net),
                )}{" "}
                stored / {current.forecast} needed
              </small>
              <p>
                {L.discovery}{" "}
                {current.discovery.map(label).join(", ") || L.start} /{" "}
                {L.improve} {label(current.improvement)} (
                {current.extraction.map(label).join(", ")}) / {L.base}{" "}
                {current.rate} {L.unit} /{" "}
                {current.renewable
                  ? L.renew
                  : L.reserves +
                    " " +
                    (g.economy.depletion ? current.reserves : L.unlimited)}{" "}
              </p>
              {[true, false].map((now) => (
                <small key={String(now)}>
                  {now ? L.uses : L.later} /{" "}
                  {current.uses
                    .filter(
                      (id) =>
                        b.by[id].requires.every(
                          (k) =>
                            n.known.includes(k) ||
                            n.cities.some((c) => c.built.includes(k)),
                        ) === now,
                    )
                    .map(label)
                    .join(", ") || "-"}
                </small>
              ))}
              <small>
                {L.ongoing} /{" "}
                {[
                  ...current.facilities,
                  ...Object.entries({ ...industry.fuel, ...industry.upkeep })
                    .filter(([, k]) => k === current.name)
                    .map(([id]) => id),
                ]
                  .map(label)
                  .join(", ") || "-"}
              </small>
              {current.alternative && (
                <small>
                  {L.alt} / {label(current.alternative[0])} / 2 x{" "}
                  {visible(current.alternative[1])
                    ? current.alternative[1]
                    : L.hidden}
                </small>
              )}
              <div className="supply-sites">
                {L.sites} ({current.sites.length}){" "}
                {current.sites.map((s) => (
                  <button key={s.j} onClick={() => jump(s.j)}>
                    {s.owned ? L.home : L.near} #{s.j} / {label(s.improvement)}{" "}
                    {s.active ? L.improved : ""} /{" "}
                    {current.renewable || g.economy.depletion
                      ? s.left + "/" + s.max
                      : L.unlimited}
                  </button>
                ))}
              </div>
            </div>
          </section>
          <div className="supply-table">
            <table>
              <thead>
                <tr>
                  <th>{L.name}</th>
                  <th>{L.stock}</th>
                  <th>{L.status}</th>
                  {columns.map((k) => (
                    <th key={k}>{L[k]}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className={current === r ? "selected" : ""}>
                    <th>
                      <button onClick={() => select(r.name)}>
                        <img src={r.icon} alt="" />
                        {r.name}
                        <small>{r.category}</small>
                      </button>
                    </th>
                    <td>
                      {r.stock} / {r.capacity}
                    </td>
                    <td
                      className={
                        r.unmet || r.importDemand
                          ? "deficit"
                          : r.net > 0
                            ? "positive"
                            : ""
                      }
                    >
                      {state(r)}
                    </td>
                    {columns.map((k) => (
                      <td
                        key={k}
                        className={
                          k === "net"
                            ? r.net < 0
                              ? "deficit"
                              : r.net > 0
                                ? "positive"
                                : ""
                            : ""
                        }
                      >
                        {r[k]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p>{L.noRows}</p>
      )}
      {other.length > 0 && (
        <p>
          {L.legacy} / {other.map(([k, v]) => k + " / " + v).join(", ")}
        </p>
      )}
    </div>
  );
}
