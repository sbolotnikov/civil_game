import { studio, Brush } from "./paint";
import { wonder } from "./wonders";
import { resource } from "./resources";
import { asset, useArt } from "./library";
const cache = new Map<string, HTMLCanvasElement>();
export function sprite(
  name: string,
  kind: string,
  panorama = false,
  original = false,
  landscape = false,
) {
  const key = JSON.stringify([
    name,
    kind,
    panorama,
    original,
    landscape,
    useArt.getState().version,
  ]);
  const cached = cache.get(key);
  if (cached) return cached;
  const image = document.createElement("canvas");
  image.width = image.height = panorama ? 216 : 144;
  const c = image.getContext("2d")!;
  c.scale(image.width / 100, image.height / 100);
  const { gradient: g, path: p, star } = studio(c);
  const img = !original && asset(kind, name);
  if (panorama) {
    if (img) c.drawImage(img, 0, 0, 100, 100);
    else wonder(c, name);
    if (landscape) {
      const fade = c.createRadialGradient(50, 49, 23, 50, 50, 50);
      fade.addColorStop(0, "#fff");
      fade.addColorStop(0.48, "#ffffffed");
      fade.addColorStop(0.82, "#ffffff50");
      fade.addColorStop(1, "#ffffff00");
      c.globalCompositeOperation = "destination-in";
      c.fillStyle = fade;
      c.fillRect(0, 0, 100, 100);
    }
  } else {
    const landmark = kind === "Wonder";
    const rim = landmark
      ? "M50 1L92 23V72L50 98 8 72V23Z"
      : "M50 3a47 47 0 1 0 .01 0Z";
    const frame = !original && asset("Frame", kind);
    if (frame) c.drawImage(frame, 0, 0, 100, 100);
    else
      p(
        rim,
        g(32, 2, 65, 96, "#fffcda", "#ebae50", "#905326", "#ffdc86"),
        "#172029",
        2.6,
      );
    c.translate(50, 50);
    c.scale(landmark ? 0.87 : 0.895, landmark ? 0.87 : 0.895);
    c.translate(-50, -50);
    if (!frame)
      p(rim, g(22, 4, 71, 96, "#3b5660", "#162938", "#0a151e"), "#482b1c", 1.8);
    c.clip(new Path2D(rim));
    if (original) return image;
    if (img) c.drawImage(img, 0, 0, 100, 100);
    else if (landmark) {
      wonder(c, name);
      star(50, 15, 7);
    } else resource(c, name);
  }
  if (cache.size >= 420) cache.delete(cache.keys().next().value!);
  cache.set(key, image);
  return image;
}
export function medallion(c: Brush, name: string, kind: string) {
  if (kind === "Start") {
    const image = asset("Start", name.split(" ")[0]);
    if (image) {
      c.drawImage(image, -0.5, -0.5, 1, 1);
      return;
    }
    const { dot, path } = studio(c);
    dot(0, 0, 0.48, 0.48, "#f1c673");
    dot(0, 0, 0.414, 0.414, "#194f5b");
    path("M-.16 .26V-.26H-.12V.26Z", "#ffe3a1");
    path("M-.11 -.23L.27 -.15 -.11 .07Z", "#ec7844");
    dot(-0.14, -0.25, 0.037, 0.037, "#fff2ac");
    return;
  }
  const size = kind === "Wonder" ? 1.6 : 1.19;
  c.drawImage(sprite(name, kind), -size / 2, -size / 2, size, size);
}
