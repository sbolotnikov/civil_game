import { known } from "./diplomacy";
import type { Game } from "./engine";
import type { Book } from "./rules";
import { goals } from "./goals";
import { score } from "./turn";
import { colors } from "./Colors";
import { quote } from "./market";
import L from "../../public/locales/en/strategy.json";
export function Strategy({ g, b }: { g: Game; b: Book }) {
  const nations = g.nations
    .map((n, i) => ({ n, i }))
    .filter(
      ({ n }) => !n.minor && known(g, g.nations[0].factionId, n.factionId),
    )
    .map(({ n, i }) => ({
      n,
      i,
      points: score(n),
      paths: goals(g, b, n),
    }));
  const ranked = [...nations].sort((a, b) => b.points - a.points);
  const percent = (value: number, total: number) =>
    Math.min(100, Math.floor((value * 100) / Math.max(total, 1))) + "%";
  return (
    <div className="strategy">
      <h2>{L.standings}</h2>
      <div className="world-rank">
        {ranked.map(({ n, i, points }, rank) => (
          <div
            key={i}
            style={{
              color:
                g.diplomacy.factions[g.nations[i].factionId]?.color ??
                colors[i],
            }}
          >
            <strong>
              #{rank + 1} {n.symbol} {n.name}
            </strong>
            <span>{!n.cities.length ? L.out : i === 0 ? L.you : ""}</span>
            <b>{points}</b>
            <div className="race-track">
              <div style={{ width: percent(points, ranked[0].points) }} />
            </div>
          </div>
        ))}
      </div>
      <h2>{L.victory}</h2>
      <div className="goal-grid">
        {nations[0].paths.map((x, index) => (
          <article key={x.title}>
            <div className="goal-title">
              <img alt="" src={"/game/" + x.icon + ".svg"} />
              <b>{x.title}</b>
              <span className="goal-count">
                {x.value} / {x.total}
              </span>
            </div>
            <progress
              aria-label={x.title}
              max={Math.max(1, x.total)}
              value={x.value}
            />
            {nations
              .filter(({ n }) => n.cities.length)
              .sort(
                (a, b) =>
                  b.paths[index].value / b.paths[index].total -
                  a.paths[index].value / a.paths[index].total,
              )
              .map(({ n, i, paths }) => {
                const path = paths[index],
                  ratio = percent(path.value, path.total);
                return (
                  <div
                    className="race-row"
                    key={i}
                    style={{
                      color:
                        g.diplomacy.factions[g.nations[i].factionId]?.color ??
                        colors[i],
                    }}
                    title={n.name + " · " + path.value + " / " + path.total}
                  >
                    <span>
                      {n.symbol} {i === 0 ? L.you : n.name}
                    </span>
                    <div className="race-track">
                      <div style={{ width: ratio }} />
                    </div>
                    <b>{ratio}</b>
                  </div>
                );
              })}
            <p>{x.note}</p>
            {!x.ready && x.icon === "faith" && (
              <small>
                {L.locked} · {b.by.R3?.name || "R3"}
              </small>
            )}
            {x.steps?.map((s) => (
              <small key={s.name}>
                {s.done ? "\u2713" : "\u25cb"} {s.name}
              </small>
            ))}
          </article>
        ))}
      </div>
      <small>{L.other}</small>
    </div>
  );
}
export function Market({
  g,
  b,
  i,
  trade,
}: {
  g: Game;
  b: Book;
  i: number;
  trade: (key: string, buy: boolean) => void;
}) {
  const [n] = g.nations,
    o = g.nations[i];
  if (!n.routes.includes(i) || g.winner) return null;
  if (g.commerce.rules.logistics === "Advanced")
    return <p>Open Resources to schedule shipments.</p>;
  const lane = g.commerce.routes.find((l) => l.id === "0-" + i);
  if (lane?.blocked)
    return (
      <div className="market">
        <strong>{lane.blocked}</strong>
        <p>
          {lane.blocked === "No accessible path"
            ? "For overseas routes, research Sailing or develop a harbor. Check transit rights and city assignments in Resources."
            : "Clear hostile forces or choose another city in Resources."}
        </p>
      </div>
    );
  if (lane && lane.used >= lane.capacity)
    return <div className="market">Freight capacity used this turn.</div>;
  const keys = Array.from(
    new Set([...Object.keys(n.stock), ...Object.keys(o.stock)]),
  )
    .sort()
    .filter((k) => quote(g, b, i, k, true) || quote(g, b, i, k, false));
  return (
    <div className="market">
      <h3>{L.stock}</h3>
      {!keys.length && <small>{L.empty}</small>}
      {keys.map((key) => (
        <div key={key}>
          <img alt="" src={"/resources/" + encodeURIComponent(key) + ".svg"} />
          <span>
            {key}
            <small>
              {n.name} {n.stock[key] || 0}
            </small>
          </span>
          {[true, false].map((buy) => {
            const offer = quote(g, b, i, key, buy);
            return (
              offer && (
                <button
                  key={String(buy)}
                  title={
                    offer.ready
                      ? "Freight " + offer.fee + " / Duty " + offer.tariff
                      : L.short
                  }
                  disabled={!offer.ready}
                  onClick={() => trade(key, buy)}
                >
                  {buy ? L.buy : L.sell} {offer.gold}
                </button>
              )
            );
          })}
        </div>
      ))}
    </div>
  );
}
