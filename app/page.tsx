"use client";
import { ArchitectureGallery } from "./game/ArchitectureGallery";
import { ReligionEditor } from "./game/ReligionPanel";
import { CultureEditor } from "./game/HeritagePanel";
import { useMemo, useEffect, useState, useRef, ReactNode } from "react";
import {
  MousePointer2,
  Hand,
  Paintbrush,
  Mountain,
  Trees,
  Leaf,
  Sprout,
  Gem,
  Sparkles,
  Waves,
  Droplets,
  Triangle,
  Eraser,
  PaintBucket,
  Pipette,
  Scan,
  Flag,
  Type,
  Ruler,
  Lock,
  Plus,
  Minus,
  ChevronDown,
  Save,
  Download,
  FolderOpen,
  Undo2,
  Redo2,
  RefreshCw,
  Maximize,
  Settings2,
  Layers,
  Hexagon,
  Map,
  ChartColumn,
  ShieldCheck,
  X,
  ScanLine,
  CloudCheck,
  Globe2,
  MoreHorizontal,
  Trash2,
  Dices,
  Upload,
} from "lucide-react";
import {
  defaults,
  parseSettings,
  World,
  Settings,
  Layer,
  Tile,
  deserializeWorld,
  validateWorld,
  forest,
  peak,
  water,
} from "./engine/model";
import { views, terrains } from "./engine/data";
import { regenerateRegion } from "./engine/generate";
import { index, offset } from "./engine/hex";
import { tools, set, useUI, Editor } from "./editor";
import { initial, picture, overlays, palette } from "./art";
import { Panel, choose } from "./components";
import { resourceIssue } from "./engine/catalog";
import { statistics, network } from "./engine/analysis";
import { Catalog } from "./catalog-ui";
import { Palette } from "lucide-react";
import { AssetStudio } from "./asset-studio";
import {
  useArt,
  loadAssets,
  asset,
  customIconStyles,
} from "./illustrations/library";
import { Campaign } from "./game/Game";
import { Generator } from "./generator";
import { camera } from "./camera";
import { StockEditor } from "./game/Exchange";
import { ScenarioEditor } from "./game/Council";
import { worlds, snapshots, Saved, settings, output, formats } from "./storage";
const icons = [
  MousePointer2,
  Hand,
  Paintbrush,
  Mountain,
  Leaf,
  Trees,
  Sprout,
  Gem,
  Sparkles,
  Waves,
  Droplets,
  Triangle,
  Eraser,
  PaintBucket,
  Pipette,
  Scan,
  Flag,
  Type,
  Ruler,
  Lock,
];
const shortcuts = [
  "V",
  "",
  "B",
  "",
  "",
  "",
  "",
  "",
  "",
  "R",
  "",
  "",
  "E",
  "F",
  "I",
];
const seed = () => String(Math.floor(Math.random() * 1e8));
const id = () => crypto.randomUUID();
function record(w: World, key: string, created: number): Saved {
  return {
    w,
    id: key,
    created,
    updated: Date.now(),
    thumbnail: picture(w, 240, 2).toDataURL(),
  };
}
import { AppPanel, useOffline } from "./pwa";
export default function Page() {
  useOffline();
  const [playing, play] = useState(false),
    [setup, customize] = useState(false);
  const [ed, editor] = useState<Editor>(),
    [dialog, open] = useState(""),
    [stage, progress] = useState("Opening atlas"),
    [saved, status] = useState(""),
    [list, library] = useState<Saved[]>([]),
    [mode, view] = useState(0),
    [over, toggles] = useState(initial),
    [mini, show] = useState(true),
    [zoom, scale] = useState(100),
    [cursor, coords] = useState(""),
    [q, query] = useState(""),
    [light, theme] = useState(false),
    [more, expand] = useState(false);
  const host = useRef<HTMLDivElement>(null),
    map = useRef<HTMLCanvasElement>(null),
    file = useRef<HTMLInputElement>(null),
    cam = useRef<ReturnType<typeof camera> | null>(null),
    worker = useRef<Worker | null>(null),
    doc = useRef({ id: "", created: 0 }),
    preview = useRef<World | null>(null),
    clip = useRef<Tile[]>([]);
  const artVersion = useArt((s) => s.version);
  const iconStyles = useMemo(() => customIconStyles(), [artVersion]);
  const ui = useUI(),
    w = ed?.w;
  function load(w: World, key: string = id(), created = Date.now()) {
    doc.current = { id: key, created };
    editor(new Editor(Object.assign({}, defaults, { custom: [] }, w)));
    const invalid = w.tiles.filter(
      (t) => t.resource && resourceIssue(w, t),
    ).length;
    set({
      selection: [],
      message: invalid
        ? invalid + " incompatible resources · Open Validate to review"
        : "",
      pasting: false,
    });
    open("");
    progress("");
  }
  function generate(s: Settings, ls?: Layer[], heightmap?: Float32Array) {
    if (w && !ls) save();
    worker.current?.terminate();
    progress("Preparing world");
    open("");
    const a = (worker.current = new Worker(
      new URL("./worker.ts", import.meta.url),
    ));
    a.onmessage = ({ data }) => {
      if (data.stage) return progress(data.stage);
      a.terminate();
      progress("");
      if (w && ls) {
        const next = data.w as World,
          tiles = w.tiles.slice();
        for (const t of regenerateRegion(
          w,
          next,
          ls,
          ui.selection.length ? new Set(ui.selection) : undefined,
        ))
          tiles[t.id] = t;
        preview.current = { ...next, tiles };
        open("Preview changes");
      } else {
        load(data.w);
        const count = new Set(
          (data.w as World).tiles.map((a) => a.wonder).filter(Boolean),
        ).size;
        if (s.template !== 19 && count < s.wonderCount)
          set({
            message:
              "Placed " +
              count +
              " of " +
              s.wonderCount +
              " wonders. No more suitable sites found.",
          });
      }
    };
    a.onerror = () => {
      progress("");
      set({ message: "Generation failed" });
    };
    a.postMessage({
      heightmap,
      layers: ls,
      settings: s,
      base: ls && !ls.includes("Geography") ? w : undefined,
      keepLand: ls && !ls.includes("Geography") && !ls.includes("Elevation"),
    });
  }
  useEffect(() => {
    let live = true;
    loadAssets().catch(() => set({ message: "Could not load saved artwork" }));
    worlds
      .orderBy("updated")
      .last()
      .then((a) => {
        if (live) a ? load(a.w, a.id, a.created) : generate(defaults);
      })
      .catch(() => live && generate(defaults));
    return () => {
      live = false;
      worker.current?.terminate();
    };
  }, []);
  useEffect(() => {
    if (!ed) return;
    const a = (cam.current = camera(host.current!, map.current!, ed, (s, z) => {
      coords(s);
      scale(z);
    }));
    a.layers(mode, over);
    return () => a.destroy();
  }, [ed]);
  useEffect(() => {
    cam.current?.layers(mode, over);
  }, [mode, over, artVersion]);
  useEffect(() => {
    if (ui.message) {
      const a = setTimeout(() => set({ message: "" }), 2600);
      return () => clearTimeout(a);
    }
  }, [ui.message]);
  async function save(snapshot = false) {
    if (!w) return;
    const a = record(w, doc.current.id, doc.current.created);
    try {
      await worlds.put(a);
      if (snapshot) await snapshots.put({ ...a, id: id() });
      status("Saved locally");
    } catch {
      status("Save failed");
    }
  }
  useEffect(() => {
    if (!w) return;
    status("Saving…");
    const a = setTimeout(() => save(), 500);
    const flush = () => save();
    window.addEventListener("pagehide", flush);
    return () => {
      clearTimeout(a);
      window.removeEventListener("pagehide", flush);
    };
  }, [ed, ui.revision]);
  function toggle(i: number) {
    toggles(over.includes(i) ? over.filter((a) => a !== i) : over.concat(i));
  }
  function modal(s: string) {
    query("");
    open(s);
    if (["Saved worlds", "Snapshots", "Home"].includes(s))
      (s === "Snapshots" ? snapshots : worlds)
        .orderBy("updated")
        .reverse()
        .toArray()
        .then(library);
  }
  function saveAs(copy = true) {
    if (!w) return;
    const name = prompt("World name", w.name + (copy ? " copy" : ""));
    if (name) {
      if (copy) load(structuredClone({ ...w, name }));
      else {
        w.name = name;
        save();
        open("");
        set({ message: "Renamed" });
      }
    }
  }
  function pick(tool: string) {
    choose(tool);
    open("");
    if (["Resource", "Start", "Wonder"].includes(tool)) {
      const i = tool === "Resource" ? 4 : tool === "Start" ? 6 : 5;
      if (!over.includes(i)) toggle(i);
    }
  }
  function cancel() {
    if (
      dialog === "Edit graphics" &&
      document.querySelector(".studio[data-dirty=true]") &&
      !confirm("Discard unsaved artwork changes?")
    )
      return;
    if (stage && w) {
      worker.current?.terminate();
      progress("");
    } else if (dialog) open("");
    else set({ selection: [], panel: false, pasting: false });
  }
  function clipboard(k: string) {
    if (!ed || !w) return;
    const a = ui.selection.map((i) => w.tiles[i]);
    if (k === "c" || k === "d" || k === "x") {
      clip.current = a;
      ed.clip = a;
      set({ message: a.length + " tiles copied" });
    }
    if (k === "x" || k === "Delete")
      for (const t of a)
        ed.update(t, {
          features: [],
          resource: "",
          wonder: "",
          edges: {},
          start: "",
          terrain: "Ocean",
          relief: "Flatland",
          elevation: -0.2,
        });
    if (k === "v" && ed.clip.length) {
      pick("Region");
      set({ pasting: true, message: "Click to paste · Esc to cancel" });
      return;
    }
    if (k === "d") {
      const origin = clip.current[0],
        target = w.tiles[cam.current?.hover() ?? -1] ?? a[0];
      if (target && origin)
        for (const t of clip.current) {
          const n =
            w.tiles[
              index(w, {
                q: t.q - origin.q + target.q + +(k === "d"),
                r: t.r - origin.r + target.r,
              })
            ];
          if (n)
            ed.update(n, { ...t, q: n.q, r: n.r, id: n.id, locks: n.locks });
        }
    }
    ed.commit();
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        cancel();
        return;
      }
      if (
        dialog ||
        stage ||
        (e.target as HTMLElement).matches("input,textarea,select")
      )
        return;
      const k = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (!"noszcvdxk".includes(k)) return;
        e.preventDefault();
        if (k === "n") modal("New world");
        else if (k === "o") modal("Saved worlds");
        else if (k === "s") e.shiftKey ? saveAs() : save(true);
        else if (k === "z") ed?.history(!e.shiftKey);
        else if (k === "k") modal("Commands");
        else clipboard(k);
      } else if (shortcuts.includes(k.toUpperCase()))
        pick(tools[shortcuts.indexOf(k.toUpperCase())]);
      else if (k === "g") toggle(0);
      else if (k === "m") show(!mini);
      else if (k === "delete") clipboard("Delete");
      else if (k === "[" || k === "]")
        set({
          radius: Math.max(0, Math.min(20, ui.radius + (k === "]" ? 1 : -1))),
        });
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  async function read(f: File) {
    try {
      if (f.type === "image/png" || f.name.endsWith(".png")) {
        const bitmap = await createImageBitmap(f);
        const width = bitmap.width,
          height = bitmap.height;
        if (width < 8 || height < 8 || width > 400 || height > 250) {
          bitmap.close();
          return set({ message: "Use an 8×8 to 400×250 grayscale PNG" });
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(bitmap, 0, 0);
        bitmap.close();
        const data = ctx.getImageData(0, 0, width, height).data;
        const heights = Float32Array.from(
          { length: width * height },
          (_, i) => data[i * 4] / 127.5 - 1,
        );
        return generate(
          { ...defaults, width, height, name: f.name.slice(0, -4) },
          undefined,
          heights,
        );
      }
      const text = f.name.endsWith(".gz")
        ? await new Response(
            f.stream().pipeThrough(new DecompressionStream("gzip")),
          ).text()
        : await f.text();
      const raw = JSON.parse(text);
      if (raw && !raw.tiles && !raw.schemaVersion && raw.width)
        return generate(parseSettings({ ...raw, custom: raw.custom ?? [] }));
      load(deserializeWorld(text));
    } catch {
      set({ message: "Invalid world or unsupported schema" });
    }
  }
  function btn(
    title: string,
    icon: ReactNode,
    fn: () => void,
    cls = "",
    disabled = false,
  ) {
    return (
      <button
        title={title}
        aria-label={title}
        className={cls}
        disabled={disabled}
        onClick={fn}
      >
        {icon}
      </button>
    );
  }
  const menu = [
    "New world",
    "Saved worlds",
    "Save as",
    "Rename",
    "Snapshots",
    "Regenerate",
    "Statistics",
    "Validate",
    "Encyclopedia",
    "Edit graphics",
    "Settings",
    "Export",
    "Import",
  ];
  const land = useMemo(
    () => (w ? w.tiles.filter((t) => !water(t)).length : 0),
    [ed, ui.revision],
  );
  function action(f: string) {
    if (f === "Save as") saveAs();
    else if (f === "Rename") saveAs(false);
    else if (f === "Import") file.current?.click();
    else if (tools.includes(f)) pick(f);
    else modal(f);
  }
  function content() {
    if (!w || !ed) return null;
    if (dialog === "New world" || dialog === "Regenerate")
      return (
        <Generator
          regen={dialog === "Regenerate"}
          initial={
            dialog === "New world"
              ? {
                  ...defaults,
                  name: "New world",
                  seed: seed(),
                  custom: w.custom,
                }
              : { ...settings(w), seed: seed() }
          }
          run={(s, l) => generate(s, dialog === "Regenerate" ? l : undefined)}
        />
      );
    if (dialog === "Preview changes" && preview.current) {
      const next = preview.current;
      return (
        <>
          <img
            className="w-full"
            src={picture(next, 640, 2).toDataURL()}
            alt="Preview"
          />
          <p>
            {ui.selection.length || w.tiles.length} tiles in scope ·{" "}
            {validateWorld(next).length} validation notices
          </p>
          <button
            className="gold"
            onClick={() => {
              for (const t of next.tiles)
                if (t !== w.tiles[t.id]) ed.update(w.tiles[t.id], t);
              const before = settings(w);
              Object.assign(w, settings(next));
              ed.commit([before, settings(next)]);
              cam.current?.layers(mode, over);
              open("");
            }}
          >
            Apply changes
          </button>
        </>
      );
    }
    if (["Home", "Saved worlds", "Snapshots"].includes(dialog))
      return (
        <>
          {dialog === "Home" && <AppPanel w={w} />}
          <div className="flex flex-wrap gap-2">
            <button className="gold" onClick={() => modal("New world")}>
              <Plus />
              New world
            </button>
            <button
              onClick={() =>
                generate({
                  ...defaults,
                  seed: seed(),
                  template: 18,
                  name: "Terra " + seed().slice(0, 3),
                })
              }
            >
              <Dices />
              Random world
            </button>
            <button onClick={() => action("Import")}>
              <Upload />
              Import
            </button>
            <button onClick={() => open("")}>Continue editing</button>
          </div>
          <h4>{dialog === "Snapshots" ? "Manual saves" : "Recent worlds"}</h4>
          <div className="grid grid-cols-2 gap-3">
            {list.map((a) => (
              <article key={a.id}>
                <button
                  onClick={() =>
                    dialog === "Snapshots"
                      ? load(a.w)
                      : load(a.w, a.id, a.created)
                  }
                >
                  <img src={a.thumbnail} alt="" />
                  <strong>{a.w.name}</strong>
                  {a.w.width} × {a.w.height} · Seed {a.w.seed}
                  <br />
                  Created {new Date(a.created).toLocaleDateString()}
                  <br />
                  Edited {new Date(a.updated).toLocaleString()}
                </button>
                {a.id !== doc.current.id &&
                  btn("Delete", <Trash2 />, async () => {
                    if (confirm("Delete " + a.w.name + "?")) {
                      await (
                        dialog === "Snapshots" ? snapshots : worlds
                      ).delete(a.id);
                      modal(dialog);
                    }
                  })}
              </article>
            ))}
          </div>
        </>
      );
    if (dialog === "Edit graphics") return <AssetStudio w={w} />;
    if (dialog === "Encyclopedia")
      return <Catalog w={w} close={() => open("")} />;
    if (dialog === "Export")
      return (
        <>
          <AppPanel w={w} />
          <p>Image exports use your current map view and active overlays.</p>
          <div className="grid grid-cols-2 gap-2">
            {formats.map((f, i) => (
              <button
                key={f}
                onClick={() =>
                  output(w, i, over, mode).catch(() =>
                    set({ message: "Export failed" }),
                  )
                }
              >
                <Download />
                {f}
              </button>
            ))}
          </div>
        </>
      );
    if (dialog === "Layers")
      return (
        <>
          <select
            aria-label="Map view"
            value={mode}
            onChange={(e) => view(+e.target.value)}
          >
            {views.map((v, i) => (
              <option value={i} key={v}>
                {v}
              </option>
            ))}
          </select>
          <fieldset>
            {overlays.map((v, i) => (
              <label key={v}>
                <input
                  type="checkbox"
                  checked={over.includes(i)}
                  onChange={() => toggle(i)}
                />
                {v}
              </label>
            ))}
          </fieldset>
        </>
      );
    if (dialog === "Settings")
      return (
        <>
          <details>
            <summary>Architecture studio</summary>
            <ArchitectureGallery
              w={w}
              tile={ui.selection[0]}
              change={(j, v) => {
                const before = settings(w);
                const next = { ...w.architecture };
                if (v) next[j] = v;
                else delete next[j];
                w.architecture = Object.keys(next).length ? next : undefined;
                ed.commit([before, settings(w)]);
              }}
            />
          </details>
          <ReligionEditor
            w={w}
            change={(s) => {
              const before = settings(w);
              w.religionSetup = s;
              ed.commit([before, settings(w)]);
            }}
          />
          <CultureEditor
            w={w}
            change={(s) => {
              const before = settings(w);
              w.heritageSetup = s;
              ed.commit([before, settings(w)]);
            }}
          />
          <StockEditor
            rows={w.cargoSetup ?? []}
            change={(rows) => {
              const before = settings(w);
              w.cargoSetup = rows;
              ed.commit([before, settings(w)]);
            }}
          />
          <ScenarioEditor
            rows={w.relations ?? []}
            change={(rows) => {
              const before = settings(w);
              w.relations = rows;
              ed.commit([before, settings(w)]);
            }}
          />
          {[
            ["Light theme", light, () => theme(!light)],
            [
              "Sandbox editing",
              ui.sandbox,
              () => set({ sandbox: !ui.sandbox }),
            ],
            ["Minimap", mini, () => show(!mini)],
          ].map(([label, on, fn]) => (
            <p key={String(label)}>
              <label>
                <input
                  type="checkbox"
                  checked={!!on}
                  onChange={fn as () => void}
                />
                {String(label)}
              </label>
            </p>
          ))}
          <p>
            Space + drag to pan · G grid · M minimap · B brush · V select · Ctrl
            K commands
          </p>
        </>
      );
    if (dialog === "Validate") {
      const issues = [...validateWorld(w), ...network(w).issues];
      return (
        <>
          <p>{issues.length} issues detected</p>
          {issues.length > 0 && (
            <button
              onClick={() => {
                let repaired = 0;
                for (const t of w.tiles) {
                  const reason = resourceIssue(w, t);
                  if (t.resource && reason && !t.locks.includes("Resources")) {
                    ed.update(t, { resource: "" });
                    repaired++;
                  }
                }
                ed.commit();
                set({
                  message:
                    repaired + " invalid resources removed · undo available",
                });
              }}
            >
              Clear incompatible unlocked resources
            </button>
          )}
          {issues.slice(0, 200).map(({ id, message }, i) => (
            <button
              key={i}
              onClick={() => {
                cam.current?.focus(id);
                set({ selection: [id] });
                pick("Select");
              }}
            >
              {message} · {offset(w.tiles[id])}, {w.tiles[id].r}
            </button>
          ))}
        </>
      );
    }
    if (dialog === "Statistics")
      return (
        <>
          <p>{statistics(w).join("   ·   ")}</p>
          {[
            ...terrains,
            "Mountains",
            "Forests",
            "Rivers",
            "Wonders",
            "Starts",
            ...new Set(w.tiles.map((t) => t.resource).filter(Boolean)),
          ].map((f, i) => {
            const ids = w.tiles
              .filter((t) =>
                i < 8
                  ? t.terrain === f
                  : i === 8
                    ? peak(t)
                    : i === 9
                      ? forest(t)
                      : i === 10
                        ? t.watershed
                        : i === 11
                          ? t.wonder
                          : i === 12
                            ? t.start
                            : t.resource === f,
              )
              .map((t) => t.id);
            return (
              <button
                className="bar"
                key={f}
                style={{
                  background:
                    "linear-gradient(90deg," +
                    (palette[i] ?? "#5c926d") +
                    "88 " +
                    (100 * ids.length) / w.tiles.length +
                    "%,#77889918 0)",
                }}
                onClick={() => {
                  set({ selection: ids });
                  cam.current?.fit();
                  open("");
                }}
              >
                {f}
                <b>{ids.length}</b>
              </button>
            );
          })}
        </>
      );

    return (
      <>
        <input
          placeholder="Search…"
          autoFocus
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2 mt-3">
          {(dialog === "Commands" ? [...menu, ...tools] : menu)
            .filter((f) => f.toLowerCase().includes(q.toLowerCase()))
            .map((f) => (
              <button
                key={f}
                onClick={() => {
                  action(f);
                }}
              >
                {f}
              </button>
            ))}
        </div>
      </>
    );
  }
  return (
    <main className={light ? "light" : ""}>
      <style>{iconStyles}</style>
      {playing && w && (
        <Campaign
          setup={setup}
          key={doc.current.id}
          w={w}
          close={() => {
            customize(false);
            play(false);
          }}
          switchWorld={(map) => {
            void save();
            load(map);
          }}
        />
      )}
      <input
        hidden
        ref={file}
        type="file"
        accept=".json,.gz,.png"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) read(f);
          e.target.value = "";
        }}
      />
      <header>
        <button className="brand" onClick={() => modal("Home")} title="Home">
          <img src={asset("Interface", "Logo")?.src || "/icon.svg"} alt="" />
          <span>World Architect</span>
        </button>
        <button className="game-start" disabled={!w} onClick={() => play(true)}>
          ▶ Play
        </button>
        <button
          className="game-custom"
          disabled={!w}
          title="Customize civilizations"
          onClick={() => {
            customize(true);
            play(true);
          }}
        >
          New game
        </button>
        <i />
        {btn(
          "World menu",
          <>
            <span className="truncate">{w?.name}</span>
            <ChevronDown />
          </>,
          () => modal("World menu"),
          "world",
        )}
        <div className="desktop flex">
          <i />
          {btn(
            "New world",
            <>
              <Plus />
              <span className="quick-title">New world</span>
            </>,
            () => modal("New world"),
          )}
          {btn("Open", <FolderOpen />, () => modal("Saved worlds"))}
          {btn("Save", <Save />, () => save(true))}
        </div>
        <i />
        {btn("Undo", <Undo2 />, () => ed?.history(true), "", !ed?.undo.length)}
        {btn("Redo", <Redo2 />, () => ed?.history(false), "", !ed?.redo.length)}
        <div className="grow" />
        <div className="desktop flex">
          {btn(
            "Edit graphics",
            <>
              <Palette />
              <span className="quick-title">Graphics</span>
            </>,
            () => modal("Edit graphics"),
          )}
          {btn("Statistics", <ChartColumn />, () => modal("Statistics"))}
          {btn("Validate", <ShieldCheck />, () => modal("Validate"))}
          {btn("Settings", <Settings2 />, () => modal("Settings"))}
          <i />
          {btn(
            "Regenerate",
            <>
              <RefreshCw />
              Regenerate
            </>,
            () => modal("Regenerate"),
            "outlined",
          )}
        </div>
        {btn(
          "Export",
          <>
            <Download />
            <span>Export</span>
          </>,
          () => modal("Export"),
          "gold",
        )}
      </header>
      <section
        ref={host}
        className={"map " + (ui.tool === "Pan" ? "pan" : "")}
      />
      <nav className="surface rail">
        {tools.map((t, i) => {
          const Icon = icons[i];
          return (
            <div
              key={t}
              className={
                !more && [4, 6, 10, 11, 15, 17, 18, 19].includes(i)
                  ? "hidden"
                  : ""
              }
            >
              {[2, 12, 16].includes(i) && <hr />}
              {btn(
                t + (shortcuts[i] ? " (" + shortcuts[i] + ")" : ""),
                <Icon />,
                () => pick(t),
                ui.tool === t ? "active" : "",
              )}
            </div>
          );
        })}
        {btn("More tools", <MoreHorizontal />, () => expand(!more))}
      </nav>
      {ed && ui.panel && <Panel key={ui.tool + artVersion} ed={ed} />}
      <div className="surface layer">
        {btn(
          "Layers",
          <>
            <Layers />
            <span>{mode ? views[mode] : "Layers"}</span>
            <ChevronDown />
          </>,
          () => modal("Layers"),
        )}
        <i />
        {btn(
          "Hex grid",
          <Hexagon />,
          () => toggle(0),
          over.includes(0) ? "active" : "",
        )}
        {btn("Minimap", <Map />, () => show(!mini), mini ? "on" : "")}
      </div>
      {mode >= 4 && ![9, 10, 11, 12, 13, 15, 16, 17].includes(mode) && (
        <div className="legend surface">
          Low <em /> High
        </div>
      )}
      <div
        className={
          "compass " + (asset("Interface", "Compass") ? "custom-compass" : "")
        }
      >
        {asset("Interface", "Compass") && (
          <img src={asset("Interface", "Compass")!.src} alt="" />
        )}
        <b>N</b>
        <svg viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r="41"
            fill="#0d2532c9"
            stroke="#daa962"
            strokeWidth="1.2"
          />
          <circle
            cx="50"
            cy="50"
            r="37.8"
            fill="none"
            stroke="#fad997"
            strokeWidth="3"
            strokeDasharray=".92 3.03"
          />
          <circle
            cx="50"
            cy="50"
            r="34"
            fill="#0d1c24cc"
            stroke="#f5d693"
            strokeWidth="2"
          />
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={"rotate(" + i * 45 + " 50 50)"}>
              <path
                fill="#ffebb5"
                d={i % 2 ? "M50 19L44 49H50Z" : "M50 3L41 50H50Z"}
              />
              <path
                fill="#a56f32"
                d={i % 2 ? "M50 19L56 49H50Z" : "M50 3L59 50H50Z"}
              />
            </g>
          ))}
          <circle cx="50" cy="50" r="6" fill="#172331" stroke="#efce89" />
        </svg>
      </div>
      <div className="corner">
        <div className={"surface mini " + (!mini ? "hidden" : "")}>
          <div>
            <canvas ref={map} />
            <span />
          </div>
        </div>
        <div className="surface zoom">
          {btn("Zoom out", <Minus />, () => cam.current?.zoom(0.8))}
          <button
            title="Reset zoom"
            onClick={() => cam.current?.zoom(100 / zoom)}
          >
            {zoom}%
          </button>
          {btn("Zoom in", <Plus />, () => cam.current?.zoom(1.25))}
          <i />
          {btn("Fit world", <ScanLine />, () => cam.current?.fit())}
          {btn("Fullscreen", <Maximize />, () =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : document.documentElement.requestFullscreen(),
          )}
        </div>
      </div>
      <footer>
        <Globe2 />
        {w?.width} × {w?.height}
        <i />
        {w && Math.round((land / w.tiles.length) * 100)}% land
        <i />
        <Paintbrush />
        {ui.tool} · {ui.radius} hex
        <i />
        {ui.selection.length} selected
        <span className="grow" />
        {cursor}
        <i />
        <CloudCheck />
        {saved}
      </footer>
      {(stage || dialog) && (
        <div
          className="shade"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) cancel();
          }}
        >
          <section role="dialog" className="surface modal">
            <h3>
              {stage || dialog}
              {(!stage || w) && btn("Close", <X />, cancel)}
            </h3>
            {stage ? <p>Working locally…</p> : content()}
          </section>
        </div>
      )}
      {ui.message && <div className="toast surface">{ui.message}</div>}
    </main>
  );
}
