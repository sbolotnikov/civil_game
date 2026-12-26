import { GameIcon } from "./GameIcon";
import { preservation, ritual, enabled } from "./spirit";
import type { World } from "../engine/model";
import { getNeighbors } from "../engine/hex";
import type { Book } from "./rules";
import type { Game, Nation } from "./engine";
import {
  advance,
  debate,
  dist,
  faithRank,
  home,
  path,
  preach,
  promotion,
  renew,
  roleNote,
  strength,
  tend,
} from "./faith";
import { FaithShare } from "./Spread";
import { icon } from "./Map";
import { rim } from "./Colors";
import F from "../../public/locales/en/faithUnits.json";
import S from "../../public/locales/en/spread.json";
import { say } from "./text";
type Props = { w: World; g: Game; b: Book; ui: number };
export function FaithOrders({
  w,
  g,
  b,
  ui,
  play,
  select,
}: {
  play: (fn: (v: Game) => void) => void;
  select: (j: number) => void;
} & Props) {
  const n = g.nations[0],
    u = n.units[ui],
    id = u.alignment ?? 0,
    faith = g.nations[id],
    followers = (c: { followers: Record<string, number> }) =>
      c.followers[id] || 0,
    rule = path(u.id),
    busy = !u.mp || !!g.winner,
    atHome = home(w, n, u),
    relic =
      u.id === "U82" &&
      preservation(
        g,
        n,
        n.cities.find((c) => dist(w, c.at, u.at) <= 1),
      );
  return (
    <div className="faith-orders">
      <strong>
        {u.id === "U15"
          ? "Local tradition"
          : faith.symbol + " " + faith.religion}{" "}
        / {faithRank(u)}
      </strong>
      <small>
        {F.power} {strength(w, g, b, n, u, true)} / {F.conviction} {u.resolve}
        /100
      </small>
      <progress value={u.resolve} max={100} />
      <p>{roleNote(u.id)}</p>
      <small>
        {F.passage} {F.protection}
      </small>
      {enabled(g) &&
        (u.id === "U15"
          ? ["Pray", "Consecrate"]
          : !atHome
            ? []
            : ["U16", "U21", "U81"].includes(u.id)
              ? ["Guard"]
              : ["U19", "U82"].includes(u.id)
                ? ["Teach"]
                : u.id === "U20"
                  ? ["Revival"]
                  : []
        ).map((k) => (
          <button
            key={k}
            disabled={
              busy ||
              !u.charges ||
              (k === "Consecrate" && g.spirit.sacred[u.at] !== undefined)
            }
            onClick={() =>
              play((v) =>
                ritual(w, v, b, v.nations[0], v.nations[0].units[ui], k),
              )
            }
          >
            {k} / 1 charge {k === "Teach" && relic && " / Preserve " + relic}
          </button>
        ))}
      {atHome && rule?.next.length > 0 && u.xp < rule.xp && (
        <button
          disabled={busy}
          onClick={() =>
            play((v) => {
              const x = v.nations[0].units[ui];
              x.xp++;
              x.mp = 0;
            })
          }
        >
          {F.study}
        </button>
      )}
      {u.id === "U15" || !n.known.includes("R3") ? (
        <small>{S.unlock}</small>
      ) : (
        <>
          <small>{rule?.debate ? F.contest : F.passive}</small>
          {getNeighbors(w, w.tiles[u.at]).map((j) => {
            const p = debate(w, g, b, n, u, j);
            return (
              p && (
                <button key={j} onClick={() => select(j)}>
                  {F.battle} /{" "}
                  {
                    g.nations[p.rival.alignment ?? g.nations.indexOf(p.enemy)]
                      .religion
                  }{" "}
                  / {b.by[p.rival.id].name}
                </button>
              )
            );
          })}
          {g.nations
            .flatMap((o) => o.cities)
            .filter((c) => n.seen.includes(c.at) && dist(w, u.at, c.at) <= 1)
            .map((c) => (
              <div key={c.at}>
                <FaithShare g={g} c={c} />
                <button
                  disabled={
                    busy || !u.charges || !rule?.spread || followers(c) >= c.pop
                  }
                  onClick={() =>
                    play((v) => {
                      const a = v.nations[0],
                        s = v.nations
                          .flatMap((x) => x.cities)
                          .find((x) => x.at === c.at)!;
                      preach(w, v, b, a, a.units[ui], s);
                    })
                  }
                >
                  {F.spread} / {c.name}{" "}
                  {followers(c) >= c.pop
                    ? S.full
                    : "+" + Math.min(c.pop - followers(c), rule?.spread || 1)}
                </button>
              </div>
            ))}
        </>
      )}
      {u.id === "U18" && (
        <button
          disabled={
            busy ||
            !u.charges ||
            !n.units.some(
              (x) =>
                x !== u &&
                b.by[x.id].domain === "Faith" &&
                x.resolve < 100 &&
                dist(w, u.at, x.at) <= 1,
            )
          }
          onClick={() =>
            play((v) => tend(w, v, b, v.nations[0], v.nations[0].units[ui]))
          }
        >
          {F.mentor}
        </button>
      )}
      {atHome ? (
        <button
          disabled={
            busy ||
            (u.resolve === 100 && u.charges >= (b.by[u.id].charges || 0))
          }
          title={F.homeTip}
          onClick={() =>
            play((v) => renew(w, v, b, v.nations[0], v.nations[0].units[ui]))
          }
        >
          {F.home}
        </button>
      ) : (
        <small>{F.near}</small>
      )}
      {rule?.next.length > 0 && (
        <>
          <h3>
            {F.advance} / {u.xp} {F.of} {rule.xp} XP
          </h3>
          {rule.next.map((id) => {
            const d = b.by[id];
            if (!d || d.disabled) return null;
            const p = promotion(g, b, n, u, d);
            return (
              <button
                key={id}
                disabled={!p.ready}
                title={roleNote(id)}
                onClick={() =>
                  play((v) =>
                    advance(v, b, v.nations[0], v.nations[0].units[ui], d),
                  )
                }
              >
                <GameIcon src={icon(d)} alt="" />
                {d.name} / {p.cost} {F.faith}
                <small>{d.requires.map((k) => b.by[k].name).join(", ")}</small>
              </button>
            );
          })}
          <small>
            {F.cost} {F.xp}
          </small>
        </>
      )}
    </div>
  );
}
export function DebatePanel({
  g,
  b,
  ui,
  p,
  confirm,
  cancel,
  inspect,
}: Props & {
  p: NonNullable<ReturnType<typeof debate>>;
  confirm: () => void;
  cancel: () => void;
  inspect: () => void;
}) {
  const n = g.nations[0],
    u = n.units[ui];
  function row(o: Nation, x: typeof u, power: number, loss: number) {
    return (
      <div className="lineup">
        <GameIcon
          style={rim(
            g.nations.indexOf(o),
            g.diplomacy.factions[o.factionId]?.color,
          )}
          src={icon(b.by[x.id])}
          alt=""
        />
        <span>
          {o.symbol} {o.religion} / {b.by[x.id].name}
          <small>
            {F.power} {power} / {F.conviction} {x.resolve} &rarr;{" "}
            {x.resolve - loss || F.retreat}
          </small>
        </span>
      </div>
    );
  }
  return (
    <div className="battle faith-orders" role="dialog" aria-label={F.battle}>
      <h3>{F.battle}</h3>
      {row(n, u, p.attack, p.loss)}
      {row(p.enemy, p.rival, p.defense, p.hit)}
      <small>
        {F.rules} {F.support}
      </small>
      {p.city && p.winner && n.seen.includes(p.city.at) && (
        <p>
          {p.city.name} / {p.winner.religion} +1
        </p>
      )}
      <button className="primary" onClick={confirm}>
        {F.confirm}
      </button>
      <button onClick={cancel}>{say("cancel")}</button>
      <button onClick={inspect}>{say("inspectTarget")}</button>
    </div>
  );
}
