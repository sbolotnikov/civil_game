import { useEffect, useRef } from "react";
import type { Game } from "./engine";
import { resume } from "./victory";
export function VictoryReport({
  g,
  play,
}: {
  g: Game;
  play: (fn: (v: Game) => void) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (g.winner && !ref.current?.open) ref.current?.showModal();
  }, [g.winner]);
  const result = g.result;
  if (!result) return null;
  return (
    <>
      {!g.winner && (
        <button onClick={() => ref.current?.showModal()}>Victory recap</button>
      )}
      <dialog
        className="victory-report"
        ref={ref}
        aria-label="Victory recap"
        onCancel={(e) => {
          if (g.winner) e.preventDefault();
        }}
      >
        <small>
          TURN {result.turn} / {result.type.toUpperCase()} VICTORY
        </small>
        <h2>{result.winner}</h2>
        <p>
          Standings by score at victory. Military strength is adjusted for
          health. Per-turn income includes city modifiers.
        </p>
        <div>
          <table>
            <thead>
              <tr>
                {[
                  "Rank",
                  "Civilization",
                  "Score",
                  "Cities",
                  "Population",
                  "Military",
                  "Science / turn",
                  "Culture / turn",
                  "Gold",
                  "Gold / turn",
                  "Faith / turn",
                  "Followers",
                  "Tourism",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.rows.map((r, i) => (
                <tr
                  key={i}
                  className={r.name === result.winner ? "champion" : ""}
                >
                  {[
                    i + 1,
                    r.name,
                    r.points,
                    r.cities,
                    r.population,
                    r.army,
                    r.science,
                    r.culture,
                    r.gold,
                    r.net,
                    r.faith,
                    r.followers,
                    r.tourism,
                  ].map((v, k) => (
                    <td key={k}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3>World history</h3>
        {result.history.map((v, i) => (
          <p key={i}>{v}</p>
        ))}
        <button
          className="primary"
          onClick={() => {
            ref.current?.close();
            if (g.winner) play(resume);
          }}
        >
          {g.winner && g.nations[0].cities.length
            ? "Continue Playing"
            : "Close"}
        </button>
      </dialog>
    </>
  );
}
