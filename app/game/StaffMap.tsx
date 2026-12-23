import { online } from "./condition";
import damageText from "../../public/locales/en/damage.json";
import { useState } from "react";
import { nearest, pixel } from "../engine/hex";
import { forest, water, getTileYields, type World } from "../engine/model";
import { type Game, type City, type income } from "./engine";
import { type Book, stats } from "./rules";
import { resolveView, sources } from "./architecture";
import { defaults } from "./Layers";
import { GameIcon } from "./GameIcon";
import { discovered } from "./progression";
import { job, assign, automate, toggleWorker } from "./staff";
import L from "../../public/locales/en/staff.json";
import { labelText } from "./text";

export function StaffMap({
  g,
  w,
  b,
  c,
  account,
  edit,
}: {
  g: Game;
  w: World;
  b: Book;
  c: City;
  account: ReturnType<typeof income>;
  edit: (fn: (city: City) => void) => void;
}) {
  const [selected, pick] = useState(c.at);
  const { land, worked, y } = account,
    n = g.nations[0],
    origin = w.tiles[c.at],
    center = pixel(origin);
  const sites = new Map(Object.entries(c.sites).map(([id, j]) => [j, id]));
  sites.set(c.at, "city");
  const current = land.includes(selected) ? selected : c.at,
    id = sites.get(current),
    slot = id && job(c, b, id),
    disabled = !!id && id !== "city" && !online(g, b, c, id),
    tile = w.tiles[current];
  const title = (j: number) =>
    j === c.at
      ? L.center
      : b.by[sites.get(j) || ""]?.name || w.tiles[j].terrain;
  const tiles = land.map((j) => {
    const t = w.tiles[j],
      p = pixel(nearest(w, origin, t)),
      key = sites.get(j),
      view = key ? resolveView(w, g, b, n, c, key, j) : undefined;
    const resource =
      t.resource && discovered(b, n, t.resource) ? t.resource : "";
    const src = view
      ? sources(view, defaults)[0]
      : g.tiles[j]
        ? "/game/Improvement/" + g.tiles[j] + ".svg"
        : resource
          ? "/resources/" + encodeURIComponent(resource) + ".svg"
          : "";
    const shade = water(t)
      ? "#296386"
      : forest(t)
        ? "#285950"
        : /Snow|Tundra/.test(t.terrain)
          ? "#758f9a"
          : t.terrain === "Desert"
            ? "#a37b48"
            : t.relief === "Hills"
              ? "#776746"
              : "#52724c";
    return {
      j,
      x: p.x - center.x,
      y: p.y - center.y,
      shade,
      src,
      count: key ? job(c, b, key)?.count : 0,
      resource,
    };
  });
  const span = Math.max(
    5.4,
    ...tiles.map((t) => 2 * Math.abs(t.x) + 1.86),
    ...tiles.map((t) => 2 * Math.abs(t.y) + 2.1),
  );
  const pins = c.manual.includes(current),
    available = c.pop - c.specialists;
  const jobs = [
    "city",
    ...Object.keys(c.sites).filter((k) => k.startsWith("D")),
  ];
  const base = getTileYields(tile);
  return (
    <section className="staff-board" aria-label={L.title}>
      <div>
        <div className="staff-title">
          <strong>{c.name}</strong>
          <span>
            {L.workers} <b>{available}</b> &middot; {L.title}{" "}
            <b>
              {c.specialists}/{c.pop}
            </b>
          </span>
        </div>
        <div className="staff-map">
          {tiles.map(({ j, x, y, shade, src, count, resource }) => {
            const t = w.tiles[j],
              pinned = c.manual.includes(j),
              active = worked.includes(j);
            return (
              <button
                key={j}
                className="staff-hex"
                aria-pressed={current === j}
                aria-label={title(j) + " #" + j}
                title={[
                  title(j),
                  resource,
                  t.terrain,
                  t.relief,
                  pinned ? L.pinned : active ? L.worked : L.idle,
                ]
                  .filter(Boolean)
                  .join(" / ")}
                onClick={() => pick(j)}
                style={{
                  left: 50 + (x / span) * 100 + "%",
                  top: 50 + (y / span) * 100 + "%",
                  width: 173 / span + "%",
                  height: 200 / span + "%",
                  backgroundColor:
                    current === j
                      ? "#ffd37b"
                      : pinned
                        ? "#7de7f2"
                        : active
                          ? "#a1deab"
                          : "#435563",
                }}
              >
                <span style={{ backgroundColor: shade }}>
                  {src ? (
                    <GameIcon
                      src={src}
                      alt=""
                      accent={g.diplomacy.factions[n.factionId]?.color}
                    />
                  ) : (
                    <svg
                      viewBox="0 0 60 44"
                      aria-hidden="true"
                      fill="none"
                      stroke="#f1f6dc"
                      strokeWidth="2.4"
                      strokeLinejoin="round"
                    >
                      {water(t) ? (
                        <path d="M5 17q6 6 12 0t12 0t12 0t12 0M5 26q6 6 12 0t12 0t12 0t12 0" />
                      ) : forest(t) ? (
                        <path d="M30 3L18 20h5l-8 11h30l-8-11h5ZM30 31v9" />
                      ) : t.relief === "Hills" ? (
                        <path d="M3 34L20 13l9 11 10-17 18 27ZM22 34l7-10" />
                      ) : (
                        <path d="M6 28q11-12 25-5t23-3M9 34q19-9 41-1M31 23v-9m0 5q-9 0-9-8 9 0 9 8Zm0-4q0-8 9-8 0 8-9 8Z" />
                      )}
                    </svg>
                  )}
                  {count ? (
                    <b>{count}</b>
                  ) : pinned ? (
                    <b>&#9670;</b>
                  ) : active && j !== c.at ? (
                    <b>&#10003;</b>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
        <div className="staff-key">
          <span>&#10003; {L.worked}</span>
          <span>&#9670; {L.pinned}</span>
          <span>&#9312; {L.title}</span>
        </div>
      </div>
      <div className="staff-info">
        <div className="staff-title">
          <strong>{title(current)}</strong>
          <span>#{current}</span>
        </div>
        <small>
          {tile.terrain} &middot; {tile.relief}
        </small>
        {slot && id ? (
          <>
            {disabled && <small className="warn">{damageText.suspended}</small>}
            <div className="staff-controls">
              <button
                aria-label={L.remove}
                disabled={!slot.count || !!g.winner}
                onClick={() => edit((s) => assign(s, b, id, -1))}
              >
                &minus;
              </button>
              <strong aria-live="polite">
                {slot.count} / {slot.limit}
              </strong>
              <button
                aria-label={L.add}
                disabled={
                  disabled ||
                  !available ||
                  slot.count >= slot.limit ||
                  !!g.winner
                }
                onClick={() => edit((s) => assign(s, b, id, 1))}
              >
                +
              </button>
              <b>
                +{disabled ? 0 : slot.count * 3} {labelText(slot.key)}
              </b>
            </div>
            <small>
              +3 {labelText(slot.key)} / {L.turn} &middot;{" "}
              {id === "city" ? L.centerTip : L.slots}
            </small>
            {!available ? (
              <small>{L.full}</small>
            ) : (
              c.manual.length >= available && <small>{L.warn}</small>
            )}
          </>
        ) : (
          <>
            <p>
              {L.gross} &middot; {base.food} {labelText("Food")} /{" "}
              {base.production} {labelText("Production")}
            </p>
            <button
              disabled={(!available && !pins) || !!g.winner}
              onClick={() => edit((s) => toggleWorker(s, current))}
            >
              {pins ? L.unpin : L.pin}
            </button>
            <small>{!available ? L.full : L.priority}</small>
          </>
        )}
        <div className="staff-jobs">
          {jobs.map((k) => {
            const j = k === "city" ? c.at : c.sites[k],
              row = job(c, b, k);
            return (
              row && (
                <button
                  key={k}
                  className={j === current ? "sel" : ""}
                  onClick={() => pick(j)}
                >
                  <span>{title(j)}</span>
                  <span>
                    {labelText(row.key)} &middot; {row.count}/{row.limit}
                  </span>
                </button>
              )
            );
          })}
        </div>
        {jobs.length === 1 && <small>{L.empty}</small>}
        <div className="staff-title">
          <span>{L.focus}</span>
          <select
            aria-label={L.focus}
            value={c.focus}
            disabled={!!g.winner}
            onChange={(e) => edit((s) => (s.focus = e.target.value))}
          >
            <option value="">{L.balanced}</option>
            {stats.slice(0, 6).map((k) => (
              <option key={k} value={k}>
                {labelText(k)}
              </option>
            ))}
          </select>
          <button
            title={L.automatic}
            disabled={!!g.winner}
            onClick={() => edit(automate)}
          >
            {L.reset}
          </button>
        </div>
        <div className="staff-rates">
          {[
            ...new Set([...stats.slice(0, 6), ...(slot ? [slot.key] : [])]),
          ].map((k) => (
            <span key={k}>
              {labelText(k)} <b>{Number((y[k] || 0).toFixed(1))}</b>
            </span>
          ))}
        </div>
        {y.Food < 0 && <strong className="warn">{L.low}</strong>}
        <small>{L.tip}</small>
      </div>
    </section>
  );
}
