import { createNoise2D } from "simplex-noise";
import { random } from "./engine/generate";
type C = CanvasRenderingContext2D;
type Rand = () => number;
const atlas = new Map<string, HTMLCanvasElement>();
function stamp(
  c: C,
  key: string,
  paint: (g: C, r: Rand) => void,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  let image = atlas.get(key);
  if (!image) {
    image = document.createElement("canvas");
    image.width = image.height = 192;
    const g = image.getContext("2d", { willReadFrequently: true })!;
    g.scale(192, 192);
    paint(g, random(key));
    atlas.set(key, image);
  }
  c.drawImage(image, x, y, w, h);
}
function dot(c: C, x: number, y: number, r: number, h: number, fill: string) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, r, h, 0, 0, Math.PI * 2);
  c.fill();
}
function ramp(
  c: C,
  x: number,
  y: number,
  u: number,
  v: number,
  ...colors: string[]
) {
  const g = c.createLinearGradient(x, y, u, v);
  colors.forEach((f, i) => g.addColorStop(i / (colors.length - 1), f));
  return g;
}
// Draw a broken skyline and vary the light on each face of the ridge.
export function summit(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  variant: number,
  snow = true,
) {
  stamp(
    c,
    "peak" + variant + snow,
    (g, r) => {
      const summit = 0.41 + r() * 0.18,
        tip = 0.08 + r() * 0.12;
      const cast = g.createRadialGradient(0.54, 0.81, 0.02, 0.54, 0.81, 0.46);
      cast.addColorStop(0, "#263332bc");
      cast.addColorStop(1, "#28302c00");
      g.save();
      g.translate(0, 0.54);
      g.scale(1, 0.33);
      g.fillStyle = cast;
      g.fillRect(0, 0, 1, 1.45);
      g.restore();
      const vertices = Array.from({ length: 17 }, (_, j) => {
        const a = 0.035 + j * 0.058,
          b = 0.75 + r() * 0.115,
          tilt = (a - summit) * 0.64;
        const points = [[summit, tip]];
        for (let i = 1; i <= 8; i++) {
          const u = i / 8,
            shift = Math.sin(u * Math.PI);
          points.push([
            summit +
              (a - summit) * u +
              shift * (tilt * 0.12 + 0.075 * (r() - 0.5)),
            tip + (b - tip) * u + 0.065 * (r() - 0.5),
          ]);
        }
        return points;
      });
      const bright = [
        "#dfd6b9",
        "#b8ad94",
        "#9f9783",
        "#beb9a5",
        "#a39a88",
        "#777669",
      ];
      const shade = [
        "#354456",
        "#5a6770",
        "#3a4852",
        "#6a7581",
        "#475567",
        "#414c57",
      ];
      for (let j = 0; j < 16; j++) {
        const a = vertices[j],
          b = vertices[j + 1],
          sun = j < 6 || (j < 10 && j % 2 === 0);
        const hue = (sun ? bright : shade)[Math.floor(r() * 6)];
        const snowLine = snow ? 2 + Math.floor(r() * 3) : 0;
        for (let i = 0; i < 8; i++) {
          const [u, v] = a[i],
            [p, q] = b[i],
            [s, t] = b[i + 1],
            [l, m] = a[i + 1];
          const cap = i < snowLine;
          g.fillStyle = cap ? (sun ? "#fffbed" : "#b2c7d8") : hue;
          g.strokeStyle = g.fillStyle;
          g.lineWidth = 0.008;
          g.beginPath();
          g.moveTo(u, v);
          g.lineTo(p, q);
          g.lineTo(s, t);
          g.lineTo(l, m);
          g.closePath();
          g.fill();
          g.stroke();
          g.fillStyle = r() > 0.54 ? "#fff6d72d" : "#1b263527";
          g.beginPath();
          g.moveTo(l, m);
          g.lineTo(s, t);
          g.lineTo(u, v);
          g.fill();
        }
      }
      g.globalCompositeOperation = "destination-in";
      g.fillStyle = ramp(g, 0, 0.59, 0, 0.88, "#fff", "#fffe", "#fff0");
      g.fillRect(0, 0, 1, 1);
    },
    x - w / 2,
    y - h,
    w,
    h,
  );
}
function pine(c: C, x: number, y: number, s: number, r: Rand) {
  dot(c, x + s * 0.16, y, s * 0.39, s * 0.087, "#142b2790");
  c.fillStyle = "#50382a";
  c.fillRect(x - s * 0.03, y - s * 0.33, s * 0.06, s * 0.33);
  const hue = 139 + r() * 24;
  for (let j = 0; j < 4; j++) {
    const a = s * (0.34 + j * 0.19),
      b = s * (0.34 - j * 0.059);
    c.fillStyle = ramp(
      c,
      x - b,
      y,
      x + b,
      y,
      "#97b862",
      "hsl(" + hue + " 43% " + (23 + 3 * j) + "%)",
      "#0a302c",
      "#102e29",
    );
    c.beginPath();
    c.moveTo(x, y - a - s * 0.25);
    for (let k = -4; k <= 4; k++)
      c.lineTo(
        x + (k * b) / 4,
        y - a + s * (0.15 + r() * 0.085 - Math.abs(k) * 0.015),
      );
    c.fill();
  }
}
function crown(
  c: C,
  x: number,
  y: number,
  s: number,
  r: Rand,
  tropical: boolean,
) {
  dot(c, x + s * 0.19, y, s * 0.63, s * 0.22, "#172f2988");
  const hue = tropical ? 119 + r() * 24 : 91 + r() * 22;
  c.fillStyle = ramp(
    c,
    x - s * 0.23,
    y - s * 0.84,
    x + s * 0.15,
    y,
    "hsl(" + hue + " 46% 52%)",
    "hsl(" + hue + " 48% 27%)",
    "#113b2b",
  );
  c.beginPath();
  for (let j = 0; j < 20; j++) {
    const a = (j * Math.PI) / 10,
      b = s * (0.39 + r() * 0.14);
    c.lineTo(x + b * Math.cos(a), y - s * 0.51 + b * Math.sin(a));
  }
  c.fill();
  for (let j = 0; j < 12; j++) {
    const a = r() * 0.6 - 0.4,
      b = r() * 0.49 - 0.37;
    dot(
      c,
      x + s * a,
      y + s * (b - 0.54),
      s * (r() * 0.1 + 0.057),
      s * 0.09,
      "hsla(" + hue + " 46% " + (40 - (a + b) * 24) + "% / .6)",
    );
  }
}
export function grove(c: C, k: number, tropical: boolean) {
  stamp(
    c,
    "woods" + k + tropical,
    (g, r) => {
      dot(g, 0.52, 0.58, 0.29, 0.19, "#163f2930");
      for (let i = 0; i < 38; i++) {
        const y = (i / 38) * 0.64 + 0.27,
          x = 0.5 + (r() - 0.5) * (0.86 - Math.abs(y - 0.58) * 0.67),
          s = 0.076 + r() * 0.128;
        if (tropical || r() < 0.47) crown(g, x, y, s * 0.86, r, tropical);
        else pine(g, x, y, s, r);
      }
    },
    -1.05,
    -1.15,
    2.1,
    1.96,
  );
}
export function hills(c: C, k: number, dune: boolean) {
  stamp(
    c,
    "hill" + k + dune,
    (g, r) => {
      for (let j = 0; j < 4; j++) {
        const a = 0.34 + r() * 0.32,
          b = 0.36 + j * 0.127,
          h = 0.08 + r() * 0.18;
        g.fillStyle = ramp(
          g,
          a - 0.08,
          b - h,
          a + 0.04,
          b + 0.03,
          ...(dune
            ? ["#ffe6a4", "#f6c269", "#c27832", "#bd742000"]
            : ["#e5e792b0", "#a5b55988", "#37482590", "#35471d00"]),
        );
        g.beginPath();
        g.moveTo(a - 0.33, b);
        g.bezierCurveTo(
          a - 0.09,
          b - h * 0.49,
          a - 0.12,
          b - h * 1.48,
          a + 0.08,
          b - h * 0.85,
        );
        g.lineTo(a + 0.33, b + 0.03);
        g.fill();
        g.strokeStyle = dune ? "#ffe6a585" : "#ecf4b261";
        g.lineWidth = 0.006;
        g.stroke();
      }
    },
    -0.96,
    -0.94,
    1.92,
    1.84,
  );
}
export function surface(c: C, k: number, wet: boolean) {
  stamp(
    c,
    "ground" + k + wet,
    (g, r) => {
      const n = createNoise2D(r),
        image = g.createImageData(192, 192);
      for (let i = 0; i < 192 * 192; i++) {
        const x = (i % 192) / 192,
          y = Math.floor(i / 192) / 192;
        const f =
          n(x * 2, y * 3) * 0.55 +
          n(x * 6, y * (wet ? 27 : 9)) * 0.25 +
          n(x * 19, y * 31) * 0.2 +
          (r() - 0.5) * 0.32;
        image.data.set(
          f > 0
            ? [255, 249, 187, Math.abs(f) * 43]
            : [10, 40, 37, Math.abs(f) * 51],
          i * 4,
        );
      }
      g.putImageData(image, 0, 0);
      for (let j = 0; j < (wet ? 50 : 125); j++) {
        const x = r(),
          y = r();
        dot(
          g,
          x,
          y,
          0.004 + r() * (wet ? 0.067 : 0.016),
          r() * 0.004,
          wet ? "#c6ffff5c" : j % 2 ? "#f9ebab77" : "#35522655",
        );
        if (!wet && j % 5 === 0)
          dot(g, x + 0.008, y - 0.01, 0.003, 0.011, "#405d3361");
      }
    },
    -1,
    -1,
    2,
    2,
  );
}
export function landscapePreview(c: C, i: number) {
  const r = random("vista" + i);
  c.scale(3, 3);
  const wet = i >= 5;
  c.fillStyle = ramp(
    c,
    0,
    0,
    0,
    42,
    [
      "#76bfc6",
      "#81b7c7",
      "#df9160",
      "#8a9cae",
      "#5496bc",
      "#4fafca",
      "#32679b",
      "#78adc6",
    ][i],
    i === 2 ? "#ffe39c" : "#fff1cb",
  );
  c.fillRect(0, 0, 160, 80);
  dot(c, i === 2 ? 113 : 55, 24, 10, 10, "#fff6cdd9");
  for (let j = 0; j < 35; j++)
    dot(c, r() * 160, r() * 21 + 6, r() * 22, r() * 2, "#fff4df44");
  if (i !== 2 && i !== 6)
    for (let j = 0; j < 6; j++) {
      summit(
        c,
        j * 33,
        55,
        86,
        25 + r() * 42 + (i === 4 ? 18 : 0),
        j,
        i === 4 || i === 7,
      );
    }
  const colors = [
    ["#d6de74", "#79aa43", "#315d33"],
    ["#fae39a", "#d8a747", "#885322"],
    ["#ffda89", "#eea652", "#a15229"],
    ["#c9c490", "#859678", "#394b40"],
    ["#ffffff", "#d3e8f5", "#8fa9c5"],
    ["#6cd7c7", "#19aabd", "#147591"],
    ["#568cb3", "#1a6691", "#0e3159"],
    ["#9addda", "#4ca6b0", "#1d586e"],
  ][i];
  if (wet) {
    c.fillStyle = ramp(c, 0, 36, 0, 78, ...colors);
    c.fillRect(0, 36, 160, 44);
    for (let j = 0; j < 180; j++)
      dot(c, r() * 160, r() * 44 + 36, r() * 9, 0.12 + r() * 0.44, "#f7ffff72");
  }
  if (!wet || i !== 6)
    for (let j = 0; j < 3; j++) {
      const b = wet ? 40 + j * 13 : 37 + j * 13;
      c.fillStyle = ramp(
        c,
        0,
        b - 8,
        0,
        b + 21,
        ...(wet
          ? i === 5
            ? ["#488044", "#f8db91", "#fff6d6"]
            : ["#437655", "#1d4436", "#20372e"]
          : colors),
      );
      c.beginPath();
      c.moveTo(0, b - 6);
      c.bezierCurveTo(45, b - 15, 70, b + 13, 160, b - 4);
      c.lineTo(160, 80);
      c.lineTo(0, 80);
      c.closePath();
      if (wet) {
        c.beginPath();
        c.moveTo(0, b - 7);
        c.quadraticCurveTo(25 + j * 8, b + 5, 85 - j * 15, b + 8);
        c.quadraticCurveTo(32, b + 11, 0, b + 11);
      }
      c.fill();
      if (i !== 2 && i !== 1)
        for (let k = 0; k < 14; k++) {
          const x = r() * 48 + (wet ? 0 : k > 6 ? 110 : 0);
          pine(c, x, b + 2 + r() * 5, (0.45 + r()) * (5 + j * 7), r);
        }
    }
  for (let j = 0; j < 500; j++)
    dot(
      c,
      r() * 160,
      r() * 31 + 49,
      r() * 0.91,
      0.2 + r() * 0.49,
      j % 2 ? "#ffefb66c" : "#1f38252e",
    );
}
