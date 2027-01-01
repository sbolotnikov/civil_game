import { improvementArt } from "./improvementArt";
import { CityEconomy, ChangeSummary } from "./CityEconomy";
import { preview, setWorker, optimize, type Change } from "./citizens";
import W from "../../public/locales/en/workforce.json";
import cfg from "../../public/rules/workforce.json";
import { reconcileWorkers, priorities } from "./staff";

import { useState, useMemo } from "react";
import { nearest, pixel } from "../engine/hex";
import { forest, water, type World } from "../engine/model";
import { type Game, type City, type income } from "./engine";
import { type Book } from "./rules";
import { resolveView, sources } from "./architecture";
import { defaults, output } from "./Layers";
import { broken } from "./condition";
import { GameIcon } from "./GameIcon";
import { discovered } from "./progression";
import { job, assign, automate } from "./staff";
import L from "../../public/locales/en/staff.json";
import { labelText } from "./text";

export function StaffMap({
  g,
  w,
  b,
  c: original,
  account,
  edit: commit,
}: {
  g: Game;
  w: World;
  b: Book;
  c: City;
  account: ReturnType<typeof income>;
  edit: (fn: (city: City) => void) => void;
}) {
  const c = useMemo(() => {
    const copy = structuredClone(original);
    reconcileWorkers(copy, b, g, account.land);
    return copy;
  }, [original, b, g, account]);
  const edit = (fn: Change) =>
    commit((x) => {
      reconcileWorkers(x, b, g, account.land);
      fn(x);
    });
  const [selected, pick] = useState(c.at),
    [building, selectBuilding] = useState("");

  const { land, worked } = account,
    n = g.nations[0],
    origin = w.tiles[c.at],
    center = pixel(origin);
  const sites = new Map(Object.entries(c.sites).map(([id, j]) => [j, id]));
  sites.set(c.at, "city");
  const current = land.includes(selected) ? selected : c.at,
    id =
      current === c.at && building && c.built.includes(building)
        ? building
        : sites.get(current),
    slot = id ? job(c, b, id, g) : undefined,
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
        ? improvementArt(g.tiles[j])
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
      count: key ? job(c, b, key, g)?.count : 0,
      resource,
    };
  });
  const span = Math.max(
    5.4,
    ...tiles.map((t) => 2 * Math.abs(t.x) + 1.86),
    ...tiles.map((t) => 2 * Math.abs(t.y) + 2.1),
  );
  const pins = c.pins.includes(current),
    available = c.pop - c.specialists - c.pins.length;
  const jobs = ["city", ...new Set(c.built.filter((k) => job(c, b, k, g)))];
  const base = output(
    discovered(b, n, tile.resource) ? tile : { ...tile, resource: "" },
    g,
    b,
  );
  const locked = id ? c.locks[id] || 0 : 0;
  const minus = !!slot && slot.count > locked;
  const plus = !!slot && available > 0 && slot.count < slot.limit;
  const manual = c.management === "Manual",
    working = c.manual.includes(current);
  const tileAction =
    g.tiles[current] !== "I19" && current !== c.at && (pins || available > 0);
  const tileLabel = pins
    ? W.unpin
    : manual
      ? working
        ? W.leave
        : W.work
      : W.pin;
  const previews = useMemo(() => {
    const plans: { title: string; run: Change }[] = [];
    if (plus && id)
      plans.push({
        title: L.add,
        run: (x) => {
          assign(x, b, id, 1, g);
        },
      });
    if (minus && id)
      plans.push({
        title: L.remove,
        run: (x) => {
          assign(x, b, id, -1, g);
        },
      });
    if (tileAction)
      plans.push({ title: tileLabel, run: (x) => setWorker(x, current) });
    return plans.map((p) => ({
      ...p,
      account: preview(w, g, b, n, original, (x) => {
        reconcileWorkers(x, b, g, land);
        p.run(x);
      }).account,
    }));
  }, [
    w,
    g,
    b,
    n,
    original,
    land,
    plus,
    minus,
    id,
    current,
    tileAction,
    tileLabel,
  ]);

  return (
    <section className="staff-board" aria-label={L.title}>
      <div>
        <div className="staff-title">
          <strong>{c.name}</strong>
          <span>
            {W.population} <b>{c.pop}</b> / {W.workers}{" "}
            <b>{worked.length - 1}</b> / {L.free} <b>{account.unassigned}</b>{" "}
            &middot; {L.title}{" "}
            <b>
              {c.specialists}/
              {jobs.reduce((sum, k) => sum + (job(c, b, k, g)?.limit || 0), 0)}
            </b>
          </span>
        </div>
        <div className="staff-map">
          {tiles.map(({ j, x, y, shade, src, count, resource }) => {
            const t = w.tiles[j],
              pinned = c.pins.includes(j),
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
                onClick={() => {
                  pick(j);
                  selectBuilding("");
                }}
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
                  {broken(g, j, g.tiles[j]) ? (
                    <b>!</b>
                  ) : count ? (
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
        <div className="staff-jobs">
          {jobs.map((k) => {
            const j = c.sites[k] ?? c.at,
              row = job(c, b, k, g)!;
            return (
              <button
                key={k}
                className={id === k ? "sel" : ""}
                onClick={() => {
                  pick(j);
                  selectBuilding(k === "city" ? "" : k);
                }}
              >
                <span>{k === "city" ? L.center : b.by[k].name}</span>
                <span>
                  {row.role} &middot; {row.count}/{row.limit}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="staff-info">
        <div className="staff-title">
          <strong>
            {id && id !== "city" ? b.by[id]?.name : title(current)}
          </strong>
          <span>#{current}</span>
        </div>
        <small>
          {tile.terrain} &middot; {tile.relief}
        </small>

        {original.specialists > c.specialists && (
          <small className="warn">{W.blocked}</small>
        )}
        {slot && id && (
          <>
            <strong>
              {slot.role} &middot; +{slot.amount} {labelText(slot.key)}{" "}
              {slot.person
                ? " / +" + slot.points + " " + slot.person + " " + W.points
                : ""}
            </strong>
            <small>
              {id === "city"
                ? W.apprentice
                : W.providers +
                  " " +
                  slot.providers.map((k) => b.by[k].name).join(", ")}
            </small>
            {!slot.limit && (
              <small className="warn">
                {slot.role === "Medic" && !n.known.includes(cfg.medicalTech)
                  ? W.medic + " " + b.by[cfg.medicalTech].name
                  : W.closed}
              </small>
            )}
            <div className="staff-controls">
              <button
                aria-label={L.remove}
                disabled={!minus || !!g.winner}
                onClick={() => edit((x) => assign(x, b, id, -1, g))}
              >
                &minus;
              </button>
              <strong aria-live="polite">
                {slot.count} / {slot.limit}
              </strong>
              <button
                aria-label={L.add}
                disabled={!plus || !!g.winner}
                onClick={() => edit((x) => assign(x, b, id, 1, g))}
              >
                +
              </button>
              <b>
                +{slot.count * slot.amount} {labelText(slot.key)}
              </b>
            </div>
            {slot.count > 0 && (
              <div className="lineup">
                <small>
                  {W.locked} {locked}
                </small>
                <button
                  disabled={locked >= slot.count || !!g.winner}
                  onClick={() => edit((x) => (x.locks[id] = locked + 1))}
                >
                  {W.lock}
                </button>
                <button
                  disabled={!locked || !!g.winner}
                  onClick={() => edit((x) => (x.locks[id] = locked - 1))}
                >
                  {W.unlock}
                </button>
              </div>
            )}
            {!available && <small>{L.warn}</small>}
          </>
        )}
        {current !== c.at && (
          <>
            <small>
              {broken(g, current, g.tiles[current]) && (
                <b className="warn">{W.damaged} / </b>
              )}
              {W.local} / {base.food} {labelText("Food")} / {base.production}{" "}
              {labelText("Production")} / {base.gold} {labelText("Gold")}
            </small>
            <div className="lineup">
              <button
                disabled={!tileAction || !!g.winner}
                onClick={() => edit((x) => setWorker(x, current))}
              >
                {tileLabel}
              </button>
              {manual && working && !pins && (
                <button
                  disabled={!!g.winner}
                  onClick={() => edit((x) => x.pins.push(current))}
                >
                  {W.pin}
                </button>
              )}
            </div>
          </>
        )}
        {previews.length > 0 && (
          <div>
            <small>{W.preview}</small>
            {previews.map((p) => (
              <ChangeSummary
                key={p.title}
                title={p.title}
                before={account}
                after={p.account}
              />
            ))}
          </div>
        )}
        <small>{L.tip}</small>
      </div>
      <div className="workforce-settings">
        <label>
          {W.mode}
          <select
            disabled={!!g.winner}
            value={c.management}
            onChange={(e) =>
              edit((x) => {
                const mode = e.target.value as City["management"];
                x.manual = mode === "Manual" ? worked.slice(1) : [...x.pins];
                x.management = mode;
              })
            }
          >
            <option value="Tiles">{W.tiles}</option>
            <option value="Manual">{W.manual}</option>
            <option value="Automatic">{W.automatic}</option>
          </select>
        </label>
        <label>
          {W.priority}
          <select
            aria-label={L.focus}
            value={c.focus}
            disabled={!!g.winner}
            onChange={(e) => edit((x) => (x.focus = e.target.value))}
          >
            {priorities.map((k) => (
              <option key={k} value={k}>
                {k === "Military"
                  ? "Military production"
                  : k
                    ? labelText(k)
                    : L.balanced}
              </option>
            ))}
          </select>
        </label>
        <label title={W.minimumHint}>
          {W.minimum}
          <select
            disabled={!!g.winner}
            value={c.minimumFood}
            onChange={(e) =>
              edit((x) => (x.minimumFood = Number(e.target.value)))
            }
          >
            {Array.from({ length: 11 }, (_, v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <button
          disabled={!!g.winner}
          onClick={() =>
            edit((x) => {
              const z = {
                  ...n,
                  cities: n.cities.map((v) => (v === original ? x : v)),
                },
                view = { ...g, nations: [z, ...g.nations.slice(1)] };
              x.management = "Automatic";
              optimize(w, view, b, z, x);
            })
          }
        >
          {W.autoNow}
        </button>
        <button
          disabled={!!g.winner}
          title={L.automatic}
          onClick={() =>
            edit((x) => {
              automate(x);
              x.management = "Tiles";
            })
          }
        >
          {L.reset}
        </button>
        <small>
          {manual
            ? W.manualHint
            : c.management === "Tiles"
              ? W.tileHint
              : W.autoHint + " " + W.minimumHint}
        </small>
      </div>
      <CityEconomy c={c} account={account} g={g} b={b} />
    </section>
  );
}
