import { grove, hills, summit } from "../landscape";
import { asset } from "./library";
import { studio, Brush } from "./paint";
import { random } from "../engine/generate";

export function detail(
  c: Brush,
  group: string,
  name: string,
  k = 1,
  rand = random(name),
  temperature = 12,
  original = false,
) {
  const img = !original && asset(group, name);
  if (img) {
    c.drawImage(img, -1, -1, 2, 2);
    return;
  }
  const { dot } = studio(c);
  if (name === "Hills") hills(c, k, false);
  else if (name === "Sand Dunes") hills(c, k, true);
  else if (group === "Feature" && /Woods|forest|Forest/.test(name))
    grove(c, k, name === "Rainforest");
  else if (name.includes("Mountain")) {
    dot(0.11, 0.25, 0.82, 0.41, "#18392844");
    summit(c, -0.43, 0.42, 1.35, 1.26 + rand() * 0.85, k, temperature < 12);
    summit(c, 0.44, 0.55, 1.39, 1.29 + rand() * 0.83, (k + 1) % 6, true);
    summit(
      c,
      rand() * 0.46 - 0.23,
      0.88,
      2.03,
      1.88 + rand() * 0.7,
      k,
      temperature < 28,
    );
  } else if (name === "Oasis") {
    dot(0, 0, 0.48, 0.27, "#568443");
    dot(0, 0, 0.35, 0.17, "#66d4ce");
    c.save();
    c.scale(0.45, 0.45);
    c.translate(-0.5, -0.37);
    grove(c, 2, true);
    c.restore();
  } else if (name === "Volcano") {
    summit(c, 0, 0.67, 2, 1.65, 1, false);
    dot(-0.075, -0.52, 0.12, 0.065, "#ff702b");
  } else if (name === "Marsh" || name === "Reef") {
    const reef = name === "Reef";
    for (let j = 0; j < (reef ? 14 : 9); j++)
      dot(
        rand() - 0.5,
        rand() - 0.5,
        reef ? 0.1 : 0.21,
        0.06,
        reef ? "#95edcc" : "#71a999",
      );
  }
}
export function shore(c: Brush, rand: () => number, original = false) {
  const image = !original && asset("Overlay", "Shoreline");
  if (image) {
    c.drawImage(image, 0, -0.5, 1, 1);
    return;
  }
  const line = new Path2D();
  for (let j = 0; j <= 24; j++) {
    const u = j / 24;
    line.lineTo(
      0.86 -
        Math.sin(Math.PI * u) *
          (0.07 + 0.04 * Math.sin(14 * u) + rand() * 0.055),
      u - 0.5,
    );
  }
  c.lineJoin = "round";
  for (const [color, width] of [
    ["#a4fff556", 0.23],
    ["#d5ffeb", 0.078],
    ["#fffbea", 0.033],
  ] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(line);
  }
  const { dot } = studio(c);
  for (let j = 0; j < 19; j++)
    dot(
      0.53 + rand() * 0.24,
      rand() - 0.5,
      0.009,
      0.011 + rand() * 0.033,
      "#effff9ad",
    );
}
export function edge(c: Brush, name: string, flow: number, original = false) {
  const img = !original && asset("Edge", name);
  if (img) {
    c.drawImage(img, 0.366, -0.5, 1, 1);
    return;
  }
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(0.866, -0.5);
  c.bezierCurveTo(0.72, -0.12, 1, 0.12, 0.866, 0.5);
  c.lineWidth = 0.13 + Math.min(flow * 0.027, 0.16);
  c.strokeStyle = flow ? "#4d603e" : "#423429";
  c.stroke();
  c.lineWidth *= 0.78;
  c.strokeStyle = flow ? "#14759a" : "#795b3a";
  c.stroke();
  c.lineWidth *= 0.48;
  c.strokeStyle = flow ? "#77daed" : "#c39e76";
  c.stroke();
}
