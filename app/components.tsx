import { definitions, lookupDefinition, resourceIssue } from "./engine/catalog";
import { useState, useRef, useEffect } from "react";
import { X, Search, ChevronDown, Check, SlidersHorizontal } from "lucide-react";
import {
  layers,
  Tile,
  World,
  getTileYields,
  fertility,
  fresh,
  getMovementCost,
} from "./engine/model";
import { terrains, resources, wonders, features, biomes } from "./engine/data";
import { set, useUI, Editor } from "./editor";
import { archetypes, schools, type Placement } from "./engine/frontier";
import FrontierRules from "../public/rules/frontier.json";
import { getNeighbors, getHexDistance, offset } from "./engine/hex";
import { score, breakdown } from "./engine/generate";
import { asset, useArt } from "./illustrations/library";
import { landscapePreview } from "./landscape";
export const choices: Record<string, string[]> = {
  Terrain: terrains,
  Fill: terrains,
  Elevation: [
    "Flatland",
    "Hills",
    "Plateau",
    "Mountains",
    "High Mountains",
    "Raise",
    "Lower",
    "Smooth",
    "Erode",
    "Temperature",
    "Moisture",
  ],
  Vegetation: ["Woods", "Rainforest", "Bamboo Forest", "Mangrove Forest"],
  Feature: features,
  Resource: resources,
  Wonder: wonders,
  Biome: biomes,
  Lock: [...layers, "Unlock"],
  River: [
    "River",
    "Major River",
    "Navigable River",
    "To sea",
    "To target",
    "Waterfall",
    "Reverse",
    "Remove",
  ],
  Cliff: ["Cliff", "Coastal Cliff", "Remove"],
  Region: [
    "Radius",
    "Connected",
    "Island",
    "Resource match",
    "Climate match",
    "Watershed",
    "Rectangle",
    "Lasso",
  ],
  Eraser: ["Everything", "Features", "Resource", "Wonder", "Start", "Rivers"],
  Start: ["Civilization", "Settlement", "Neutral"],
};
export function choose(tool: string) {
  set({
    pasting: false,
    tool,
    item: choices[tool]?.[0] ?? "",
    panel: tool !== "Pan",
    message: "",
  });
}
import { Seal } from "./illustrations/Seal";
export function Vista({ i }: { i: number }) {
  const version = useArt((s) => s.version);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.resetTransform();
    const img = asset("Swatch", terrains[i]);
    if (img) {
      c.clearRect(0, 0, 480, 240);
      c.drawImage(img, 0, 0, 480, 240);
    } else landscapePreview(c, i);
  }, [i, version]);
  return <canvas width="480" height="240" aria-hidden ref={ref} />;
}
export function Range({
  title,
  value,
  max,
  on,
  min = 0,
  unit = "",
}: {
  title: string;
  value: number;
  max: number;
  min?: number;
  unit?: string;
  on: (n: number) => void;
}) {
  return (
    <label className="range">
      <div>
        {title}
        <b>
          {value}
          {unit}
        </b>
      </div>
      <input
        aria-label={title}
        type="range"
        style={{
          background: `linear-gradient(90deg,var(--gold) ${((value - min) / (max - min)) * 100}%,var(--line) 0)`,
        }}
        value={value}
        min={min}
        max={max}
        onChange={(e) => on(+e.target.value)}
      />
    </label>
  );
}
export function Panel({ ed }: { ed: Editor }) {
  const { tool, item, selection, radius, strength, mode, sandbox } = useUI(),
    [q, search] = useState("");
  const list = ["Resource", "Wonder"].includes(tool)
      ? definitions(ed.w)
          .filter((d) => d.enabled && d.kind === tool)
          .map((d) => d.name)
      : choices[tool],
    w = ed.w,
    t = w.tiles[selection[0]];
  const brush = ![
    "Select",
    "Pan",
    "Measure",
    "Eyedropper",
    "Region",
    "Wonder",
    "Start",
    "Name",
    "River",
    "Cliff",
    "Fill",
  ].includes(tool);
  return (
    <aside className="panel surface" data-tool={tool}>
      <h3>
        {tool}
        {brush && tool !== "Eraser"
          ? " Brush"
          : tool === "Select"
            ? " tile"
            : ""}
        <button title="Collapse panel" onClick={() => set({ panel: false })}>
          <X />
        </button>
      </h3>
      {tool === "Select" &&
        (t ? (
          <Inspector t={t} ed={ed} />
        ) : (
          <p>Click a hex to inspect it. Shift-click to add tiles.</p>
        ))}
      {(tool === "Wonder" || tool === "Region") && (
        <div>
          <button onClick={() => set((s) => ({ turn: (s.turn + 1) % 6 }))}>
            Rotate {useUI.getState().turn * 60}°
          </button>
          <button onClick={() => set((s) => ({ mirror: !s.mirror }))}>
            Mirror {useUI.getState().mirror ? "on" : "off"}
          </button>
        </div>
      )}
      {tool === "Measure" && (
        <p>
          {selection.length === 2
            ? getHexDistance(w, t, w.tiles[selection[1]]) + " hexes"
            : "Select two tiles to measure distance."}
        </p>
      )}
      {tool === "Resource" && <Habitat w={w} item={item} />}
      {tool === "River" && (
        <input
          placeholder="River name"
          value={useUI.getState().edgeName}
          onChange={(e) => set({ edgeName: e.target.value })}
        />
      )}
      {tool === "Name" && (
        <input
          placeholder="Region name"
          value={item}
          onChange={(e) => set({ item: e.target.value })}
        />
      )}
      {tool === "Region" && (
        <button
          onClick={() => {
            if (!localStorage.stamp)
              return set({ message: "Save a selection first" });
            ed.clip = JSON.parse(localStorage.stamp);
            set({ pasting: true });
          }}
        >
          Load stamp
        </button>
      )}
      {tool === "Eyedropper" && <p>Pick a tile to sample its terrain.</p>}
      {list &&
        (list.length >= 8 || tool === "Resource" || tool === "Wonder" ? (
          <>
            <label className="search">
              <Search />
              <input
                placeholder={
                  "Search " +
                  (tool === "Fill" ? "terrain" : tool.toLowerCase()) +
                  "…"
                }
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <div
              className={
                list === terrains
                  ? "swatches"
                  : tool === "Wonder"
                    ? "art-list scenes"
                    : tool === "Resource"
                      ? "art-list coins"
                      : "options"
              }
            >
              {list
                .filter((f) => f.toLowerCase().includes(q.toLowerCase()))
                .map((f) => (
                  <button
                    className={item === f ? "active" : ""}
                    key={f}
                    title={lookupDefinition(w, f)?.description ?? f}
                    onClick={() => set({ item: f })}
                  >
                    {(tool === "Wonder" || tool === "Resource") && (
                      <Seal kind={tool} name={f} scene={tool === "Wonder"} />
                    )}
                    {list === terrains && <Vista i={terrains.indexOf(f)} />}
                    <span>{f}</span>
                    {item === f && <Check />}
                  </button>
                ))}
            </div>
          </>
        ) : (
          <select
            aria-label={tool}
            value={item}
            onChange={(e) => set({ item: e.target.value })}
          >
            {list.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        ))}
      {(brush || tool === "Region") && (
        <>
          <hr />
          <Range
            title="Brush radius"
            max={20}
            unit=" hex"
            value={radius}
            on={(radius) => set({ radius })}
          />
        </>
      )}
      {(brush || tool === "River") && (
        <Range
          title={tool === "River" ? "Discharge" : "Strength"}
          max={100}
          min={1}
          unit="%"
          value={strength}
          on={(strength) => set({ strength })}
        />
      )}
      {brush && (
        <details>
          <summary>
            <SlidersHorizontal /> Brush settings <ChevronDown />
          </summary>
          <Range
            title="Falloff"
            value={useUI.getState().falloff}
            max={100}
            unit="%"
            on={(falloff) => set({ falloff })}
          />
          <select
            value={useUI.getState().pattern}
            onChange={(e) => set({ pattern: e.target.value })}
          >
            <option>Uniform</option>
            <option>Noise</option>
          </select>
          <select value={mode} onChange={(e) => set({ mode: e.target.value })}>
            {["Replace all", "Matching terrain", "Empty only"].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <label>
            <input
              type="checkbox"
              checked={sandbox}
              onChange={() => set({ sandbox: !sandbox })}
            />{" "}
            Sandbox
          </label>
        </details>
      )}
      {selection.length > 0 && ["Region", "Select"].includes(tool) && (
        <div>
          <p>{selection.length} selected</p>
          <button
            onClick={() => {
              ed.clip = selection.map((i) => w.tiles[i]);
              set({ pasting: true, message: "Click to paste · Esc to cancel" });
            }}
          >
            Copy & place
          </button>
          <button
            onClick={() =>
              (localStorage.stamp = JSON.stringify(
                selection.map((i) => w.tiles[i]),
              ))
            }
          >
            Save stamp
          </button>
          {[true, false].map((lock) => (
            <button
              key={+lock}
              onClick={() => {
                for (const id of selection)
                  ed.update(w.tiles[id], { locks: lock ? [...layers] : [] });
                ed.commit();
              }}
            >
              {lock ? "Lock" : "Unlock"}
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
function Habitat({ w, item }: { w: World; item: string }) {
  const d = lookupDefinition(w, item);
  if (!d) return null;
  return (
    <p className="habitat">
      <strong>{item}</strong> · {d.terrain.join(", ")}
      {(d.minTemp > -90 || d.maxTemp < 90) && (
        <>
          <br />
          {d.minTemp}–{d.maxTemp} °C · {d.minMoisture}–{d.maxMoisture}% moisture
        </>
      )}
      {d.required.length > 0 && (
        <>
          <br />
          Requires {d.required.join(", ")}
        </>
      )}
      {item === "Timber" && (
        <>
          <br />
          Requires forest
        </>
      )}
      {d.excluded.length > 0 && (
        <>
          <br />
          Excludes {d.excluded.join(", ")}
        </>
      )}
    </p>
  );
}
function SettlementEditor({ t, ed }: { t: Tile; ed: Editor }) {
  const x = t.outpost,
    w = ed.w;
  const coast = getNeighbors(w, t).some((j) =>
    ["Ocean", "Coast"].includes(w.tiles[j].terrain),
  );
  const problem = t.locks.includes("Starts")
    ? "Unlock starts first"
    : !Number.isFinite(getMovementCost(t)) ||
        t.resource ||
        t.wonder ||
        t.terrain === "Snow" ||
        !getTileYields(t).food
      ? "Choose fertile, open land without a resource or wonder"
      : w.tiles.some((o) => o !== t && o.outpost && getHexDistance(w, t, o) < 4)
        ? "Keep four hexes between communities"
        : "";
  function update(p?: Partial<Placement>) {
    const value: Placement | undefined = p
      ? { stage: 0, type: "Agricultural", name: "", ...x, ...p }
      : undefined;
    ed.update(t, { outpost: value, start: value ? "Settlement" : "" });
    ed.commit();
  }
  return (
    <details open={!!x}>
      <summary>Independent faction</summary>
      {problem && <p>{problem}</p>}
      {!x ? (
        <button disabled={!!problem} onClick={() => update({})}>
          Place camp
        </button>
      ) : (
        <>
          <label>
            Stage
            <select
              value={x.stage}
              onChange={(e) => update({ stage: +e.target.value })}
            >
              {FrontierRules.stages.map((s, i) => (
                <option value={i} key={i}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Community name
            <input
              placeholder="Automatic"
              maxLength={36}
              value={x.name}
              onChange={(e) => update({ name: e.target.value })}
            />
          </label>
          <label>
            Archetype
            <select
              value={x.type}
              onChange={(e) =>
                update({ type: e.target.value as Placement["type"] })
              }
            >
              {archetypes.map((a) => (
                <option disabled={a === "Maritime" && !coast} key={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>
          <label>
            Population
            <input
              type="number"
              min={1}
              max={30}
              value={x.pop ?? x.stage + 1}
              onChange={(e) =>
                update({
                  pop: Math.min(30, Math.max(1, Math.floor(+e.target.value))),
                })
              }
            />
          </label>
          <label>
            Specialization
            <select
              value={x.school ?? ""}
              onChange={(e) =>
                update({
                  school: (e.target.value || undefined) as Placement["school"],
                })
              }
            >
              <option value="">Automatic</option>
              {schools.map((s) => (
                <option disabled={s === "Maritime" && !coast} key={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            Banner
            <input
              type="color"
              value={x.color ?? FrontierRules.colors[0]}
              onChange={(e) => update({ color: e.target.value })}
            />
          </label>
          <button onClick={() => update()}>Remove community</button>
        </>
      )}
    </details>
  );
}
function Inspector({ t, ed }: { t: Tile; ed: Editor }) {
  return (
    <div className="inspector">
      <SettlementEditor key={t.id} t={t} ed={ed} />
      {t.wonder && (
        <div className="art-focus">
          <Seal kind="Wonder" name={t.wonder} scene />
          <strong>{t.wonder}</strong>
        </div>
      )}
      {t.resource && (
        <div className="art-focus">
          <Seal kind="Resource" name={t.resource} />
          <strong>{t.resource}</strong>
        </div>
      )}
      <b>
        {t.terrain} · {offset(t)}, {t.r}
      </b>
      {(
        [
          "name",
          "notes",
          "temperature",
          "moisture",
          "rainfall",
          "elevation",
          "terrain",
          "biome",
          "relief",
          "wonder",
          "resource",
          "start",
        ] as const
      ).map((k) => {
        const list = (
          {
            terrain: terrains,
            biome: biomes,
            relief: choices.Elevation.slice(0, 5),
            resource: [
              "",
              ...definitions(ed.w)
                .filter(
                  (d) =>
                    d.kind === "Resource" &&
                    (d.enabled || t.resource === d.name),
                )
                .map((d) => d.name),
            ],
            wonder: ["", ...wonders],
          } as Record<string, string[]>
        )[k];
        const change = (v: string) => {
          ed.update(t, { [k]: typeof t[k] === "number" ? +v : v });
          ed.commit();
        };
        return (
          <label key={k}>
            {k}
            {list ? (
              <select value={t[k]} onChange={(e) => change(e.target.value)}>
                {list.map((f) => (
                  <option
                    key={f}
                    disabled={
                      k === "resource" &&
                      !useUI.getState().sandbox &&
                      !!resourceIssue(ed.w, t, f)
                    }
                  >
                    {f}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type={typeof t[k] === "number" ? "number" : "text"}
                value={t[k]}
                onChange={(e) => change(e.target.value)}
              />
            )}
          </label>
        );
      })}
      <p>
        {t.features.join(", ")}
        <br />
        Plate {t.plate} · Landmass {t.landmass}
        <br />
        Watershed {t.watershed} · Fertility {fertility(t)}
        <br />
        Fresh water {fresh(ed.w, t) ? "yes" : "no"} · Cost {getMovementCost(t)}
        <br />
        Start score {score(ed.w, t)}/100
        <br />
        {Object.entries(breakdown(ed.w, t))
          .map(([k, v]) => k + " " + v)
          .join(" · ")}
        <br />
        Yields ·{" "}
        {Object.entries(getTileYields(t))
          .map(([k, v]) => k + " " + v)
          .join(" · ")}
        <br />
        {t.locks.join(", ")}
      </p>
    </div>
  );
}
