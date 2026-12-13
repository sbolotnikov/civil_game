import { useEffect, useRef, useState } from "react";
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
  Map as MapIcon,
  ChartColumn,
  ShieldCheck,
  X,
  ScanLine,
  CloudCheck,
  Globe2,
  Search,
  MoreHorizontal,
  Trash2,
  Dices,
  Upload,
  Check,
  SlidersHorizontal,
  RotateCcw,
  Palette,
  FlipHorizontal,
  RotateCw,
} from "lucide-react";
import { sprite } from "./illustrations/sprites";
import { Seal } from "./illustrations/Seal";
import {
  asset,
  imageFrom,
  useArt,
  writeAsset,
  loadAssets,
} from "./illustrations/library";
import { definitions } from "./engine/catalog";
import { terrains, biomes, features } from "./engine/data";
import { World } from "./engine/model";
import { surface, landscapePreview } from "./landscape";
import { hex, palette } from "./art";
import { resource } from "./illustrations/resources";
import { wonder } from "./illustrations/wonders";
import { detail, edge, shore } from "./illustrations/details";
import { set } from "./editor";
const icons = {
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
  MapIcon,
  ChartColumn,
  ShieldCheck,
  X,
  ScanLine,
  CloudCheck,
  Globe2,
  Search,
  MoreHorizontal,
  Trash2,
  Dices,
  Upload,
  Check,
  SlidersHorizontal,
  RotateCcw,
  Palette,
  FlipHorizontal,
  RotateCw,
};
function iconKey(svg: SVGSVGElement) {
  return Array.from(svg.classList).find((s) => s.startsWith("lucide-"))!;
}
async function raster(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("width", "256");
  copy.setAttribute("height", "256");
  copy.setAttribute("color", "#f5deb5");
  return imageFrom(
    "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(new XMLSerializer().serializeToString(copy)),
  );
}
async function drawOriginal(
  g: CanvasRenderingContext2D,
  group: string,
  name: string,
  svg: SVGSVGElement | null,
) {
  const width = g.canvas.width,
    h = g.canvas.height;
  if (group === "Interface" || group === "Icon") {
    const img = svg ? await raster(svg) : await imageFrom("/icon.svg");
    g.drawImage(img, 0, 0, width, h);
    return;
  }
  if (group === "Swatch") {
    g.scale(width / 480, h / 240);
    landscapePreview(g, terrains.indexOf(name));
    return;
  }
  if (group === "Frame") {
    g.drawImage(sprite("", name, false, true), 0, 0, width, h);
    return;
  }
  if (group === "Resource" || group === "Wonder") {
    g.scale(width / 100, h / 100);
    if (group === "Resource") resource(g, name);
    else wonder(g, name);
    return;
  }
  if (group === "Overlay" && name === "Shoreline") {
    g.scale(width, h);
    g.translate(0, 0.5);
    shore(g, () => 0.5, true);
    return;
  }
  if (group === "Edge") {
    g.scale(width, h);
    g.translate(-0.366, 0.5);
    edge(
      g,
      name,
      name.includes("Cliff") || name === "Mountain Pass" ? 0 : 1,
      true,
    );
    return;
  }
  g.translate(width / 2, h / 2);
  g.scale(width / 2, h / 2);
  if (group === "Terrain") {
    g.fillStyle = palette[terrains.indexOf(name)];
    g.fillRect(-1, -1, 2, 2);
    surface(g, 4, terrains.indexOf(name) >= 5);
  } else if (group === "Overlay") {
    hex(g, 0, 0, 0.99);
    g.strokeStyle = "#192e31a0";
    g.lineWidth = 0.024;
    g.stroke();
  } else if (group === "Start") {
    g.scale(2, 2);
    g.beginPath();
    g.arc(0, 0, 0.44, 0, 7);
    g.fillStyle = "#194f5b";
    g.fill();
    g.lineWidth = 0.07;
    g.strokeStyle = "#f1c673";
    g.stroke();
    g.fillStyle = "#ffdc88";
    g.fillRect(-0.16, -0.26, 0.04, 0.52);
    g.fillStyle = "#ed7144";
    g.fill(new Path2D("M-.11 -.23L.27 -.15 -.11 .07Z"));
  } else detail(g, group, name, 2, undefined, 12, true);
}
type History = { before: ImageData[]; after: ImageData[] };
export function AssetStudio({ w }: { w: World }) {
  const defs = definitions(w);
  const groups: Record<string, string[]> = {
    Resource: defs.filter((d) => d.kind === "Resource").map((d) => d.name),
    Wonder: defs.filter((d) => d.kind === "Wonder").map((d) => d.name),
    Terrain: terrains,
    Swatch: terrains,
    Relief: [
      "Flatland",
      "Lowland",
      "Hills",
      "Plateau",
      "Mountains",
      "High Mountains",
    ],
    Biome: [
      ...new Set([
        ...biomes,
        "Marine",
        ...terrains,
        ...w.tiles.map((t) => t.biome),
      ]),
    ],
    Feature: features,
    Edge: [
      "River",
      "Major River",
      "Navigable River",
      "Waterfall",
      "Cliff",
      "Coastal Cliff",
      "Mountain Pass",
    ],
    Start: ["Civilization", "Settlement", "Neutral"],
    Frame: ["Resource", "Wonder"],
    Overlay: ["Hex grid", "Shoreline"],
    Interface: ["Logo", "Compass"],
    Icon: Object.keys(icons),
  };
  const [group, category] = useState("Resource"),
    [name, select] = useState(groups.Resource[0]),
    [q, find] = useState(""),
    [ink, color] = useState("#ffd16e"),
    [size, resize] = useState(15),
    [erase, eraser] = useState(false),
    [dirty, mark] = useState(false),
    [ready, enable] = useState(false),
    [busy, saving] = useState(false),
    [, refresh] = useState(0);
  const version = useArt((a) => a.version);
  const canvas = useRef<HTMLCanvasElement>(null),
    icon = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null),
    history = useRef<History>({ before: [], after: [] }),
    last = useRef<number[] | null>(null);
  const Glyph = icons[name as keyof typeof icons] || Paintbrush;
  const svg = () =>
    group === "Icon"
      ? icon.current!.querySelector("svg")
      : group === "Interface" && name === "Compass"
        ? document.querySelector<SVGSVGElement>(".compass svg")
        : null;
  const key = () => (group === "Icon" ? iconKey(svg()!) : name);
  const ctx = () =>
    canvas.current!.getContext("2d", { willReadFrequently: true })!;
  const capture = () => ctx().getImageData(0, 0, canvas.current!.width, 256);
  const bump = () => {
    mark(true);
    refresh((n) => n + 1);
  };
  function begin() {
    const h = history.current;
    h.before.push(capture());
    if (h.before.length > 30) h.before.shift();
    h.after = [];
    bump();
  }
  function undo(back: boolean) {
    const { before, after } = history.current;
    const frame = (back ? before : after).pop();
    if (frame) {
      (back ? after : before).push(capture());
      ctx().putImageData(frame, 0, 0);
      bump();
    }
  }
  useEffect(() => {
    let live = true;
    enable(false);
    mark(false);
    history.current = { before: [], after: [] };
    const el = canvas.current!,
      s = svg(),
      id = key();
    async function open() {
      await loadAssets();
      const buffer = document.createElement("canvas");
      buffer.width = el.width;
      buffer.height = 256;
      const g = buffer.getContext("2d")!,
        img = asset(group, id);
      if (img) g.drawImage(img, 0, 0);
      else await drawOriginal(g, group, name, s);
      if (live) {
        ctx().clearRect(0, 0, el.width, 256);
        ctx().drawImage(buffer, 0, 0);
        enable(true);
      }
    }
    open().catch(() => {
      if (live) set({ message: "Could not open artwork" });
    });
    return () => {
      live = false;
    };
  }, [name, group, version]);
  function navigate(next: string, v: string) {
    if (next === group && v === name) return;
    if (busy || (dirty && !confirm("Discard unsaved artwork changes?"))) return;
    category(next);
    select(v);
    find("");
  }
  function stroke(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!ready || busy) return;
    const el = e.currentTarget,
      b = el.getBoundingClientRect(),
      x = ((e.clientX - b.left) * el.width) / b.width,
      y = ((e.clientY - b.top) * 256) / b.height;
    if (e.type === "pointerdown") {
      el.setPointerCapture(e.pointerId);
      begin();
      last.current = [x, y];
    }
    if (!last.current || !el.hasPointerCapture(e.pointerId)) return;
    const g = ctx();
    g.save();
    g.globalCompositeOperation = erase ? "destination-out" : "source-over";
    g.lineCap = "round";
    g.strokeStyle = ink;
    g.lineWidth = size;
    g.beginPath();
    g.moveTo(last.current[0], last.current[1]);
    g.lineTo(x + 0.01, y + 0.01);
    g.stroke();
    g.restore();
    last.current = [x, y];
  }
  function transform(mode: string) {
    begin();
    const g = ctx(),
      el = canvas.current!,
      copy = document.createElement("canvas");
    copy.width = el.width;
    copy.height = 256;
    copy.getContext("2d")!.drawImage(el, 0, 0);
    g.clearRect(0, 0, el.width, 256);
    if (mode === "Clear") return;
    g.save();
    g.translate(el.width / 2, 128);
    if (mode === "Rotate") g.rotate(Math.PI / 2);
    if (mode === "Mirror") g.scale(-1, 1);
    if (mode === "Tint") {
      g.drawImage(copy, -el.width / 2, -128);
      g.globalCompositeOperation = "source-atop";
      g.globalAlpha = 0.4;
      g.fillStyle = ink;
      g.fillRect(-el.width / 2, -128, el.width, 256);
    } else if (mode === "Fill") {
      g.fillStyle = ink;
      g.fillRect(-el.width / 2, -128, el.width, 256);
    } else g.drawImage(copy, -el.width / 2, -128);
    g.restore();
  }
  async function save(reset = false) {
    if (reset && !confirm("Restore the original " + name + " artwork?")) return;
    saving(true);
    try {
      await writeAsset(
        group,
        key(),
        reset ? undefined : canvas.current!.toDataURL(),
      );
      mark(false);
      set({ message: reset ? "Original restored" : "Artwork saved locally" });
    } catch {
      set({ message: "Unable to save. Check browser storage." });
    } finally {
      saving(false);
    }
  }
  async function upload(f: File) {
    saving(true);
    try {
      if (
        !["image/png", "image/jpeg", "image/webp", "image/svg+xml"].includes(
          f.type,
        ) ||
        f.size > 12000000
      )
        throw Error();
      const url = URL.createObjectURL(f);
      try {
        const img = await imageFrom(url);
        begin();
        const g = ctx(),
          w = g.canvas.width,
          k = Math.min(w / img.width, 256 / img.height);
        g.clearRect(0, 0, w, 256);
        g.drawImage(
          img,
          (w - img.width * k) / 2,
          (256 - img.height * k) / 2,
          img.width * k,
          img.height * k,
        );
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      set({ message: "Choose a valid PNG, JPEG, WebP or SVG up to 12 MB." });
    } finally {
      saving(false);
    }
  }
  const matches = groups[group].filter((a) =>
    a.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <div className="studio" data-dirty={dirty}>
      <div ref={icon} hidden>
        <Glyph />
      </div>
      <div className="library">
        <label>
          Asset group
          <select
            value={group}
            onChange={(e) =>
              navigate(e.target.value, groups[e.target.value][0])
            }
          >
            {Object.keys(groups).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <input
          type="search"
          placeholder="Search assets…"
          value={q}
          onChange={(e) => find(e.target.value)}
        />
        <div className="asset-list">
          {matches.length ? (
            matches.map((f) => (
              <button
                key={f}
                aria-pressed={name === f}
                onClick={() => name !== f && navigate(group, f)}
              >
                {(group === "Resource" || group === "Wonder") && (
                  <Seal name={f} kind={group} scene={group === "Wonder"} />
                )}
                <span>{f}</span>
                {asset(group, f) && <Check />}
              </button>
            ))
          ) : (
            <p>No matches</p>
          )}
        </div>
      </div>
      <div className="workbench">
        <h4>
          {name}
          <small>{dirty ? "Unsaved" : "Local artwork"}</small>
        </h4>
        <canvas
          aria-label="Drawing canvas"
          ref={canvas}
          width={group === "Swatch" ? 512 : 256}
          height={256}
          onPointerDown={stroke}
          onPointerMove={stroke}
          onLostPointerCapture={() => (last.current = null)}
        />
        <fieldset disabled={!ready || busy} className="paint-tools">
          <div>
            <button
              aria-pressed={!erase}
              title="Paint"
              onClick={() => eraser(false)}
            >
              <Paintbrush />
            </button>
            <button
              aria-pressed={erase}
              title="Erase"
              onClick={() => eraser(true)}
            >
              <Eraser />
            </button>
            <input
              aria-label="Paint color"
              type="color"
              value={ink}
              onChange={(e) => color(e.target.value)}
            />
            <input
              type="range"
              style={{
                background:
                  "linear-gradient(90deg,var(--gold) " +
                  ((size - 1) / 95) * 100 +
                  "%,var(--line) 0)",
              }}
              aria-label="Brush width"
              min={1}
              max={96}
              value={size}
              onChange={(e) => resize(+e.target.value)}
            />
            <span>{size}px</span>
          </div>
          <div>
            <button
              title="Undo stroke"
              disabled={!history.current.before.length}
              onClick={() => undo(true)}
            >
              <Undo2 />
            </button>
            <button
              title="Redo stroke"
              disabled={!history.current.after.length}
              onClick={() => undo(false)}
            >
              <Redo2 />
            </button>
            <button title="Mirror" onClick={() => transform("Mirror")}>
              <FlipHorizontal />
            </button>
            {group !== "Swatch" && (
              <button title="Rotate" onClick={() => transform("Rotate")}>
                <RotateCw />
              </button>
            )}
            {["Fill", "Tint", "Clear"].map((m) => (
              <button key={m} onClick={() => transform(m)}>
                {m}
              </button>
            ))}
          </div>
          <div>
            <button onClick={() => file.current?.click()}>
              <Upload />
              Replace
            </button>
            <input
              hidden
              ref={file}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = "";
              }}
            />
            <button
              onClick={() => {
                const a = document.createElement("a");
                a.href = canvas.current!.toDataURL();
                a.download = name + ".png";
                a.click();
              }}
            >
              <Download />
              PNG
            </button>
            <button onClick={() => save(true)}>Reset</button>
          </div>
        </fieldset>
        <p>
          {group === "Frame"
            ? "The emblem is drawn over this frame. "
            : group === "Swatch"
              ? "Palette preview only. "
              : group === "Edge"
                ? "Paint vertically through the center. "
                : ["Biome", "Feature", "Relief"].includes(group)
                  ? "Transparent areas show the underlying terrain. "
                  : ""}
          Edits apply to all worlds in this browser.
        </p>
        <button
          className="gold w-full"
          disabled={!dirty || busy || !ready}
          onClick={() => save()}
        >
          <Save />
          Save artwork
        </button>
      </div>
    </div>
  );
}
