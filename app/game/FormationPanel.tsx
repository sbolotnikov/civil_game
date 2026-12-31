import { candidate } from "./heritage";
import type { Game } from "./engine";
import type { World } from "../engine/model";
import type { Book } from "./rules";
import { military } from "./battle";
import { level } from "./tactics";
import { personName } from "./heritage";
import {
  train,
  commands,
  terrainSkills,
  commander,
  covers,
  commandPower,
  commandRadius,
  eligibleTroop,
  commandRules,
  threshold,
  commissionGeneral,
} from "./formations";
import styles from "./formation.module.css";
export function Headquarters({
  w,
  g,
  b,
  ui,
  at,
  play,
}: {
  w: World;
  g: Game;
  b: Book;
  ui: number;
  at: number;
  play: (fn: (v: Game) => void) => void;
}) {
  const n = g.nations[0],
    u = n.units[ui],
    points = n.points.Leadership || 0,
    goal = threshold(n);
  const eligible = u && (u.id === "U91" || military(b.by[u.id]));
  const team = u?.id === "U91" ? n.units.filter((v) => covers(w, b, u, v)) : [];
  const attack = u && commander(w, n, u, b, true),
    defense = u && commander(w, n, u, b, false);
  const title = "Military leadership";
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
          {u.id === "U91" ? (
            <>
              <strong>Command radius / {commandRadius(u)} hexes</strong>
              <div className={styles.line}>
                <span>Attack +{commandPower(u, true)}%</span>
                <span>Defense +{commandPower(u, false)}%</span>
              </div>
              <small>
                Gold hexes show reach. Teal rings mark {team.length} friendly
                land {team.length === 1 ? "unit" : "units"} in range. Only the
                strongest bonus applies for each attack or defense.
              </small>
              <small>
                {team.length
                  ? team.map((v) => b.by[v.id].name + " #" + v.at).join(" / ")
                  : "Move closer to your front line to support troops."}
              </small>
              <small>
                {team.some((v) => v.at === u.at) ||
                n.cities.some((c) => c.at === u.at)
                  ? "Protected by a unit or city."
                  : "Exposed! Share a hex with an escort to prevent capture."}{" "}
                Move each unit separately.
              </small>
              <small>
                Command XP {u.xp} / Rank {level(u)}. Earn XP when supported
                troops fight.
              </small>
            </>
          ) : eligibleTroop(b, u) ? (
            attack && defense ? (
              <>
                <strong>General support</strong>
                <small>
                  Attack +{commandPower(attack, true)}% /{" "}
                  {personName(b, attack)} #{attack.at}
                </small>
                <small>
                  Defense +{commandPower(defense, false)}% /{" "}
                  {personName(b, defense)} #{defense.at}
                </small>
              </>
            ) : (
              <small>
                No General in range. Move within {commandRules.radius} hexes for
                +{commandRules.command}% attack and defense.
              </small>
            )
          ) : (
            <small>Generals support land forces only.</small>
          )}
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
                  {u.id === "U91"
                    ? k === "Logistics"
                      ? " / +" + commandRules.logistics + " radius"
                      : " / +" +
                        commandRules.specialty +
                        "% " +
                        (k === "Offensive" ? "attack" : "defense")
                    : ""}
                </button>
              ))}
            </details>
          )}
        </>
      )}
    </section>
  );
}
