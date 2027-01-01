import { presets, type Preset } from "./motion";
import { broken } from "./condition";
import { commodity, canonical } from "../engine/commodities";
import { useState } from "react";
import type { Game } from "./engine";
import type { Book } from "./rules";
import { getTileYields, type Tile } from "../engine/model";
import L from "../../public/locales/en/layers.json";
export const defaults = {
  heritage: false,
  faith: false,
  production: false,
  food: false,
  gold: false,
  borders: true,
  interiors: false,
  resources: true,
  wonders: true,
  improvements: true,
  freight: false,
  roads: true,
  units: true,
  grid: false,
  rivers: true,
  dynamic: true,
  evolution: true,
  density: true,
  development: true,
  landmarks: true,
  construction: true,
  damage: true,
  banners: true,
  architectureFaith: true,
  simpleArt: false,
};
export type Layers = typeof defaults;
const keys = Object.keys(defaults) as (keyof Layers)[];
const storage = "empires.layers.v1";
export function useLayers() {
  const [layers, set] = useState(() => {
    const settings = { ...defaults };
    try {
      const raw = JSON.parse(localStorage.getItem(storage) || "{}");
      for (const k of keys)
        if (typeof raw[k] === "boolean") settings[k] = raw[k];
    } catch {}
    return settings;
  });
  function update(next: Layers) {
    set(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {}
  }
  return { layers, update };
}
export const yields = ["production", "food", "gold"] as const;
export const markers = { food: "leaf", production: "gear", gold: "gold" };
export function LayerMenu({
  quality,
  choose,
  debug,
  diagnose,
  layers,
  update,
}: {
  quality: Preset;
  choose: (v: Preset) => void;
  debug: boolean;
  diagnose: (v: boolean) => void;
  layers: Layers;
  update: (v: Layers) => void;
}) {
  const [open, toggle] = useState(false);
  return (
    <div
      className="layer-control"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      <button aria-expanded={open} onClick={() => toggle(!open)}>
        {L.layers} {open ? "\u2212" : "+"}
      </button>
      {open && (
        <div className="layer-options">
          <label>
            Graphics
            <select
              aria-label="Graphics quality"
              value={quality}
              onChange={(e) => choose(e.target.value as Preset)}
            >
              {presets.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          {process.env.NODE_ENV === "development" && (
            <label>
              Animation diagnostics
              <input
                type="checkbox"
                checked={debug}
                onChange={(e) => diagnose(e.target.checked)}
              />
            </label>
          )}
          {keys.map((k) => (
            <label key={k}>
              {k in markers && (
                <img
                  alt=""
                  src={"/game/" + markers[k as keyof typeof markers] + ".svg"}
                />
              )}
              {L[k]}
              <input
                type="checkbox"
                role="switch"
                checked={layers[k]}
                onChange={() => update({ ...layers, [k]: !layers[k] })}
              />
            </label>
          ))}
          <small>{L.hint}</small>
          <button onClick={() => update(defaults)}>{L.reset}</button>
        </div>
      )}
    </div>
  );
}
export function output(t: Tile, g: Game, b: Book) {
  const n = g.nations[0],
    base = getTileYields(t),
    values = { production: base.production, food: base.food, gold: 0 };
  if (broken(g, t.id, g.tiles[t.id])) return values;
  const supply = t.resource
    ? b.items.find(
        (d) => d.kind === "Supply" && d.name === canonical(t.resource),
      )
    : undefined;
  for (const d of [supply, b.by[g.tiles[t.id]]]) {
    if (
      !d ||
      d.disabled ||
      (d.kind === "Supply" && !d.requires.every((k) => n.known.includes(k)))
    )
      continue;
    if (d.kind === "Supply") {
      const good = commodity(t.resource);
      if (
        g.economy.depletion &&
        good &&
        !good.renewable &&
        g.deposits[t.id]?.left === 0 &&
        g.deposits[t.id]?.turn !== g.turn
      )
        continue;
      if (good?.category === "Bonus")
        values[t.resource === "Cotton" ? "production" : "food"]++;
    }
    for (const m of d.mods) {
      const key = m.key.toLowerCase();
      if (
        m.op === "+" &&
        !m.condition &&
        (key === "production" || key === "food" || key === "gold")
      )
        values[key] += m.value;
    }
  }
  return values;
}
