import { GameIcon } from "./GameIcon";
import { useEffect, useRef, useState } from "react";
import { view, periods, scales, type View } from "../engine/architecture";
import {
  development,
  density,
  baseKey,
  entries,
  types,
  belongs,
  resolveView,
  sources,
} from "./architecture";
import { clearUnused, skyline, missingArt } from "./skyline";
import { defaults } from "./Layers";
import type { World } from "../engine/model";
import type { Game } from "./engine";
import { standard, type Book } from "./rules";
import { wonderArt } from "./wonderArt";
export function Portrait({ v, zoom = 60 }: { v: View; zoom?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    let frame = 0;
    function draw() {
      frame = 0;
      ctx.resetTransform();
      ctx.clearRect(0, 0, 240, 240);
      ctx.scale(119, 119);
      skyline(ctx, 1, 1.08, v, defaults, zoom, refresh, false, true);
    }
    function refresh() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    draw();
    return () => {
      cancelAnimationFrame(frame);
      clearUnused(refresh);
    };
  }, [v, zoom]);
  return (
    <canvas
      aria-label={baseKey(v, defaults).replaceAll("_", " ")}
      width={240}
      height={240}
      ref={ref}
    />
  );
}
const initial = view.parse({
  pop: 7,
  density: "medium",
  capital: true,
  flag: "#41c7c0",
});
const label = (id: string, b: Book) =>
  b.by[id]?.name ||
  (
    {
      city: "City center",
      settlement: "Independent settlement",
      ruin: "Ruins",
    } as Record<string, string>
  )[id] ||
  id;
const categories = [
  "city",
  ...types.slice(1).map((_, k) => "D" + (k + 1)),
  "settlement",
  "ruin",
];
function Audit() {
  const [report, set] = useState<Record<string, string>[]>([]),
    [status, say] = useState("");
  async function scan() {
    say("Checking artwork...");
    const rows: Record<string, string>[] = [],
      files = Object.entries(entries);
    let next = 0;
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        while (next < files.length) {
          const [id, url] = files[next++],
            img = new Image();
          img.src = url;
          try {
            await img.decode();
            if (img.naturalWidth !== 100 || img.naturalHeight !== 100)
              throw Error();
          } catch {
            const [category, era = "", size = ""] = id.split("_");
            const fallback = sources(
              view.parse({
                type: categories[Math.max(0, types.indexOf(category))],
                era: periods.find((x) => x === era),
                density: scales.find((x) => x === size),
              }),
              defaults,
            ).find((x) => x !== url);
            rows.push({
              id,
              url,
              category,
              era,
              size,
              uses: String(missingArt.get(url)?.uses || 0),
              fallback:
                missingArt.get(url)?.fallback ||
                (!types.includes(category)
                  ? "Optional overlay"
                  : fallback || "Legacy"),
              priority: types.includes(category) ? "High" : "Normal",
            });
          }
        }
      }),
    );
    set(rows);
    say(files.length + " checked / " + rows.length + " missing or invalid");
  }
  function download(format: string) {
    const text =
      format === "json"
        ? JSON.stringify(report, null, 2)
        : format === "txt"
          ? report.map((x) => x.url).join("\n")
          : [
              Object.keys(report[0]).join(","),
              ...report.map((x) => Object.values(x).join(",")),
            ].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = "missing-art." + format;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  return (
    <details>
      <summary>Asset inspection</summary>
      <button disabled={status.startsWith("Checking")} onClick={scan}>
        Check artwork
      </button>{" "}
      {status}
      {!!report.length && (
        <>
          {["json", "csv", "txt"].map((k) => (
            <button key={k} onClick={() => download(k)}>
              Export {k}
            </button>
          ))}
          <pre>{JSON.stringify(report, null, 2)}</pre>
        </>
      )}
    </details>
  );
}
export function ArchitectureGallery({
  b = standard,
  w,
  g,
  tile,
  change,
}: {
  b?: Book;
  w: World;
  g?: Game;
  tile?: number;
  change?: (key: number, entry?: Partial<View>) => void;
}) {
  const [at, select] = useState(tile ?? 0),
    [v, set] = useState<View>(() =>
      g?.nations[0].cities[0]
        ? resolveView(
            w,
            g,
            b,
            g.nations[0],
            g.nations[0].cities[0],
            "city",
            g.nations[0].cities[0].at,
          )
        : view.parse(w.architecture?.[tile ?? 0] ?? initial),
    ),
    [zoom, scale] = useState(60),
    [full, all] = useState(false),
    [search, filter] = useState(""),
    [status, note] = useState("");
  function update(patch: Partial<View>) {
    set({ ...v, ...patch });
    note("");
  }
  const options = b.items.filter((x) => belongs(b, x.id, v.type));
  const group = v.type === "city" || v.type === "settlement";
  function look(type: string) {
    update({
      type,
      landmarks: [],
      density: type === "city" ? density(v.pop) : "small",
      walls: false,
      capital: type === "city",
      school: "",
      faith: "",
      building: "",
      progress: 0,
    });
  }
  const items = (full ? categories : [v.type]).filter((id) =>
    label(id, b).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div className="architecture">
      <div className="arch-tools">
        <div>
          <Portrait v={v} zoom={zoom} />
          <strong>{label(v.type, b)}</strong>
          <small>{baseKey(v, defaults).replaceAll("_", " ")}</small>
          <a href={sources(v, defaults)[0]} download>
            Download SVG
          </a>
        </div>
        <div>
          <h3>Architecture studio</h3>
          {g && (
            <label>
              Inspect your empire{" "}
              <select
                value=""
                onChange={(e) => {
                  const [index, type] = e.target.value.split("/");
                  const n = g.nations[0],
                    c = n.cities[+index];
                  if (c)
                    set(
                      resolveView(
                        w,
                        g,
                        b,
                        n,
                        c,
                        type,
                        type === "city" ? c.at : c.sites[type],
                      ),
                    );
                }}
              >
                <option value="" disabled>
                  Select city or district
                </option>
                {g.nations[0].cities.flatMap((c, i) =>
                  [
                    "city",
                    ...Object.keys(c.sites).filter((k) => k.startsWith("D")),
                  ].map((k) => (
                    <option value={i + "/" + k} key={i + k}>
                      {c.name} / {label(k, b)}
                    </option>
                  )),
                )}
              </select>
            </label>
          )}
          <label>
            Subject{" "}
            <select value={v.type} onChange={(e) => look(e.target.value)}>
              {categories.map((k) => (
                <option value={k} key={k}>
                  {label(k, b)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Era{" "}
            <select
              value={v.era}
              onChange={(e) => update({ era: e.target.value as View["era"] })}
            >
              {periods.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          {v.type === "settlement" ? (
            <label>
              Stage {v.stage}
              <input
                type="range"
                min={0}
                max={4}
                value={v.stage}
                onChange={(e) => update({ stage: +e.target.value })}
              />
            </label>
          ) : group ? (
            <label>
              Population {v.pop}
              <input
                type="range"
                min={1}
                max={30}
                value={v.pop}
                onChange={(e) =>
                  update({
                    pop: +e.target.value,
                    density: density(+e.target.value),
                  })
                }
              />
            </label>
          ) : (
            <label>
              Development{" "}
              <select
                value={v.density}
                onChange={(e) =>
                  update({ density: e.target.value as View["density"] })
                }
              >
                {scales.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Condition {v.hp}%
            <input
              type="range"
              min={0}
              max={100}
              value={v.hp}
              onChange={(e) => update({ hp: +e.target.value })}
            />
          </label>
          <label>
            Construction {Math.round(v.progress * 100)}%
            <input
              type="range"
              min={0}
              max={100}
              value={v.progress * 100}
              onChange={(e) =>
                update({
                  progress: +e.target.value / 100,
                  building: +e.target.value ? "Project" : "",
                })
              }
            />
          </label>
          <label>
            Map zoom {zoom}
            <input
              type="range"
              min={16}
              max={86}
              value={zoom}
              onChange={(e) => scale(+e.target.value)}
            />
          </label>
          <label>
            Landscape{" "}
            <select
              value={v.style}
              onChange={(e) =>
                update({ style: e.target.value as View["style"] })
              }
            >
              {["Local", "Snow", "Desert", "Coastal", "Temperate"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Banner{" "}
            <input
              type="color"
              value={v.flag}
              onChange={(e) => update({ flag: e.target.value })}
            />
          </label>
          <label>
            Faith symbol{" "}
            <input
              size={3}
              maxLength={4}
              value={v.faith}
              onChange={(e) => update({ faith: e.target.value })}
            />
          </label>
          <div>
            {(
              [
                "capital",
                "walls",
                "protected",
                "future",
                "mirror",
                "pillaged",
              ] as const
            ).map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={v[k]}
                  onChange={() => update({ [k]: !v[k] })}
                />
                {k}
              </label>
            ))}
          </div>
          {!!options.length && (
            <details>
              <summary>
                Completed buildings and wonders ({v.landmarks.length})
              </summary>
              <div className="arch-choices">
                {options.map((d) => (
                  <label key={d.id}>
                    <input
                      type="checkbox"
                      checked={v.landmarks.includes(d.id)}
                      onChange={() => {
                        const ids = v.landmarks.includes(d.id)
                          ? v.landmarks.filter((k) => k !== d.id)
                          : [d.id, ...v.landmarks];
                        update({
                          landmarks: ids,
                          density: group ? v.density : development(ids.length),
                        });
                      }}
                    />
                    <img
                      alt=""
                      loading="lazy"
                      src={
                        wonderArt(d.id) ||
                        entries["building_" + d.id.toLowerCase()]
                      }
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            </details>
          )}
          {change && (
            <div>
              <p>
                Appearance override for an existing structure at this tile.
                Population, owner and production in the simulation stay
                unchanged.
              </p>
              <label>
                Tile{" "}
                <input
                  type="number"
                  value={at}
                  min={0}
                  max={w.tiles.length - 1}
                  onChange={(e) => {
                    const j = +e.target.value;
                    select(j);
                    if (w.architecture?.[j]) set(view.parse(w.architecture[j]));
                  }}
                />
              </label>
              <button
                disabled={!w.tiles[at]}
                onClick={() => {
                  const copy: Partial<View> = { ...v };
                  for (const k of [
                    "name",
                    "owner",
                    "followers",
                    "turn",
                    "anchor",
                    "pop",
                  ] as const)
                    delete copy[k];
                  change(at, copy);
                  note("Saved for tile " + at);
                }}
              >
                Apply appearance
              </button>
              <button
                onClick={() => {
                  change(at);
                  note("Restored automatic artwork");
                }}
              >
                Clear override
              </button>{" "}
              {status}
            </div>
          )}
        </div>
      </div>
      <h3>Era comparison</h3>
      <label>
        <input type="checkbox" checked={full} onChange={() => all(!full)} />
        All subjects
      </label>
      {full && (
        <input
          placeholder="Filter subjects"
          value={search}
          onChange={(e) => filter(e.target.value)}
        />
      )}
      {items.map((id) => (
        <section key={id}>
          <h4>{label(id, b)}</h4>
          <div className="arch-grid">
            {(id === "settlement"
              ? [0, 1, 2, 3, 4].map((stage) => ({
                  ...initial,
                  type: id,
                  stage,
                }))
              : id === "ruin"
                ? [{ ...initial, type: id }]
                : scales.slice(1).flatMap((density, i) =>
                    periods.map((era) => ({
                      ...initial,
                      type: id,
                      era,
                      density,
                      pop: [3, 7, 13][i],
                    })),
                  )
            ).map((x) => {
              const key = baseKey(x, defaults);
              return (
                <button
                  key={key}
                  onClick={() =>
                    set({ ...x, flag: v.flag, capital: id === "city" })
                  }
                >
                  <GameIcon
                    accent={v.flag}
                    src={entries[key]}
                    loading="lazy"
                    alt=""
                    onError={(e) => {
                      if (!e.currentTarget.src.endsWith("/game/city.svg"))
                        e.currentTarget.src = "/game/city.svg";
                    }}
                  />
                  {key.replaceAll("_", " ")}
                </button>
              );
            })}
          </div>
        </section>
      ))}
      {process.env.NODE_ENV === "development" && <Audit />}
    </div>
  );
}
