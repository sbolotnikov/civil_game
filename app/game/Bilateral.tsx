import type { World } from "../engine/model";
import type { Game } from "./engine";
import type { Book } from "./rules";
import { mapOffer, answerMap, proposeMap } from "./capitalMaps";
import { artQuote, answerArt } from "./heritage";
import { ArtMarket } from "./HeritagePanel";
type Props = {
  w: World;
  g: Game;
  b: Book;
  play: (fn: (v: Game) => void) => void;
  jump: (at: number) => void;
};
export function Invitations({ w, g, b, play }: Props) {
  const x = g.diplomacy.office.art[0];
  const offer = x && artQuote(g, 0, x.give, x.take, b, x.gold, x.from, true);
  const names = (keys: string[]) =>
    keys.map((k) => g.heritage.works[k]?.title ?? "Unavailable").join(", ") ||
    "None";
  return (
    <>
      {g.nations.map((n, i) => {
        const request = mapOffer(g, 0, i);
        if (
          !request ||
          request.status !== "pending" ||
          request.to !== 0 ||
          request.turn + 6 <= g.turn
        )
          return null;
        return (
          <article key={i}>
            <strong>
              {n.name} /{" "}
              {request.mode === "mutual"
                ? "Exchange capital locations"
                : request.mode === "request"
                  ? "Requests our capital location"
                  : "Shares their capital location"}
            </strong>
            <p>
              Reveals the city and one surrounding ring. Expires on turn{" "}
              {request.turn + 6}.
            </p>
            <button onClick={() => play((v) => answerMap(w, v, 0, i, true))}>
              Accept map
            </button>
            <button onClick={() => play((v) => answerMap(w, v, 0, i, false))}>
              Decline map
            </button>
          </article>
        );
      })}
      {x && offer && x.turn + 6 > g.turn && (
        <article>
          <strong>Great Works offer / {g.nations[x.from]?.name}</strong>
          <p>
            Receive {names(x.give)} / Give {names(x.take)}
          </p>
          <p>
            {x.gold < 0 ? "Collect" : "Pay"} {Math.abs(x.gold)} Gold / Expires
            on turn {x.turn + 6}
          </p>
          <small>{offer.error}</small>
          <button
            disabled={!!offer.error}
            onClick={() => play((v) => answerArt(v, b, 0, true))}
          >
            Accept trade
          </button>
          <button onClick={() => play((v) => answerArt(v, b, 0, false))}>
            Decline trade
          </button>
        </article>
      )}
    </>
  );
}
export function Bilateral({ w, g, b, play, jump, j }: { j: number } & Props) {
  const n = g.nations[j],
    x = mapOffer(g, 0, j);
  if (!n || n.minor || !n.cities.length || !j) return null;
  const pending = x?.status === "pending" && g.turn < x.turn + 6;
  const disabled = pending || x?.turn === g.turn;
  const at = n.cities[0].at;
  return (
    <section className="map-treaty">
      <strong>Capital maps</strong>
      <p>
        Share a capital and one surrounding ring once. Later moves require a new
        exchange.
      </p>
      <div className="lineup">
        <button
          disabled={disabled}
          onClick={() => play((v) => proposeMap(w, v, 0, j, "share"))}
        >
          Reveal Capital
        </button>
        <button
          disabled={disabled}
          onClick={() => play((v) => proposeMap(w, v, 0, j, "request"))}
        >
          Request capital
        </button>
        <button
          disabled={disabled}
          onClick={() => play((v) => proposeMap(w, v, 0, j, "mutual"))}
        >
          Exchange capitals
        </button>
      </div>
      {x && (
        <p role="status">
          {x.message} {disabled && !pending ? "Talks reopen next turn." : ""}
        </p>
      )}
      {g.nations[0].seen.includes(at) && (
        <button onClick={() => jump(at)}>
          Locate {n.cities[0].name} #{at}
        </button>
      )}
      <details className="councilBox">
        <summary>Trade Great Works</summary>
        <ArtMarket key={j} g={g} b={b} j={j} act={(fn) => play(fn)} />
      </details>
    </section>
  );
}
