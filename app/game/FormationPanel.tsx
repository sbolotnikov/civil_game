import { candidate } from "./heritage";
import type { Game } from "./engine";
import type { World } from "../engine/model";
import type { Book } from "./rules";
import { military } from "./battle";
import { level } from "./tactics";
import {
  members,
  troops,
  organize,
  commands,
  terrainSkills,
  train,
  threshold,
  commissionGeneral,
  separate,
  capacityForArmy,
  supplyLabel,
  mood,
  commandMods,
} from "./formations";
import { GameIcon } from "./GameIcon";
import { icon } from "./Map";
import styles from "./formation.module.css";
export function Headquarters({
  w,
  g,
  b,
  ui,
  at,
  play,
  select,
}: {
  w: World;
  g: Game;
  b: Book;
  ui: number;
  at: number;
  play: (fn: (v: Game) => void) => void;
  select: (i: number) => void;
}) {
  const n = g.nations[0],
    u = n.units[ui],
    f = u && n.armies[u.group],
    points = n.points.Leadership || 0,
    goal = threshold(n);
  const eligible =
    u &&
    (u.id === "U91" || (military(b.by[u.id]) && b.by[u.id].domain !== "Air"));
  const team = eligible ? members(n, u) : [],
    sea = eligible && b.by[u.id].domain === "Sea";
  const options = eligible
    ? n.units.filter((x) => organize(w, g, b, n, u, x, false))
    : [];
  const title = f
    ? (f.sea ? (team.length === 3 ? "Armada" : "Fleet") : "Army") +
      " #" +
      u.group
    : "Military leadership";
  return (
    <section className={styles.command}>
      <strong>{title}</strong>
      <div className={styles.line}>
        <span>
          Leadership {points} / {goal}
        </span>
        <progress value={points} max={goal} />
      </div>
      {points >= goal &&
        candidate(g, b, 0, "General").eligible &&
        n.cities.some((c) => c.at === at) && (
          <button
            disabled={!!g.winner}
            onClick={() =>
              play((v) => {
                commissionGeneral(v, b, v.nations[0], at);
              })
            }
          >
            Commission Great General in{" "}
            {n.cities.find((c) => c.at === at)?.name}
          </button>
        )}
      {eligible && (
        <>
          {f ? (
            <>
              <div className={styles.line}>
                <b>
                  {troops(n, u).length}/{capacityForArmy(n, f.sea)} combat units
                </b>
                <span>{u.mp} MP</span>
              </div>
              <span>
                {["Disorganized", "Shaken", "Normal", "Confident"][mood(f)]}{" "}
                &middot; {f.morale} morale / {supplyLabel(f)} &middot;{" "}
                {f.reserve} reserve turns
              </span>
              {f.lost && (
                <p>Command vacant. Bring a fresh General here or disband.</p>
              )}
              <div>
                {team.map((x) => {
                  const i = n.units.indexOf(x);
                  return (
                    <div key={i} className={styles.line}>
                      <button
                        onClick={() => select(i)}
                        className={x === u ? "sel" : ""}
                      >
                        <GameIcon
                          src={icon(b.by[x.id])}
                          width={28}
                          height={28}
                          alt=""
                        />{" "}
                        {b.by[x.id].name} / {x.hp} HP / {x.xp} XP
                      </button>
                      <button
                        disabled={!!g.winner}
                        onClick={() =>
                          play((v) => {
                            const a = v.nations[0];
                            separate(a, a.units[i]);
                          })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
              <details>
                <summary>Command and combat modifiers</summary>
                {team.map((x) => (
                  <p key={n.units.indexOf(x)}>
                    {b.by[x.id].name} /{" "}
                    {[x.training, ...x.promotions].filter(Boolean).join(", ") ||
                      "Untrained"}{" "}
                    {military(b.by[x.id]) &&
                      " / Base " +
                        (b.by[x.id].ranged || b.by[x.id].str) +
                        " / " +
                        commandMods(w, n, x, b, x.at, true, false)
                          .map((m) => m.name + " " + m.value + "%")
                          .join(", ")}
                  </p>
                ))}
                Select a combat member to lead the attack. One attack spends the
                formation's turn.
              </details>
              <button
                disabled={!!g.winner}
                onClick={() =>
                  play((v) => {
                    const a = v.nations[0];
                    separate(a, a.units[ui], true);
                  })
                }
              >
                Disband formation
              </button>
            </>
          ) : (
            <small>
              {sea
                ? "Shipbuilding enables fleets. Modern Logistics enables armadas."
                : "Earn leadership by defeating armed opponents. Bring a General onto or beside troops. National Identity unlocks a third slot."}
            </small>
          )}
          {options.map((v) => {
            const i = n.units.indexOf(v);
            return (
              <button
                key={i}
                onClick={() =>
                  play((next) => {
                    const owner = next.nations[0];
                    organize(
                      w,
                      next,
                      b,
                      owner,
                      owner.units[ui],
                      owner.units[i],
                    );
                  })
                }
              >
                {v.id === "U91" && f
                  ? f.lost
                    ? "Attach"
                    : "Replace"
                  : f
                    ? "Add"
                    : sea
                      ? "Create fleet with"
                      : "Create army with"}{" "}
                {b.by[v.id].name} #{i + 1}
              </button>
            );
          })}
          {u.training ? (
            <small>Specialization / {u.training}</small>
          ) : (
            <details>
              <summary>Specialization / costs one promotion</summary>
              {(u.id === "U91" ? commands : terrainSkills).map((k) => (
                <button
                  disabled={!!g.winner || level(u) <= u.promotions.length}
                  key={k}
                  onClick={() =>
                    play((v) => {
                      const a = v.nations[0];
                      train(a, a.units[ui], k, b);
                    })
                  }
                >
                  {k}
                </button>
              ))}
            </details>
          )}
        </>
      )}
    </section>
  );
}
