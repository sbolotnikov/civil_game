import { modes } from "./engine/distribution";
import { useState } from "react";
import { ChevronDown, Dices, RotateCcw } from "lucide-react";
import { catalog } from "./engine/catalog";
import { templates } from "./engine/data";
import { Settings, Layer, layers, defaults } from "./engine/model";
import { Range, Vista } from "./components";
const sizes = [
  "Micro",
  "Duel",
  "Tiny",
  "Small",
  "Standard",
  "Large",
  "Huge",
  "Giant",
  "Epic",
  "Massive",
];
const dims = [
  [32, 20],
  [44, 28],
  [60, 38],
  [74, 46],
  [84, 54],
  [96, 60],
  [106, 66],
  [160, 100],
  [240, 150],
  [320, 200],
];
const descriptions = [
  "Several large continents separated by oceans.",
  "One dominant connected landmass.",
  "Numerous islands and island chains.",
  "Multiple medium-sized landmasses.",
  "Irregular and unpredictable geography.",
  "Large central sea surrounded by land.",
  "Large interconnected seas, peninsulas and islands.",
  "Varied continents, climate zones and mountain belts.",
  "Two regions, with civilizations starting in the western region.",
  "Large landmasses containing multiple inland seas.",
  "Ocean-dominated geography.",
  "Mountainous terrain with elevated plateaus.",
  "Arid geography with rare fertile regions.",
  "Extended polar regions and colder climates.",
  "Warm temperatures and abundant vegetation.",
  "Circular landmass surrounding an inland ocean.",
  "Two major landmasses with optional symmetry.",
  "Competitive geography with equitable starting regions.",
  "Pick a map type from the seed.",
  "Completely editable empty map.",
  "Design a world with the settings below.",
];
type Controls = { settings: Settings; edit: (v: Partial<Settings>) => void };
function Quick({ settings: s, edit }: Controls) {
  const limit = Math.min(
    100,
    [
      ...(s.custom || []),
      ...catalog.filter((d) => !s.custom?.some((a) => a.name === d.name)),
    ].filter(
      (d) =>
        d.kind === "Wonder" &&
        d.enabled &&
        d.weight > 0 &&
        (s.legendary || d.category !== "Legendary"),
    ).length,
  );
  function group(
    title: string,
    entries: [string, Partial<Settings>, number?][],
  ) {
    return (
      <section>
        <h4>{title}</h4>
        <div className="seg" role="group" aria-label={title}>
          {entries.map(([label, patch, i]) => (
            <button
              key={label}
              type="button"
              aria-pressed={Object.entries(patch).every(
                ([k, v]) => s[k as keyof Settings] === v,
              )}
              onClick={() => edit(patch)}
            >
              {i !== undefined && <Vista i={i} />}
              {label}
            </button>
          ))}
        </div>
      </section>
    );
  }
  return (
    <div className="quick">
      {group("Climate", [
        ["Dry", { rain: 31, humidity: 34, rivers: 33, lakes: 8 }, 2],
        ["Temperate", { rain: 55, humidity: 50, rivers: 74, lakes: 20 }, 0],
        ["Wet", { rain: 78, humidity: 65, rivers: 95, lakes: 62 }, 7],
      ])}
      {group("Terrain", [
        [
          "More plains",
          { mountains: 6, hills: 10, activity: 24, plains: 90 },
          1,
        ],
        ["Balanced", { mountains: 30, hills: 36, activity: 55, plains: 56 }, 3],
        [
          "More mountains",
          { mountains: 65, hills: 55, activity: 72, plains: 46 },
          4,
        ],
      ])}
      {group("Resource distribution", [
        ["Balanced", modes.Balanced],
        ["Abundant", modes.Abundant],
        ["Regional", modes.Regional],
      ])}
      {group("Resource density", [
        ["None", { abundance: 0 }],
        ["Scarce", { abundance: 15 }],
        ["Standard", { abundance: 38 }],
        ["Rich", { abundance: 80 }],
      ])}
      <p>
        {!s.abundance
          ? "No resources, including near starts."
          : s.regional >= 80
            ? "Regional deposits favor trade and expansion."
            : s.abundance >= 70
              ? "More deposits and shorter supply trips."
              : "Local essentials with distinct regional specialties."}
      </p>
      <section className="wonder-total">
        <Range
          title="Natural wonders"
          value={s.wonderCount}
          max={Math.max(1, limit)}
          on={(wonderCount) => edit({ wonderCount })}
        />
        <input
          type="number"
          aria-label="Wonder count"
          min={0}
          max={limit}
          required
          value={s.wonderCount}
          onChange={(e) => edit({ wonderCount: +e.target.value })}
        />
      </section>
      <small>
        Placement depends on compatible sites and spacing. Set to 0 to disable.
      </small>
    </div>
  );
}
export function Generator({
  initial,
  regen,
  run,
}: {
  initial: Settings;
  regen: boolean;
  run: (s: Settings, l: Layer[]) => void;
}) {
  const [s, update] = useState(initial),
    [ls, select] = useState<Layer[]>([...layers]);
  const edit = (v: Partial<Settings>) => update({ ...s, ...v });
  const n = s.width * s.height;
  const [customSize, setCustomSize] = useState(
    !dims.some(([a, b]) => a === s.width && b === s.height),
  );
  return (
    <form
      className="generator"
      onSubmit={(e) => {
        e.preventDefault();
        run(s, ls);
      }}
    >
      {regen && (
        <fieldset>
          <legend>Affected layers · locked values preserved</legend>
          {layers.map((l) => (
            <label key={l}>
              <input
                type="checkbox"
                checked={ls.includes(l)}
                onChange={() =>
                  select(
                    ls.includes(l) ? ls.filter((a) => a !== l) : ls.concat(l),
                  )
                }
              />
              {l}
            </label>
          ))}
        </fieldset>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label>
          World name
          <input
            required
            value={s.name}
            onChange={(e) => edit({ name: e.target.value })}
          />
        </label>
        <label>
          Seed
          <div className="flex">
            <input
              required
              value={s.seed}
              onChange={(e) => edit({ seed: e.target.value })}
            />
            <button
              type="button"
              title="Random seed"
              onClick={() =>
                edit({ seed: String(Math.floor(Math.random() * 1e8)) })
              }
            >
              <Dices />
            </button>
          </div>
        </label>
        <label>
          Template
          <select
            value={s.template}
            onChange={(e) => edit({ template: +e.target.value })}
          >
            {templates.map((f, i) => (
              <option key={f} value={i}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label>
          Map size
          <select
            disabled={regen}
            value={
              customSize
                ? -1
                : dims.findIndex(([a, b]) => a === s.width && b === s.height)
            }
            onChange={(e) => {
              setCustomSize(e.target.value === "-1");
              const [width, height] = dims[+e.target.value] ?? [
                s.width,
                s.height,
              ];
              edit({ width, height });
            }}
          >
            {dims.map(([a, b], i) => (
              <option key={a} value={i}>
                {sizes[i]} · {a} × {b}
              </option>
            ))}
            <option value="-1">Custom</option>
          </select>
        </label>
        {!regen &&
          customSize &&
          (["width", "height"] as const).map((k) => (
            <label key={k}>
              {k}
              <input
                type="number"
                min="8"
                max={k === "width" ? 400 : 250}
                required
                disabled={regen}
                value={s[k]}
                onChange={(e) => edit({ [k]: +e.target.value })}
              />
            </label>
          ))}
      </div>
      <div className="gen-info">
        {descriptions[s.template]} <strong>{n.toLocaleString()} hexes</strong>
      </div>
      {!regen && (
        <div className="seg sizes" aria-label="Quick sizes">
          {[4, 7, 8, 9].map((i, j) => {
            const [width, height] = dims[i];
            return (
              <button
                type="button"
                key={i}
                aria-pressed={width === s.width && height === s.height}
                onClick={() => {
                  setCustomSize(false);
                  edit({ width, height });
                }}
              >
                {["Standard", "Big", "Bigger", "Biggest"][j]}
                <small>
                  {width} × {height}
                </small>
              </button>
            );
          })}
        </div>
      )}
      {s.template !== 19 && <Quick settings={s} edit={edit} />}
      <div className="grid grid-cols-2 gap-3">
        <label>
          <input
            type="checkbox"
            checked={s.wrapX}
            onChange={() => edit({ wrapX: !s.wrapX })}
          />{" "}
          Horizontal wrap
        </label>
        <label>
          <input
            type="checkbox"
            checked={s.symmetry}
            onChange={() => edit({ symmetry: !s.symmetry })}
          />{" "}
          Mirror elevation
        </label>
      </div>
      <details>
        <summary>
          Distribution & preferences
          <ChevronDown />
        </summary>
        <label>
          Wind
          <select
            value={s.wind}
            onChange={(e) => edit({ wind: +e.target.value })}
          >
            <option value="1">West to east</option>
            <option value="-1">East to west</option>
          </select>
        </label>
        <label>
          Start preference
          <select
            value={s.preference}
            onChange={(e) => edit({ preference: e.target.value })}
          >
            {[
              "Balanced",
              "Coastal",
              "River",
              "Mountain",
              "Desert",
              "Forest",
              "Tropical",
              "Tundra",
              "Plains",
              "Grassland",
              "Island",
            ].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          Balance
          <select
            value={s.balance}
            onChange={(e) => edit({ balance: e.target.value })}
          >
            {[
              "Balanced",
              "Random",
              "Competitive",
              "Challenging",
              "Legendary",
              "Historical",
            ].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={s.essential}
            onChange={() => edit({ essential: !s.essential })}
          />{" "}
          Essential resources{" "}
        </label>
        <label>
          <input
            type="checkbox"
            checked={s.legendary}
            onChange={() => edit({ legendary: !s.legendary })}
          />{" "}
          Legendary wonders
        </label>
      </details>
      <p>
        {n.toLocaleString()} hexes · ~{Math.ceil(n * 0.003)} MB working estimate
        · {n > 15000 ? "High" : "Standard"} complexity
      </p>
      {Object.entries({
        Geology: [
          "continents",
          "plates",
          "activity",
          "mountains",
          "plains",
          "hills",
          "detail",
          "age",
          "rangeLength",
          "plateaus",
          "volcanoes",
          "variation",
          "islands",
          "chains",
        ],
        Oceans: [
          "land",
          "shelf",
          "seaLevel",
          "depth",
          "lakeSize",
          "lakes",
          "reefs",
        ],
        Climate: [
          "heat",
          "rain",
          "trees",
          "equator",
          "polar",
          "humidity",
          "variability",
          "desert",
          "snow",
          "seasons",
        ],
        Hydrology: [
          "rivers",
          "riverLength",
          "branching",
          "major",
          "wetlands",
          "oases",
          "floodplain",
        ],
        Resources: [
          "abundance",
          "bonus",
          "strategic",
          "luxury",
          "regional",
          "clustering",
        ],
        "Wonders & settlement": ["spacing", "civs", "towns", "radius"],
      }).map(([title, fields]) => (
        <details key={title}>
          <summary>
            {title}
            <ChevronDown />
          </summary>
          {fields.map((f) => {
            const k = f as keyof typeof defaults;
            return (
              <div className="flex items-center" key={f}>
                <Range
                  title={f}
                  value={+s[k]}
                  min={
                    f === "polar"
                      ? -60
                      : f === "radius"
                        ? 1
                        : f === "plates"
                          ? 2
                          : ["shelf", "continents"].includes(f)
                            ? 1
                            : 0
                  }
                  max={
                    f === "polar"
                      ? 20
                      : f === "radius"
                        ? 5
                        : f === "shelf"
                          ? 5
                          : f === "continents"
                            ? 10
                            : 100
                  }
                  on={(n) => edit({ [k]: n })}
                />
                <button
                  type="button"
                  title={"Reset " + f}
                  onClick={() => edit({ [k]: defaults[k] })}
                >
                  <RotateCcw />
                </button>
              </div>
            );
          })}
        </details>
      ))}
      <div className="gen-actions">
        <button
          type="button"
          onClick={() => (localStorage.preset = JSON.stringify(s))}
        >
          Save preset
        </button>
        <button
          type="button"
          onClick={() => {
            const preset = {
              ...defaults,
              ...JSON.parse(localStorage.preset || JSON.stringify(defaults)),
              ...(regen ? { width: s.width, height: s.height } : {}),
            };
            update(preset);
            setCustomSize(
              !dims.some(([a, b]) => a === preset.width && b === preset.height),
            );
          }}
        >
          Load preset
        </button>
        <button className="gold ml-auto" disabled={!ls.length}>
          {regen ? "Preview" : "Generate world"}
        </button>
      </div>
    </form>
  );
}
