import {
  World,
  Tile,
  water,
  edgeAt,
  peak,
  forest,
  fertility,
  getTileYields,
  getMovementCost,
} from "./engine/model";
import { axial, index, offset, pixel, dirs } from "./engine/hex";
import { random } from "./engine/generate";
import { commodity } from "./engine/commodities";
import { terrains } from "./engine/data";
type C = CanvasRenderingContext2D;
export const palette = [
  "#82ad53",
  "#cfb966",
  "#ebb768",
  "#92a491",
  "#ecf5ec",
  "#23aab1",
  "#174f73",
  "#50b8c6",
];
export const overlays = [
  "Hex grid",
  "Rivers",
  "Forests",
  "Mountains",
  "Resources",
  "Wonders",
  "Starts",
  "Coordinates",
  "Names",
  "Yields",
];
export const initial = [1, 2, 3, 4, 5, 8];
export const rt = Math.sqrt(3);
export function poly(c: C, color: string, ...p: number[]) {
  c.beginPath();
  for (let j = 0; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
export function hex(c: C, x: number, y: number, s: number) {
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = ((i - 0.5) * Math.PI) / 3;
    c.lineTo(x + s * Math.cos(a), y + s * Math.sin(a));
  }
  c.closePath();
}
import { surface } from "./landscape";
export function color(t: Tile, m = 0) {
  const base = palette[terrains.indexOf(t.terrain)] || "#69815a";
  if (!m)
    return t.terrain === "Ocean"
      ? t.elevation < -0.68
        ? "#12365a"
        : t.elevation < -0.37
          ? "#145078"
          : "#106d8e"
      : base;
  if (m === 1)
    return water(t)
      ? "#77999f"
      : peak(t)
        ? "#9e7854"
        : forest(t)
          ? "#99985d"
          : t.terrain === "Desert"
            ? "#e2b775"
            : "#e2cf9d";
  if (m === 2) return peak(t) ? "#cec8b8" : forest(t) ? "#32724c" : base;
  if ([3, 9, 15, 16, 17].includes(m)) {
    const k =
      m === 16
        ? t.plate
        : m === 15
          ? t.watershed
          : m === 9
            ? t.biome.split("").reduce((a, b) => a + b.charCodeAt(0), 0)
            : t.landmass;
    return water(t) && m !== 16 ? base : "hsl(" + k * 137 + " 40% 54%)";
  }
  const group = commodity(t.resource)?.category;
  if (m >= 10 && m <= 13) {
    const match =
      m === 10
        ? !!t.resource
        : m === 11
          ? group === "Strategic"
          : m === 12
            ? group === "Luxury"
            : !!t.wonder;
    return match
      ? m === 13
        ? "#ba905a"
        : "#86aa78"
      : water(t)
        ? "#163852"
        : peak(t)
          ? "#807565"
          : forest(t)
            ? "#335449"
            : "#506759";
  }
  const v: Record<number, number> = {
    4: (t.elevation + 1) / 2,
    5: (t.temperature + 25) / 65,
    6: t.rainfall / 2100,
    7: t.moisture / 100,
    8: fertility(t) / 100,
    10: +!!t.resource,
    11: +(group === "Strategic"),
    12: +(group === "Luxury"),
    13: +!!t.wonder,
    14: +!!t.watershed,
    18: -t.elevation,
    19: getMovementCost(t) / 4,
    20: fertility(t) / 100,
    21: +!!t.start,
    22: Object.values(getTileYields(t)).reduce((a, b) => a + b) / 7,
    23: +peak(t),
    24: +isFinite(getMovementCost(t)),
  };
  const q = 4 * Math.max(0, Math.min(1, v[m] || 0)),
    j = Math.min(3, Math.floor(q));
  const stops = [
    [32, 63, 101],
    [48, 141, 159],
    [118, 192, 151],
    [243, 199, 109],
    [209, 82, 62],
  ];
  return (
    "rgb(" +
    stops[j]
      .map((n, i) => Math.round(n + (stops[j + 1][i] - n) * (q - j)))
      .join(",") +
    ")"
  );
}
import { asset } from "./illustrations/library";
import { detail, edge, shore as paintShore } from "./illustrations/details";
import { medallion, sprite } from "./illustrations/sprites";
import { watercourse } from "./illustrations/watercourse";
export function draw(
  c: C,
  w: World,
  m: number,
  o: number[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  R: number,
  surveyed?: ReadonlySet<number>,
) {
  const has = (i: number) => o.includes(i),
    fine = R >= 12 && !m;
  const cells = [];
  for (
    let r = Math.max(0, Math.floor(y0 / 1.5) - 1);
    r < Math.min(w.height, y1 / 1.5 + 1.8);
    r++
  )
    for (let col = Math.floor(x0 / rt) - 1; col < x1 / rt + 1; col++) {
      const p = axial(col, r),
        t = w.tiles[index(w, p)];
      if (!t) continue;
      const { x, y } = pixel(p),
        fill = color(t, !m && R < 10 ? 2 : m);
      cells.push({ x, y, t, fill });
      hex(c, x, y, 1.025);
      c.fillStyle = fill;
      c.fill();
    }
  for (const { x, y, t, fill } of cells) {
    c.save();
    c.translate(x, y);
    const rand = random(w.seed + "." + t.id);
    if (!m && R >= 10) {
      hex(c, 0, 0, 1.01);
      c.clip();
      const wet = water(t);
      const g = c.createLinearGradient(-0.45, -0.92, 0.45, 0.92);
      g.addColorStop(0, wet ? "#62dbeb15" : "#ffef9826");
      g.addColorStop(1, wet ? "#02214122" : "#4d512218");
      c.fillStyle = g;
      c.fill();
      for (let d = 0; d < 6; d++) {
        const n =
          w.tiles[index(w, { q: t.q + dirs[d][0], r: t.r + dirs[d][1] })];
        if (!n) continue;
        const shore = water(n) !== wet;
        if (!shore && fill === color(n)) continue;
        c.save();
        c.rotate((d * Math.PI) / 3);
        const grad = c.createLinearGradient(0.87, 0, shore ? 0.25 : 0.07, 0);
        grad.addColorStop(
          0,
          shore ? (wet ? "#dcfff3" : "#f9df98") : color(n) + "85",
        );
        if (shore) {
          grad.addColorStop(0.12, wet ? "#78e5d4" : "#ddbd72");
          grad.addColorStop(0.48, wet ? "#41cacc90" : "#dec37245");
        }
        grad.addColorStop(1, "transparent");
        c.fillStyle = grad;
        c.fillRect(0, -0.82, 0.9, 1.64);
        if (shore && wet && asset("Overlay", "Shoreline")) paintShore(c, rand);
        c.restore();
      }
      if (fine) surface(c, Math.floor(rand() * 12), wet);
    }
    if (!m) {
      const custom = asset("Terrain", t.terrain);
      if (custom) {
        hex(c, 0, 0, 1);
        c.clip();
        c.drawImage(custom, -1, -1, 2, 2);
      }
    }
    if (has(0) && R > 6) {
      const grid = asset("Overlay", "Hex grid");
      if (grid) c.drawImage(grid, -1, -1, 2, 2);
      else {
        hex(c, 0, 0, 1);
        c.strokeStyle = m ? "#10243155" : "#192e3150";
        c.lineWidth = 0.8 / R;
        c.stroke();
      }
    }
    c.restore();
  }
  if (!m && R >= 6 && !asset("Overlay", "Shoreline")) {
    for (const { x, y, t } of cells) {
      if (!water(t)) continue;
      const land = dirs.map(([q, r]) => {
        const other = w.tiles[index(w, { q: t.q + q, r: t.r + r })];
        return other && !water(other);
      });
      land.forEach((on, d) => {
        if (!on) return;
        c.save();
        c.translate(x, y);
        c.rotate((d * Math.PI) / 3);
        watercourse(
          c,
          random(w.seed + "coast" + t.id + "." + d),
          land[(d + 5) % 6],
          land[(d + 1) % 6],
          0,
        );
        c.restore();
      });
    }
  }
  for (const { x, y, t } of cells) {
    c.save();
    c.translate(x, y);
    const rand = random("art" + w.seed + t.id);
    if (!m && R >= 10) {
      const variant = Math.floor(rand() * 12);
      if (has(3)) detail(c, "Relief", t.relief, variant, rand, t.temperature);
      if (t.terrain === "Desert" && !peak(t))
        detail(c, "Biome", "Sand Dunes", variant, rand);
      if (
        asset("Biome", t.biome) &&
        (t.biome !== "Sand Dunes" || t.terrain !== "Desert")
      )
        detail(c, "Biome", t.biome, variant, rand);
      for (const f of t.features)
        if (has(2) || !/Woods|forest|Forest/.test(f))
          detail(c, "Feature", f, variant, rand);
    }
    for (const [d, e] of Object.entries(t.edges)) {
      if (e.flow && !has(1) && m !== 14) continue;
      c.save();
      c.rotate((+d * Math.PI) / 3);
      const kind = ["To sea", "To target"].includes(e.kind) ? "River" : e.kind;
      if (e.flow && !asset("Edge", kind)) {
        watercourse(
          c,
          random(w.seed + "river" + t.id + "." + d),
          !!edgeAt(w, t, (+d + 5) % 6)?.flow,
          !!edgeAt(w, t, (+d + 1) % 6)?.flow,
          e.flow,
        );
      } else edge(c, kind, e.flow);
      c.restore();
    }
    c.restore();
  }
  // Paint symbols last so tall foreground relief cannot cover neighboring markers.
  for (const { x, y, t } of cells) {
    if (surveyed && !surveyed.has(t.id)) continue;
    c.save();
    c.translate(x, y);
    const group = commodity(t.resource)?.category;
    const showResource =
      (has(4) && (m < 4 || m === 9 || m === 17)) ||
      m === 10 ||
      (m === 11 && group === "Strategic") ||
      (m === 12 && group === "Luxury");
    const badge =
      (has(6) || m === 21) && t.start
        ? "Start"
        : ((has(5) && (m < 4 || m === 9 || m === 17)) || m === 13) && t.wonder
          ? "Wonder"
          : showResource && t.resource
            ? "Resource"
            : "";
    if (badge === "Wonder" && !m)
      c.drawImage(
        sprite(t.wonder, "Wonder", true, false, true),
        -1.12,
        -1.18,
        2.24,
        2.24,
      );
    else if (badge)
      medallion(
        c,
        badge === "Resource"
          ? t.resource
          : badge === "Wonder"
            ? t.wonder
            : t.start,
        badge,
      );
    if (badge === "Wonder" && showResource && t.resource) {
      c.save();
      c.translate(0.47, 0.41);
      c.scale(0.54, 0.54);
      medallion(c, t.resource, "Resource");
      c.restore();
    }
    const label =
      (has(7) && offset(t) + "," + t.r) ||
      (has(8) && t.name) ||
      (has(9) && Object.values(getTileYields(t)).reduce((a, b) => a + b)) ||
      "";
    if (label) {
      c.save();
      c.translate(0, badge ? 0.69 : 0.08);
      c.scale(0.01, 0.01);
      c.fillStyle = "#fff6d5";
      c.font = "600 34px Segoe UI, sans-serif";
      c.textAlign = "center";
      c.lineJoin = "round";
      c.lineWidth = 7;
      c.strokeStyle = "#13232bd9";
      c.strokeText(String(label), 0, 0, 164);
      c.fillText(String(label), 0, 0, 164);
      c.restore();
    }
    c.restore();
  }
}
export function picture(w: World, width: number, m = 0, o: number[] = []) {
  const c = document.createElement("canvas"),
    R = width / (rt * (w.width + 0.5));
  c.width = width;
  c.height = Math.ceil((1.5 * w.height + 0.5) * R);
  const ctx = c.getContext("2d")!;
  ctx.scale(R, R);
  ctx.translate(0.866, 1);
  draw(
    ctx,
    { ...w, wrapX: false },
    m,
    o,
    0,
    0,
    w.width * rt,
    w.height * 1.5,
    R,
  );
  return c;
}
