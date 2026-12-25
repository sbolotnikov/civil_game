import { say } from "./text";
import {
  bonus,
  level,
  rank,
  ranks,
  skills,
  percent,
  type Skill,
} from "./tactics";
import type { Unit } from "./engine";
import config from "../../public/rules/combat.json";
export function Ladder({ u, choose }: { u: Unit; choose: (s: Skill) => void }) {
  const current = level(u),
    available = current - u.promotions.length - Number(!!u.training);
  return (
    <div className="rank-track">
      <strong>
        {rank(u)} &middot; {u.xp}
        {current < ranks.length - 1 ? " / " + config.ranks[current + 1] : ""} XP
      </strong>
      <div className="rungs">
        {ranks.map((r, i) => (
          <span key={r} className={i <= current ? "earned" : ""}>
            <b>{i <= current ? "\u2605" : "\u2606"}</b>
            {say(r)}
            <br />
            {config.ranks[i]}
          </span>
        ))}
      </div>
      {available > 0 && (
        <>
          <strong>
            {say("promote")} ({available})
          </strong>
          {skills.map((s) => (
            <button key={s} onClick={() => choose(s)}>
              {say(s)} {percent(config.specialty)}
            </button>
          ))}
        </>
      )}
      {skills.map(
        (s) =>
          bonus(u, s) > 0 && (
            <small key={s}>
              {say(s)} {percent(bonus(u, s))}
            </small>
          ),
      )}
      <details>
        <summary>{say("ladder")}</summary>
        <small>{say("xpNote")}</small>
      </details>
    </div>
  );
}
