import { growth } from "./engine";
import { online } from "./condition";
import type { City, Game } from "./engine";
import type { Book } from "./rules";
import type { Account } from "./citizens";
import { labelText } from "./text";
import { job } from "./staff";
import cfg from "../../public/rules/workforce.json";
import L from "../../public/locales/en/workforce.json";
export const fmt = (v: number) => Number(v.toFixed(2));
export const pct = (v: number) => fmt(v * 100) + "%";
const signed = (v: number) => (v > 0 ? "+" : "") + fmt(v);
export function ChangeSummary({
  before,
  after,
  title,
}: {
  before: Account;
  after: Account;
  title: string;
}) {
  const values = (a: Account): Record<string, number> => ({
    Food: a.y.Food,
    [L.direct]: a.economy.baseProduction,
    Production: a.economy.production,
    Gold: a.y.Gold,
    Science: a.y.Science,
    Culture: a.y.Culture,
    Faith: a.y.Faith,
    Happiness: a.y.Happiness,
    Health: a.y.Health,
    Stability: a.y.Stability,
    [L.growth]: a.economy.growthFood,
    [L.efficiency]: a.economy.efficiency * 100,
  });
  const prev = values(before),
    next = values(after);
  const diff = Object.keys(next).filter((k) => fmt(next[k] - prev[k]) !== 0);
  return (
    <div className="job-preview">
      <strong>{title}</strong>
      <small>
        {diff.length
          ? diff
              .map(
                (k) =>
                  labelText(k) +
                  " " +
                  signed(next[k] - prev[k]) +
                  (k === L.efficiency ? " pp" : ""),
              )
              .join(" / ")
          : L.same}
      </small>
      {after.y.Food < 0 && <small className="warn">{L.starving}</small>}
    </div>
  );
}
export function CityEconomy({
  account,
  c,
  b,
  g,
}: {
  account: Account;
  c: City;
  b: Book;
  g: Game;
}) {
  const { economy: e, y, sources, tags } = account;
  const rows = b.balance.happiness;
  const needed = growth(b, c.pop),
    closed = c.built.filter(
      (id) =>
        !online(g, b, c, id) || g.nations[0].ledger.off[c.at]?.includes(id),
    );
  const tier = rows.findIndex((t) => y.Happiness >= t[0]);
  const action = (key: string) =>
    c.built.find((id) => {
      const slot = job(c, b, id, g);
      return (
        slot &&
        slot.key === key &&
        slot.limit > slot.count &&
        c.specialists + c.pins.length < c.pop
      );
    });
  const tips: string[] = [];
  if (y.Food < 0) tips.push(L.starving);
  if (y.Housing <= c.pop) tips.push(L.crowded);
  if (y.Health < 0) tips.push(L.ill);
  if (y.Happiness < 0) tips.push(L.unhappy);
  if (y.Stability < cfg.stabilityThreshold) tips.push(L.unstable);
  if (c.unrest) tips.push(L.resistance);
  if (account.unassigned) tips.push(L.idle);
  if (
    g.commerce.journeys.some(
      (r) =>
        (r.origin === c.at || r.end === c.at) &&
        ["Suspended", "Blocked", "Delayed"].includes(r.status),
    )
  )
    tips.push(L.delayed);
  for (const k of ["Food", "Happiness", "Health", "Stability"]) {
    const id = action(k);
    if (id && y[k] < (k === "Stability" ? cfg.stabilityThreshold : 0))
      tips.push(L.try + " " + b.by[id].name + " / " + job(c, b, id, g)?.role);
  }
  const stats = [
    "Happiness",
    "Food",
    "Production",
    "Health",
    "Housing",
    "Stability",
    "Gold",
    "Science",
    "Culture",
    "Faith",
  ];
  return (
    <div className="city-math">
      <div className="welfare">
        {[
          [L.mood, (L.tiers[tier] || L.mood) + " " + fmt(y.Happiness)],
          [L.production, fmt(e.production) + " / " + pct(e.efficiency)],
          [L.growth, signed(e.growthFood) + " / " + pct(e.growthRate)],
          [L.housing, c.pop + " / " + fmt(y.Housing)],
          [L.health, fmt(y.Health)],
          [L.stability, fmt(y.Stability)],
          [L.unrest, c.unrest + "%"],
          [L.damage, fmt(100 - c.hp) + "%"],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <div className="growth-strip">
        <span>
          {L.progress} / {fmt(c.food)} of {needed}
        </span>
        <progress max={needed} value={c.food} />
        <b>
          {e.growthFood > 0
            ? Math.max(1, Math.ceil((needed - c.food) / e.growthFood)) +
              " " +
              L.turns
            : L.paused}
        </b>
      </div>
      {closed.length > 0 && (
        <p className="warn">
          {L.closedSlots} / {closed.map((id) => b.by[id].name).join(", ")}
        </p>
      )}
      {account.staff.count > 0 && (
        <small>
          {L.total} /{" "}
          {account.staff.jobs
            .filter((j) => j.count)
            .map((j) => "+" + j.count * j.amount + " " + labelText(j.key))
            .join(" / ")}
        </small>
      )}
      {tips.length > 0 && <p className="warn">{tips.join(" ")}</p>}
      <details>
        <summary>{L.calculations}</summary>
        <p>
          {L.production} &middot; {fmt(e.baseProduction)} &times;{" "}
          {pct(e.morale)} {L.mood} &times; {pct(e.unrest)} {L.unrest} &times;{" "}
          {pct(e.stability)} {L.stability} = <b>{fmt(e.production)}</b> (
          {pct(cfg.minEfficiency)} &ndash; {pct(cfg.maxEfficiency)})
        </p>
        <p>
          {L.food} &middot; {fmt(e.gross)} &minus; {fmt(e.consumption)}{" "}
          {L.consumed} = {fmt(e.net)}. {L.growth} &middot;{" "}
          {e.net > 0 ? (
            <>
              {pct(e.moodGrowth)} {L.mood} &times; {pct(e.vitality)} {L.health}{" "}
              ({pct(cfg.minEfficiency)} &ndash; {pct(cfg.maxEfficiency)})
              &times; {pct(e.housing)} {L.housing} = {pct(e.growthRate)}
            </>
          ) : (
            L.deficit
          )}
        </p>
        {stats.map((key) => (
          <details key={key} open={key === "Happiness"}>
            <summary>
              {labelText(key)} /{" "}
              {fmt(key === "Production" ? e.production : y[key])}
            </summary>
            <div className="welfare-lines">
              <span>{L.base}</span>
              <b>{b.balance.base[key] || 0}</b>
              {sources
                .filter((s) => s.m.key === key)
                .map(({ name, m }, index) => (
                  <div key={index}>
                    <span>{name}</span>
                    <b>
                      {(m.condition && !tags.includes(m.condition)) ||
                      (m.exclude && tags.includes(m.exclude)) ||
                      (m.until != null && g.turn > m.until)
                        ? L.off
                        : m.op === "%"
                          ? signed(m.value) + "%"
                          : m.op === "+"
                            ? signed(m.value)
                            : "x" + m.value}
                    </b>
                  </div>
                ))}
              {key === "Production" && (
                <div>
                  <span>{L.efficiency}</span>
                  <b>{pct(e.efficiency)}</b>
                </div>
              )}
            </div>
          </details>
        ))}
      </details>
    </div>
  );
}
