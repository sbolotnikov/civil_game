import type { Game } from "./engine";
import type { Book } from "./rules";
import { goals } from "./goals";
import { quote } from "./market";
import L from "../../public/locales/en/strategy.json";
export function Strategy({ g, b }: { g: Game; b: Book }) {
  return (
    <div className="strategy">
      <h2>{L.victory}</h2>
      <div className="goal-grid">
        {goals(g, b, g.nations[0]).map((x) => (
          <article key={x.title}>
            <div className="goal-title">
              <img alt="" src={"/game/" + x.icon + ".svg"} />
              <b>{x.title}</b>
              <span className="goal-count">
                {x.value} / {x.total}
              </span>
            </div>
            <progress max={Math.max(1, x.total)} value={x.value} />
            <p>{x.note}</p>
            {x.steps?.map((s) => (
              <small key={s.name}>
                {s.done ? "\u2713" : "\u25cb"} {s.name}
              </small>
            ))}
          </article>
        ))}
      </div>
      <small>{L.other}</small>
      <p>{L.market}</p>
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
              {n.name} {n.stock[key] || 0} / {o.name} {o.stock[key] || 0}
            </small>
          </span>
          {[true, false].map((buy) => {
            const offer = quote(g, b, i, key, buy);
            return (
              offer && (
                <button
                  key={String(buy)}
                  title={offer.ready ? L.gold : L.short}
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
