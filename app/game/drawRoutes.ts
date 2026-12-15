import { dirs, index } from "../engine/hex";
import type { World } from "../engine/model";
import type { Game } from "./engine";
import { junction, link } from "./routes";

// Draw exactly half of every link so a wrapped map never draws a line across the viewport.
export function drawRoutes(
  ctx: CanvasRenderingContext2D,
  w: World,
  g: Game,
  j: number,
  x: number,
  y: number,
  seen: Set<number>,
) {
  const own = g.roads[j];
  if (!own && !junction(g, j)) return;
  const t = w.tiles[j],
    arms: { angle: number; id: string }[] = [];
  dirs.forEach(([q, r], k) => {
    const i = index(w, { q: t.q + q, r: t.r + r });
    if (!seen.has(i)) return;
    const pair = link(g, j, i);
    if (pair) arms.push({ angle: (k * Math.PI) / 3, id: pair[0] });
  });
  const isolated = !arms.length;
  if (isolated && !own) return;
  if (isolated) arms.push({ angle: 0, id: own }, { angle: Math.PI, id: own });
  ctx.save();
  ctx.translate(x, y);
  const length = isolated ? 0.31 : Math.sqrt(3) / 2 + 0.008;
  let passStart = 0;
  function line(color: string, width: number, offset = 0, dash: number[] = []) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(passStart, offset);
    ctx.lineTo(length, offset);
    ctx.stroke();
  }
  for (const pass of [0, 1, 2])
    for (const { angle, id } of arms) {
      ctx.save();
      ctx.rotate(angle);
      const tier = Number(id.slice(1)),
        rail = tier === 5 || tier >= 7;
      ctx.lineCap = "butt";
      passStart = pass === 2 ? 0 : -0.01;
      if (pass === 0) {
        ctx.beginPath();
        ctx.arc(
          0,
          0,
          (rail ? 0.31 : tier === 1 ? 0.116 : tier === 2 ? 0.17 : 0.24) / 2,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = "#39291e";
        ctx.fill();
      }
      if (pass === 0)
        line(
          "#29190fe6",
          rail ? 0.31 : tier === 1 ? 0.116 : tier === 2 ? 0.17 : 0.24,
        );
      else if (pass === 1) {
        line(
          rail
            ? "#625548"
            : tier === 1
              ? "#edb869"
              : tier === 2
                ? "#d99953"
                : tier === 3
                  ? "#cec2a8"
                  : "#515865",
          rail ? 0.25 : tier === 1 ? 0.06 : tier === 2 ? 0.115 : 0.19,
        );
      } else if (rail) {
        line("#281f1a", 0.29, 0, [0.055, 0.08934]);
        for (const off of [-0.072, 0.072]) {
          line("#101820", 0.075, off);
          line(
            tier === 5
              ? "#fff5d8"
              : tier === 7
                ? "#bbebff"
                : tier === 8
                  ? "#40fffa"
                  : "#ff99ff",
            0.039,
            off,
          );
        }
      } else if (tier === 1) line("#815934", 0.064, 0, [0.048, 0.09634]);
      else if (tier === 2)
        for (const off of [-0.035, 0.035]) line("#965121", 0.021, off);
      else if (tier === 3) line("#756559", 0.167, 0, [0.022, 0.12234]);
      else {
        for (const off of [-0.084, 0.084]) line("#f8f0dc", 0.024, off);
        line("#ffda6c", 0.029, 0, tier === 6 ? [] : [0.13, 0.0865]);
      }
      ctx.restore();
    }
  if (isolated || arms.length > 2 || arms.length === 1) {
    ctx.beginPath();
    ctx.arc(0, 0, isolated ? 0.106 : 0.079, 0, 2 * Math.PI);
    ctx.fillStyle = "#ffe1a0";
    ctx.fill();
    ctx.strokeStyle = "#422719";
    ctx.lineWidth = 0.038;
    ctx.stroke();
  }
  ctx.restore();
}
