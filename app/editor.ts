import {
  Settings,
  World,
  Tile,
  Layer,
  keys,
  water,
  suitable,
  fresh,
} from "./engine/model";
import {
  getHexDistance,
  getNeighbors,
  getConnectedRegion,
  getTilesInRadius,
  dirs,
  index,
} from "./engine/hex";
import { calculateRiverRoute } from "./engine/drain";
import { lookupDefinition, footprint, resourceIssue } from "./engine/catalog";
import { pastePlan } from "./engine/selection";
import { createNoise2D } from "simplex-noise";
import { random } from "./engine/generate";
import { create } from "zustand";
export const tools = [
  "Select",
  "Pan",
  "Terrain",
  "Elevation",
  "Biome",
  "Vegetation",
  "Feature",
  "Resource",
  "Wonder",
  "River",
  "Lake",
  "Cliff",
  "Eraser",
  "Fill",
  "Eyedropper",
  "Region",
  "Start",
  "Name",
  "Measure",
  "Lock",
];
export const useUI = create(() => ({
  pasting: false,
  falloff: 0,
  pattern: "Uniform",
  edgeName: "",
  turn: 0,
  mirror: false,
  tool: "Terrain",
  item: "Grassland",
  radius: 1,
  strength: 100,
  mode: "Replace all",
  sandbox: false,
  selection: [] as number[],
  message: "",
  panel: true,
  revision: 0,
}));
export const set = useUI.setState;
type Patch = { settings?: [Settings, Settings]; before: Tile[]; after: Tile[] };
export class Editor {
  clip: Tile[] = [];
  undo: Patch[] = [];
  redo: Patch[] = [];
  pending = new Map<number, Tile>();
  dirty = new Set<number>();
  anchor = -1;
  noise = createNoise2D(random("brush"));
  constructor(public w: World) {}
  update(t: Tile, changes: Partial<Tile>) {
    const a = { ...t, ...changes };
    if ("start" in changes && !changes.outpost) a.outpost = undefined;
    for (const l of t.locks)
      for (const k of keys[l]) Object.assign(a, { [k]: t[k] });
    if (
      this.w.tiles[t.id].locks.includes("Geography") &&
      a.terrain !== this.w.tiles[t.id].terrain
    )
      return;
    const habitatChanged =
      a.terrain !== t.terrain ||
      a.features !== t.features ||
      a.relief !== t.relief ||
      a.temperature !== t.temperature ||
      a.moisture !== t.moisture ||
      a.biome !== t.biome;
    if (a.resource && (a.resource !== t.resource || habitatChanged)) {
      const issue = resourceIssue(this.w, a);
      if (issue) {
        const msg = a.resource + " · " + issue;
        if (useUI.getState().sandbox) set({ message: "Sandbox · " + msg });
        else if (t.locks.includes("Resources"))
          return set({ message: "Locked " + msg });
        else if (a.resource !== t.resource) return set({ message: msg });
        else a.resource = "";
      }
    }
    if (!this.pending.has(t.id)) this.pending.set(t.id, t);
    this.w.tiles[t.id] = a;
    this.dirty.add(t.id);
  }
  commit(settings?: [Settings, Settings]) {
    if (!this.pending.size) return;
    this.undo.push({
      settings,
      before: [...this.pending.values()],
      after: [...this.pending.keys()].map((i) => this.w.tiles[i]),
    });
    this.pending.clear();
    this.redo = [];
    if (this.undo.length > 150) this.undo.shift();
    set((s) => ({ revision: s.revision + 1 }));
  }
  history(back: boolean) {
    this.commit();
    const p = (back ? this.undo : this.redo).pop();
    if (!p) return;
    if (p.settings) {
      Object.assign(this.w, p.settings[back ? 0 : 1]);
      for (const t of this.w.tiles) this.dirty.add(t.id);
    }
    for (const t of back ? p.before : p.after) {
      this.w.tiles[t.id] = t;
      this.dirty.add(t.id);
    }
    (back ? this.redo : this.undo).push(p);
    set((s) => ({ revision: s.revision + 1 }));
  }
  area(t: Tile) {
    const { tool, radius, item } = useUI.getState(),
      w = this.w;
    if (tool === "Wonder") {
      const d = lookupDefinition(w, item);
      if (d)
        return footprint(
          w,
          t,
          d,
          useUI.getState().turn,
          useUI.getState().mirror,
        ).ids.filter((i) => i >= 0);
    }
    if (tool === "Region" && ["Rectangle", "Lasso"].includes(item))
      return [t.id];
    if (tool === "Region" && item === "Watershed")
      return w.tiles
        .filter((a) => a.watershed === t.watershed && a.watershed)
        .map((a) => a.id);
    if (tool === "Region" && item === "Climate match")
      return w.tiles
        .filter(
          (a) =>
            Math.abs(a.temperature - t.temperature) <= 3 &&
            Math.abs(a.moisture - t.moisture) < 8,
        )
        .map((a) => a.id);
    if (tool === "Fill" || (tool === "Region" && item !== "Radius"))
      return item === "Resource match"
        ? w.tiles.filter((a) => a.resource === t.resource).map((a) => a.id)
        : getConnectedRegion(w, t.id, (i) =>
            item === "Island"
              ? water(t) === water(w.tiles[i])
              : w.tiles[i].terrain === t.terrain,
          );
    return getTilesInRadius(
      w,
      t,
      ["Select", "Wonder", "Measure", "Eyedropper", "Start", "Name"].includes(
        tool,
      )
        ? 0
        : radius,
    );
  }
  paint(t: Tile, d: number, shift: boolean) {
    const { tool, item, strength, mode, sandbox, selection } = useUI.getState(),
      w = this.w;
    if (useUI.getState().pasting) {
      const { turn, mirror } = useUI.getState();
      const plan = pastePlan(w, this.clip, t, turn, mirror);
      if (plan.some((p) => !p.target))
        return set({ message: "Paste exceeds map boundary" });
      for (const { source, target } of plan)
        this.update(target, {
          ...source,
          q: target.q,
          r: target.r,
          id: target.id,
          locks: target.locks,
        });
      return set({ selection: plan.map((p) => p.target.id), pasting: false });
    }
    if (tool === "Eyedropper")
      return set({ turn: 0, mirror: false, tool: "Terrain", item: t.terrain });
    if (tool === "River" && item !== "To target") this.anchor = -1;
    if (tool === "Measure")
      return set({
        selection: selection.length === 1 ? [selection[0], t.id] : [t.id],
      });
    if (tool === "River" || tool === "Cliff") {
      const edge = (a: Tile, k: number, reverse = false) => {
        const edges = { ...a.edges };
        if (item === "Remove") delete edges[k];
        else if (item === "Reverse") {
          if (sandbox && edges[k])
            edges[k] = { ...edges[k], reverse: !edges[k].reverse };
          else return set({ message: "Choose a river in sandbox mode" });
        } else
          edges[k] = {
            kind: item,
            flow: tool === "Cliff" ? 0 : Math.max(1, Math.round(strength / 20)),
            reverse,
            name: useUI.getState().edgeName,
          };
        this.update(a, { edges });
      };
      if (item === "To target") {
        if (this.anchor < 0) {
          this.anchor = t.id;
          set({ message: "Click a destination" });
          return;
        }
        for (const e of calculateRiverRoute(w, w.tiles[this.anchor], t))
          edge(e.t, e.d, e.reverse);
        this.anchor = -1;
      } else if (item === "To sea")
        for (const e of calculateRiverRoute(w, t)) edge(e.t, e.d, e.reverse);
      else {
        const n =
          w.tiles[index(w, { q: t.q + dirs[d][0], r: t.r + dirs[d][1] })];
        if (n) edge(d < 3 ? t : n, d % 3);
      }
      return;
    }
    if (tool === "Wonder") {
      const def = lookupDefinition(w, item);
      if (!def) return;
      const { ids, error } = footprint(
        w,
        t,
        def,
        useUI.getState().turn,
        useUI.getState().mirror,
      );
      const old = w.tiles.filter((a) => a.wonder === item);
      if (old.some((a) => a.locks.includes("Wonders")))
        return set({ message: "Wonder locked" });
      if (
        error &&
        (!sandbox ||
          ids.includes(-1) ||
          error.includes("locked") ||
          error.includes("Overlapping"))
      )
        return set({ message: error });
      for (const a of old) this.update(a, { wonder: "" });
      for (const i of ids) this.update(w.tiles[i], { wonder: item });
      return;
    }
    const ids = this.area(t);
    if (tool === "Select" && t.wonder)
      return set({
        selection: [
          t.id,
          ...w.tiles
            .filter((a) => a.id !== t.id && a.wonder === t.wonder)
            .map((a) => a.id),
        ],
      });
    if (tool === "Select" || tool === "Region")
      return set({
        selection: shift ? [...new Set([...selection, ...ids])] : ids,
      });
    for (const i of ids) {
      const a = w.tiles[i];
      if (
        a.locks.includes("Geography") &&
        ["Terrain", "Lake", "Fill"].includes(tool)
      )
        continue;
      const { radius, pattern, falloff } = useUI.getState();
      const power =
        strength *
        (1 -
          (falloff / 100) *
            Math.min(1, getHexDistance(w, t, a) / (radius || 1)));
      const roll =
        pattern === "Noise"
          ? 50 + 50 * this.noise(a.q * 0.25, a.r * 0.25)
          : Math.random() * 100;
      if (
        (mode === "Matching terrain" && a.terrain !== t.terrain) ||
        (mode === "Empty only" &&
          (a.features.length || a.resource || a.wonder)) ||
        (roll > power && tool !== "Elevation")
      )
        continue;
      let patch: Partial<Tile> = {};
      switch (tool) {
        case "Terrain":
        case "Lake":
        case "Fill": {
          const terrain = tool === "Lake" ? "Lake" : item;
          patch = { terrain };
          if (!sandbox) {
            const b = { ...a, terrain };
            patch.features = a.features.filter((f) => suitable(b, f));

            if (water(b))
              Object.assign(patch, {
                relief: "Flatland",
                elevation: -0.25,
                start: "",
                biome: "Marine",
              });
            else if (water(a))
              Object.assign(patch, { elevation: 0.2, biome: terrain });
          }
          break;
        }
        case "Elevation":
          if (item === "Temperature") {
            patch = { temperature: Math.round(power * 0.8 - 35) };
            break;
          }
          if (item === "Moisture") {
            patch = { moisture: Math.round(power) };
            break;
          }
          if (item === "Smooth" || item === "Erode") {
            const ns = getNeighbors(w, a);
            const mean =
              ns.reduce((v, j) => v + w.tiles[j].elevation, 0) / ns.length;
            patch = {
              elevation:
                a.elevation +
                ((item === "Smooth"
                  ? mean - a.elevation
                  : Math.min(0, mean - a.elevation)) *
                  power) /
                  100,
            };
            break;
          }
          patch =
            item === "Raise" || item === "Lower"
              ? {
                  elevation: Math.min(
                    1,
                    Math.max(
                      -1,
                      a.elevation + ((item === "Raise" ? 1 : -1) * power) / 500,
                    ),
                  ),
                }
              : {
                  relief: item,
                  elevation: item.includes("Mountain")
                    ? 0.85
                    : item === "Hills"
                      ? 0.5
                      : 0.2,
                };
          break;
        case "Biome":
          patch = { biome: item };
          break;
        case "Feature":
        case "Vegetation":
        case "Resource":
          if (tool === "Resource") {
            const d = lookupDefinition(w, item);
            if (!d?.enabled || d.kind !== "Resource") continue;
            const issue = resourceIssue(w, a, item);
            if (!sandbox && issue) {
              set({ message: item + " · " + issue });
              continue;
            }
          }
          if (
            !sandbox &&
            ((tool !== "Resource" && !suitable(a, item)) ||
              (item.includes("Floodplains") &&
                (!fresh(w, a) || a.relief !== "Flatland")))
          ) {
            set({ message: "Incompatible placement" });
            continue;
          }
          patch =
            tool === "Resource"
              ? { resource: item }
              : { features: [...new Set([...a.features, item])] };
          break;

        case "Start":
          if (!sandbox && water(a)) continue;
          patch = { start: item };
          break;
        case "Name":
          patch = { name: item };
          break;
        case "Lock":
          patch = {
            locks:
              item === "Unlock"
                ? []
                : [...new Set([...a.locks, item as Layer])],
          };
          break;
        case "Eraser":
          if (a.wonder && (item === "Everything" || item === "Wonder")) {
            const group = w.tiles.filter((b) => b.wonder === a.wonder);
            if (group.some((b) => b.locks.includes("Wonders"))) continue;
            for (const b of group) this.update(b, { wonder: "" });
          }
          patch =
            item === "Everything"
              ? {
                  features: [],
                  resource: "",
                  start: "",
                  wonder: "",
                  edges: {},
                  name: "",
                  notes: "",
                }
              : item === "Features"
                ? { features: [] }
                : item === "Rivers"
                  ? { edges: {} }
                  : { [item.toLowerCase()]: "" };
          break;
      }
      this.update(a, patch);
    }
  }
}
