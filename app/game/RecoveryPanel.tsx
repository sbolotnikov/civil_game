import type { World } from "../engine/model";
import {
  constructionRate,
  recovery,
  type City,
  type Game,
  type Unit,
} from "./engine";
import { military } from "./battle";
import {
  cityOrder,
  crew,
  execute,
  inventory,
  local,
  unitOptions,
  occupied,
  type Target,
} from "./damage";
import { healing } from "./condition";
import type { Book } from "./rules";
import { sight } from "./architecture";
import L from "../../public/locales/en/damage.json";
import cfg from "../../public/rules/damage.json";
const duration = (count: number) =>
  count + " " + (count === 1 ? L.singleTurn : L.turns);
type Base = { w: World; g: Game; b: Book };
type Play = (fn: (v: Game) => void) => void;
function Status({ t }: { t: Target }) {
  return (
    <>
      <strong>
        {t.name} <small>#{t.at}</small>
      </strong>
      <small>
        {t.status} &middot; {L.integrity} {Math.floor(t.hp)}%
      </small>
      {t.hp < 100 && (
        <>
          <progress max={100} value={t.hp} />
          {!t.center && (
            <small>
              {L.lost} &middot; {t.effects}
            </small>
          )}
        </>
      )}
    </>
  );
}
export function UnitDamage({
  w,
  g,
  b,
  u,
  play,
}: Base & { u: Unit; play: Play }) {
  const n = g.nations[0],
    i = n.units.indexOf(u),
    worker = crew(u);
  if (!worker && !military(b.by[u.id])) return null;
  const rows = unitOptions(w, g, b, n, u),
    label = worker ? L.repair : L.pillage;
  return (
    <details className="damage-box" open={rows.some((x) => !x.reason)}>
      <summary>
        {label} &middot; {rows.filter((x) => !x.reason).length}
      </summary>
      <small>
        {cfg.spendAll ? L.cost : L.costOne + " " + cfg.minimumMovement}
      </small>
      {!rows.length && <small>{worker ? L.idle : L.empty}</small>}
      {rows.map(({ t, cost, turns, loot, reason }) => (
        <div className="damage-line" key={t.key}>
          <Status t={t} />
          {loot ? (
            <>
              <small>
                +{loot.amount} {loot.type === "Heal" ? L.Heal : loot.type}
              </small>
              <small>{t.effects}</small>
            </>
          ) : (
            <small>
              {cost} {L.gold} / {L.step} &middot; {duration(turns)}
            </small>
          )}
          <button
            disabled={!!reason}
            onClick={() =>
              play((v) =>
                execute(w, v, b, v.nations[0], v.nations[0].units[i], t.key),
              )
            }
          >
            {label} &middot; {t.name}
          </button>
          {reason && <small className="warn">{reason}</small>}
        </div>
      ))}
    </details>
  );
}
export function TileDamage({ w, g, b, j }: Base & { j: number }) {
  if (!sight(w, g, b).has(j)) return null;
  const site = local(w, g, b, j);
  if (!site?.items.length) return null;
  const damaged = site.items.some((t) => t.hp < 100);
  return (
    <details className="damage-box" open={damaged}>
      <summary>
        {L.action} &middot; {damaged ? L.damage : L.operational}
      </summary>
      {site.items.map((t) => (
        <div key={t.key} className="damage-line">
          <Status t={t} />
          {t.hp < 100 && (
            <small>
              {t.advanced ? L.engineer : L.worker} / {t.cost} {L.gold} /{" "}
              {t.remaining} {L.output}
            </small>
          )}
        </div>
      ))}
    </details>
  );
}
export function RecoveryPanel({
  w,
  g,
  b,
  c,
  y,
  play,
}: Base & { c: City; y: Record<string, number>; play: Play }) {
  const n = g.nations[0],
    index = n.cities.indexOf(c),
    rate = healing(g, b),
    unrest = recovery(n, c, b),
    prod = constructionRate(y);
  const items = inventory(w, g, b, c).filter((t) => t.hp < 100);
  function order(key: string, rush = false) {
    play((v) =>
      cityOrder(w, v, b, v.nations[0], v.nations[0].cities[index], key, rush),
    );
  }
  return (
    <section className="damage-box" aria-label={L.title}>
      <h3>
        {c.name} / {L.title}
      </h3>
      <div className="damage-summary">
        <div>
          {L.hp} <b>{Math.floor(c.hp)}/100</b>
          <progress max={100} value={c.hp} />
          <small>
            {L.physical} {Math.ceil(100 - c.hp)}% &middot; +{rate} {L.turn}{" "}
            &middot;{" "}
            {duration(
              Math.ceil((100 - c.hp) / rate) +
                Number(c.hp < 100 && c.hitTurn === g.turn),
            )}
          </small>
        </div>
        <div>
          {L.unrest} <b>{c.unrest}%</b>
          <progress max={100} value={c.unrest} />
          <small>
            -{unrest} {L.turn} &middot; {duration(Math.ceil(c.unrest / unrest))}
          </small>
        </div>
        <div>
          {L.stability} <b>{Math.round(y.Stability)}</b> <br /> {L.happiness}{" "}
          <b>{Number(y.Happiness.toFixed(1))}</b>
          <small>
            {L.occupied} {duration(c.occupation)}
          </small>
        </div>
      </div>
      {c.hitTurn === g.turn && c.hp < 100 && (
        <small>
          {L.active} / {L.pause}
        </small>
      )}
      <p>{items.length ? L.priority : L.intact}</p>
      <div className="repair-grid">
        {items.map((t) => {
          const running = c.repair === t.key,
            blocked = occupied(g, b, n, t.at);
          return (
            <div key={t.key} className="damage-line">
              <Status t={t} />
              <small>
                {t.remaining} {L.output} &middot;{" "}
                {prod > 0
                  ? duration(
                      Math.ceil(
                        t.remaining /
                          (prod + (t.center ? (rate * t.work) / 100 : 0)),
                      ),
                    )
                  : L.blocked}
              </small>
              <small>{t.advanced ? L.engineer : L.worker}</small>
              {blocked && <small className="warn">{L.enemy}</small>}
              <button
                disabled={!!g.winner || (!running && blocked)}
                onClick={() => order(t.key)}
              >
                {running ? L.stop : L.production}
              </button>
              <button
                disabled={!!g.winner || blocked || n.gold < t.cost}
                onClick={() => order(t.key, true)}
              >
                {L.rush} / {t.cost} {L.gold}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
