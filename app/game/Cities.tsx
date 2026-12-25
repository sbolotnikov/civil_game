import { WorshipPanel } from "./WorshipPanel";
import { CityCommerce } from "./TradePanel";
import { RecoveryPanel } from "./RecoveryPanel";
import damageText from "../../public/locales/en/damage.json";
import { StaffMap } from "./StaffMap";
import S from "../../public/locales/en/staff.json";
import { GameIcon } from "./GameIcon";
import { Fragment, useState } from "react";
import type { World } from "../engine/model";
import { capacity, districtCount, type Game, type income } from "./engine";
import type { Book } from "./rules";
import { cityReport, type CityRow } from "./cityReport";
import { icon } from "./Map";
import { FaithShare } from "./Spread";
import L from "../../public/locales/en/cities.json";
import { labelText } from "./text";
type Column = keyof CityRow["values"];
const views = {
  overview: [
    "City",
    "Population",
    "Happiness",
    "Project",
    "Turns",
    "Production",
    "Gold",
    "Trade",
    "Food",
    "Stability",
  ],
  economy: [
    "City",
    "Gold",
    "Trade",
    "Maintenance",
    "Production",
    "Energy",
    "Science",
    "Culture",
    "Faith",
    "Influence",
    "Tourism",
  ],
  society: [
    "City",
    "Population",
    "Housing",
    "Food",
    "Growth",
    "Health",
    "Happiness",
    "Stability",
    "Unrest",
    "Faith",
  ],
} satisfies Record<string, Column[]>;
type View = keyof typeof views;
const icons: Partial<Record<Column, string>> = {
  Food: "leaf",
  Gold: "gold",
  Production: "gear",
  Faith: "faith",
  Culture: "book",
  Science: "atom",
  Trade: "ship",
  Energy: "power",
  Health: "health",
  Stability: "shield",
};
const fmt = (x: number) => String(Number(x.toFixed(1)));
export function Cities({
  play,
  initialCity,
  g,
  w,
  b,
  accounts,
  visit,
}: {
  play: (fn: (game: Game) => void) => void;
  initialCity: number;
  g: Game;
  w: World;
  b: Book;
  accounts: ReturnType<typeof income>[];
  visit: (
    index: number,
    tab: "Map" | "Build" | "Income",
    metric?: string,
  ) => void;
}) {
  const [showDamage, setDamage] = useState(false);
  const [showStaff, toggleStaff] = useState(false),
    [chosen, choose] = useState(initialCity);
  const [mode, view] = useState<View>("overview"),
    [q, search] = useState(""),
    [filter, select] = useState("all"),
    [order, sort] = useState<{ key: Column; dir: number }>(),
    [expanded, expand] = useState<number>();
  const n = g.nations[0],
    rows = cityReport(w, g, b, accounts),
    cols: Column[] = views[mode];
  const sum = (key: Column) =>
    rows.reduce((a, r) => a + Number(r.values[key]), 0);
  const visible = rows.filter(
    (r) =>
      r.c.name.toLowerCase().includes(q.trim().toLowerCase()) &&
      (filter === "idle" ? !r.d : filter === "alerts" ? r.issues.length : true),
  );
  if (order)
    visible.sort((a, b) => {
      const x = a.values[order.key],
        y = b.values[order.key];
      if (x === y) return a.i - b.i;
      if (x === Infinity || y === Infinity) return x === Infinity ? 1 : -1;
      return (
        order.dir *
        (typeof x === "string"
          ? x.localeCompare(String(y))
          : x < Number(y)
            ? -1
            : 1)
      );
    });
  function cell(r: CityRow, k: Column) {
    const { c, d, values: v, i, lock, cost } = r,
      x = v[k];
    switch (k) {
      case "City":
        return (
          <>
            <button className="locate" onClick={() => visit(i, "Map")}>
              {i === 0 && <span title={L.capital}>&#9733; </span>}
              {c.name}
            </button>
            <button
              className="city-more"
              aria-expanded={expanded === c.at}
              onClick={() => expand(expanded === c.at ? undefined : c.at)}
            >
              {r.issues.length
                ? L.issue + " (" + r.issues.length + ")"
                : L.details}{" "}
              {expanded === c.at ? "-" : "+"}
            </button>
          </>
        );
      case "Project":
        return (
          <button className="city-project" onClick={() => visit(i, "Build")}>
            <GameIcon src={d ? icon(d) : "/game/gear.svg"} alt="" />
            <span>
              {d?.name || L.choose}
              {d && <progress value={Math.min(c.work, cost)} max={cost} />}
              <small>
                {fmt(c.work)}
                {d
                  ? " / " +
                    cost +
                    (c.queue.length > 1 ? "  +" + (c.queue.length - 1) : "")
                  : " " + L.bank}
              </small>
            </span>
          </button>
        );
      case "Turns":
        return !d ? (
          "\u2014"
        ) : lock ? (
          <span className="warn" title={lock}>
            {L.blocked}
          </span>
        ) : isFinite(v.Turns) ? (
          v.Turns
        ) : (
          L.stalled
        );
      case "Growth":
        return v.Food < 0
          ? L.shrink
          : c.pop >= v.Housing
            ? L.full
            : isFinite(v.Growth)
              ? v.Growth
              : "\u2014";
      case "Population":
        return (
          <button
            title={S.title}
            onClick={() => {
              choose(i);
              toggleStaff(true);
            }}
          >
            {c.pop}
            <small>/ {fmt(v.Housing)}</small>
          </button>
        );
      case "Unrest":
        return <span className={c.unrest ? "warn" : ""}>{c.unrest}%</span>;
      case "Trade":
        return i === 0 ? (
          <span
            title={
              n.routes.map((j) => g.nations[j]?.name).join(", ") || L.noRoutes
            }
          >
            {fmt(v.Trade)}
            <small>{n.routes.length} &#8646;</small>
          </span>
        ) : (
          "\u2014"
        );
    }
    const low = Number(x) < 0 || (k === "Stability" && Number(x) < 30);
    return (
      <button
        className={
          low
            ? "warn"
            : k === "Gold"
              ? "gold-value"
              : k === "Happiness" && Number(x) > 0
                ? "good"
                : ""
        }
        onClick={() => visit(i, "Income", k === "Maintenance" ? "Gold" : k)}
      >
        {fmt(Number(x))}
        {k === "Production" && v.Stability < 30 && <small>50%</small>}
      </button>
    );
  }
  return (
    <div className="city-report">
      <div className="city-totals">
        {[
          [L.Population, sum("Population")],
          [L.average, sum("Happiness") / rows.length],
          [L.Production, sum("Production")],
          [L.Gold, sum("Gold")],
          [L.treasury, n.gold],
        ].map(([name, value]) => (
          <div key={name}>
            <small>{name}</small>
            <b>{fmt(Number(value))}</b>
          </div>
        ))}
      </div>
      <div className="lineup city-tools">
        {(Object.keys(views) as View[]).map((k) => (
          <button
            key={k}
            aria-pressed={!showDamage && !showStaff && mode === k}
            className={!showDamage && !showStaff && mode === k ? "sel" : ""}
            onClick={() => {
              setDamage(false);
              toggleStaff(false);
              view(k);
              sort(undefined);
            }}
          >
            {L[k]}
          </button>
        ))}
        <button
          className={showStaff ? "sel" : ""}
          aria-pressed={showStaff}
          onClick={() => {
            setDamage(false);
            toggleStaff(!showStaff);
          }}
        >
          {S.title}
        </button>
        <button
          aria-pressed={showDamage}
          className={showDamage ? "sel" : ""}
          onClick={() => {
            toggleStaff(false);
            setDamage(!showDamage);
          }}
        >
          {damageText.title}
        </button>
        {showDamage || showStaff ? (
          <select
            aria-label={S.choose}
            value={chosen}
            onChange={(e) => choose(+e.target.value)}
          >
            {n.cities.map((c, i) => (
              <option key={c.at} value={i}>
                {c.name}
              </option>
            ))}
          </select>
        ) : (
          <>
            <input
              type="search"
              placeholder={L.search}
              aria-label={L.search}
              value={q}
              onChange={(e) => search(e.target.value)}
            />
            <select
              aria-label={L.title}
              value={filter}
              onChange={(e) => select(e.target.value)}
            >
              {(["all", "alerts", "idle"] as const).map((k) => (
                <option key={k} value={k}>
                  {L[k]} (
                  {
                    rows.filter((r) =>
                      k === "idle"
                        ? !r.d
                        : k === "alerts"
                          ? r.issues.length
                          : true,
                    ).length
                  }
                  )
                </option>
              ))}
            </select>
          </>
        )}
      </div>
      <WorshipPanel w={w} g={g} b={b} c={n.cities[chosen] || n.cities[0]} />
      <CityCommerce g={g} b={b} c={n.cities[chosen] || n.cities[0]} />{" "}
      {showDamage ? (
        <RecoveryPanel
          w={w}
          g={g}
          b={b}
          c={n.cities[chosen] || n.cities[0]}
          y={(accounts[chosen] || accounts[0]).y}
          play={play}
        />
      ) : showStaff ? (
        <StaffMap
          key={n.cities[chosen]?.at ?? n.cities[0].at}
          g={g}
          b={b}
          w={w}
          c={n.cities[chosen] || n.cities[0]}
          account={accounts[chosen] || accounts[0]}
          edit={(fn) =>
            play((v) =>
              fn(v.nations[0].cities[chosen] || v.nations[0].cities[0]),
            )
          }
        />
      ) : (
        <>
          <small>
            {L.perTurn} &middot; {L.turn} {g.turn}
          </small>
          <div className="city-scroll">
            <table aria-label={L.title}>
              <thead>
                <tr>
                  {cols.map((k) => (
                    <th
                      key={k}
                      scope="col"
                      aria-sort={
                        order?.key === k
                          ? order.dir === 1
                            ? "ascending"
                            : "descending"
                          : "none"
                      }
                    >
                      <button
                        onClick={() =>
                          sort({
                            key: k,
                            dir:
                              order?.key === k
                                ? -order.dir
                                : k === "City" ||
                                    k === "Project" ||
                                    k === "Turns" ||
                                    k === "Growth"
                                  ? 1
                                  : -1,
                          })
                        }
                      >
                        {icons[k] && (
                          <img src={"/game/" + icons[k] + ".svg"} alt="" />
                        )}
                        {L[k]}{" "}
                        {order?.key === k
                          ? order.dir === 1
                            ? "\u2191"
                            : "\u2193"
                          : "\u2195"}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <Fragment key={r.c.at}>
                    <tr>
                      {cols.map((k) => (
                        <td key={k}>{cell(r, k)}</td>
                      ))}
                    </tr>
                    {expanded === r.c.at && (
                      <tr className="city-extra">
                        <td colSpan={cols.length}>
                          <div>
                            <b>{r.c.name}</b> &middot;{" "}
                            {r.issues.join(" / ") || L.normal} {r.lock}
                            <p>
                              {L.food} {fmt(r.c.food)} / {r.threshold} &middot;{" "}
                              {L.workers} {r.worked.length}/{r.land.length}{" "}
                              &middot; {L.districts} {districtCount(r.c.sites)}/
                              {capacity(r.c)} &middot; {L.focus}{" "}
                              {labelText(r.c.focus || L.balance)}
                            </p>
                            <p>
                              {r.d
                                ? L.queue +
                                  " / " +
                                  r.c.queue
                                    .map((id) => b.by[id].name)
                                    .join(" \u2192 ")
                                : L.inactive}
                            </p>
                            {!r.i && (
                              <p>
                                {L.routes} /{" "}
                                {n.routes
                                  .map((j) => g.nations[j]?.name)
                                  .join(", ") || L.noRoutes}
                              </p>
                            )}
                            <small>
                              {damageText.hp} {Math.floor(r.c.hp)}/100
                            </small>
                            <button
                              onClick={() => {
                                choose(r.i);
                                setDamage(true);
                              }}
                            >
                              {damageText.title}
                            </button>
                            <FaithShare c={r.c} g={g} />
                            <button onClick={() => visit(r.i, "Income")}>
                              {L.manage}
                            </button>{" "}
                            <button onClick={() => visit(r.i, "Build")}>
                              {L.Project}
                            </button>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
                {!visible.length && (
                  <tr>
                    <td colSpan={cols.length}>{L.empty}</td>
                  </tr>
                )}
              </tbody>
              <tfoot>
                <tr>
                  {cols.map((k) => (
                    <td key={k}>
                      {k === "City"
                        ? L.total
                        : [
                              "City",
                              "Population",
                              "Housing",
                              "Production",
                              "Food",
                              "Trade",
                              "Gold",
                              "Maintenance",
                              "Science",
                              "Culture",
                              "Faith",
                              "Influence",
                              "Tourism",
                            ].includes(k)
                          ? fmt(sum(k))
                          : ""}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
          <small>
            {L.hint} {L.tradeNote}
          </small>
        </>
      )}
    </div>
  );
}
