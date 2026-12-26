import type { Game } from "./engine";
import type { World } from "../engine/model";
import type { Book } from "./rules";
import { canKeep, offers, settleCaptive } from "./captives";
import { personName } from "./heritage";
import { GameIcon } from "./GameIcon";
import { icon } from "./Map";
export function Captives({
  w,
  g,
  b,
  play,
}: {
  w: World;
  g: Game;
  b: Book;
  play: (fn: (v: Game) => void) => void;
}) {
  const n = g.nations[0];
  if (!n.captives.length) return null;
  return (
    <details className="capture-loot" open>
      <summary>Captured civilians ({n.captives.length})</summary>
      {n.captives.map((p, k) => {
        const u = p.unit,
          prices = offers(w, g, b, n, p),
          home = g.nations[p.from];
        const resolve = (i: number, release = false) =>
          play((v) => {
            const owner = v.nations[0];
            settleCaptive(w, v, b, owner, owner.captives[k], i, release);
          });
        return (
          <article key={k}>
            <div className="lineup">
              <GameIcon
                width={44}
                height={44}
                src={icon(b.by[u.id], u.person)}
                alt=""
              />
              <strong>{personName(b, u)}</strong>
            </div>
            <small>
              {home.name} / Turn {p.turn} / {u.hp} HP{" "}
              {u.charges > 0 && " / " + u.charges + " charges"}
            </small>
            {canKeep(g, n, p) ? (
              <button
                className="project"
                disabled={!!g.winner}
                onClick={() => resolve(0)}
              >
                Keep unit / Moves next turn
              </button>
            ) : (
              <p>
                Only a civilization without a founder or religion can keep this
                Prophet.
              </p>
            )}
            {prices.length ? (
              prices.map((x) => (
                <button
                  className="project"
                  key={x.i}
                  onClick={() => resolve(x.i)}
                >
                  Ransom to {g.nations[x.i].name} / +{x.gold} gold
                  {x.home ? " (return)" : ""}
                </button>
              ))
            ) : (
              <p>No funded ransom offers. You can wait for a later turn.</p>
            )}
            {!!home.cities.length && (
              <button
                disabled={!!g.winner}
                onClick={() => resolve(p.from, true)}
              >
                Release to {home.name} for free
              </button>
            )}
          </article>
        );
      })}
    </details>
  );
}
