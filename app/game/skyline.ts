import { coloredSource, usesAccent } from "./accent";
import { artStack } from "./architecture";
import type { View } from "../engine/architecture";
import type { Layers } from "./Layers";
type Entry = {
  image: HTMLImageElement;
  raster?: HTMLCanvasElement;
  failed: boolean;
  waiting: Set<() => void>;
};
const images = new Map<string, Entry>();
export const missingArt = new Map<string, { fallback: string; uses: number }>();
export function clearUnused(callback: () => void) {
  for (const x of images.values()) x.waiting.delete(callback);
}
function load(
  urls: string[],
  refresh: () => void,
  preview: boolean,
  color: string,
) {
  for (const url of urls) {
    if (!url) continue;
    const key = usesAccent(url) ? url + color : url;
    let entry = images.get(key);
    if (!entry) {
      const image = new Image(),
        waiting = new Set<() => void>();
      const item = { image, waiting, failed: false };
      entry = item;
      images.set(key, item);
      function ready() {
        for (const listener of waiting) listener();
        waiting.clear();
      }
      image.onload = ready;
      image.onerror = () => {
        item.failed = true;
        missingArt.set(url, {
          fallback: urls[urls.indexOf(url) + 1] || "Omit optional layer",
          uses: waiting.size,
        });
        ready();
      };
      if (usesAccent(url))
        coloredSource(url, color).then((src) => {
          image.src = src;
        });
      else image.src = url;
      if (images.size > 400)
        for (const [k, v] of images)
          if (!v.waiting.size && k !== key) {
            images.delete(k);
            break;
          }
    }
    if (entry.failed) continue;
    if (entry.image.naturalWidth) {
      // Keep the studio preview crisp, and avoid re-tessellating SVG paths on camera changes.
      if (preview) return entry.image;
      if (!entry.raster) {
        const tile = document.createElement("canvas");
        tile.width = tile.height = 128;
        const ctx = tile.getContext("2d");
        if (!ctx) return entry.image;
        ctx.drawImage(entry.image, 0, 0, 128, 128);
        entry.raster = tile;
      }
      return entry.raster;
    }
    entry.waiting.add(refresh);
    return;
  }
}
const cache = new WeakMap<View, Map<string, ReturnType<typeof artStack>>>();
export function skyline(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  v: View,
  l: Layers,
  z: number,
  refresh: () => void,
  stale = false,
  preview = false,
) {
  let byMode = cache.get(v);
  if (!byMode) {
    byMode = new Map();
    cache.set(v, byMode);
  }
  const key =
    (z < 29 ? "far" : z < 50 ? "near" : "close") +
    [
      l.dynamic,
      l.evolution,
      l.density,
      l.development,
      l.landmarks,
      l.damage,
      l.banners,
      l.construction,
      l.simpleArt,
    ]
      .map(Number)
      .join("");
  let layers = byMode.get(key);
  if (!layers) {
    layers = artStack(v, l, z);
    byMode.set(key, layers);
  }
  ctx.save();
  ctx.translate(x, y);
  if (stale) ctx.globalAlpha = 0.72;
  const low = z < 29 || l.simpleArt;
  if (!low && l.dynamic) {
    ctx.fillStyle =
      v.style === "Desert"
        ? "#eec07885"
        : v.style === "Coastal"
          ? "#569b9866"
          : "#50382044";
    ctx.beginPath();
    ctx.ellipse(0.02, 0.21, 0.69, 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const layer of layers) {
    const img = load(layer.urls, refresh, preview, v.flag);
    if (!img) continue;
    ctx.save();
    ctx.translate(layer.x, layer.y);
    if (layer.flip) ctx.scale(-1, 1);
    ctx.drawImage(
      img,
      -layer.size / 2,
      -layer.size / 2,
      layer.size,
      layer.size,
    );
    ctx.restore();
  }
  if (l.banners) {
    ctx.fillStyle = v.flag;
    ctx.strokeStyle = "#182131";
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    ctx.moveTo(0.37, -0.1);
    ctx.lineTo(0.37, -0.62);
    ctx.lineTo(0.7, -0.56);
    ctx.lineTo(0.62, -0.48);
    ctx.lineTo(0.7, -0.4);
    ctx.lineTo(0.37, -0.42);
    ctx.fill();
    ctx.stroke();
  }
  if (l.architectureFaith && v.faith && !low) {
    ctx.fillStyle = "#261932";
    ctx.strokeStyle = "#fde398";
    ctx.lineWidth = 0.025;
    ctx.beginPath();
    ctx.arc(-0.44, -0.36, 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = "bold .28px Georgia";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff5ba";
    ctx.fillText(v.faith, -0.44, -0.34, 0.35);
  }
  if (l.damage && v.unrest > 0) {
    ctx.fillStyle = "#471e32";
    ctx.fillRect(-0.68, 0.1, 0.32, 0.36);
    ctx.fillStyle = "#ffcb84";
    ctx.font = "bold .34px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("!", -0.52, 0.41);
  }
  if (l.construction && v.building && !low) {
    ctx.fillStyle = "#202232";
    ctx.fillRect(-0.39, 0.57, 0.78, 0.1);
    ctx.fillStyle = "#ffcf5d";
    ctx.fillRect(-0.37, 0.59, 0.74 * v.progress, 0.06);
  }
  ctx.restore();
}
