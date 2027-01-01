import { color, hex } from "./art";
import { mod, offset, type Grid, type Point } from "./engine/hex";
import type { World } from "./engine/model";
export const miniSize = (w: Grid) => ({
  width: w.width * 6 + 3,
  height: w.height * 5 + 2,
});
export const miniPoint = (t: Point) => ({
  x: offset(t) * 6 + (t.r % 2) * 3 + 3,
  y: t.r * 5 + 3,
});
const sx = 6 / Math.sqrt(3),
  sy = 5 / 1.5;
export function miniPan(w: Grid, u: number, v: number) {
  const size = miniSize(w),
    limit = (n: number, max: number) => Math.max(0, Math.min(n, max));
  return {
    x: limit(u * size.width - 3, w.width * 6 - 3) / sx,
    y: limit(v * size.height - 3, (w.height - 1) * 5) / sy,
  };
}
export function miniWindows(
  w: Grid,
  center: { x: number; y: number },
  width: number,
  height: number,
) {
  const period = w.width * 6,
    x = w.wrapX ? mod(center.x * sx, period) : center.x * sx;
  const size = miniSize(w),
    span = width * sx;
  return (w.wrapX ? [-period, 0, period] : [0])
    .map((dx) => ({
      left: ((x + dx + 3 - span / 2) * 100) / size.width,
      top: ((center.y * sy + 3 - (height * sy) / 2) * 100) / size.height,
      width: (span * 100) / size.width,
      height: (height * sy * 100) / size.height,
    }))
    .filter((r) => r.left < 100 && r.left + r.width > 0);
}
export function paintMini(
  canvas: HTMLCanvasElement,
  w: World,
  known?: Set<number>,
) {
  const ctx = canvas.getContext("2d")!;
  Object.assign(canvas, miniSize(w));
  ctx.fillStyle = known ? "#081725" : "#124569";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (known) {
    for (const j of known) if (w.tiles[j]) paintHex(ctx, w.tiles[j]);
  } else for (const t of w.tiles) paintHex(ctx, t);
}
function paintHex(ctx: CanvasRenderingContext2D, t: World["tiles"][number]) {
  const { x, y } = miniPoint(t);
  hex(ctx, x, y, 3.98);
  ctx.fillStyle = t.terrain === "Ocean" ? color(t) : color(t, 2);
  ctx.fill();
}
