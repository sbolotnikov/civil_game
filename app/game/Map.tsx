import { useEffect, useRef, useState } from "react";
import { draw, hex, rt } from "../art";
import { say } from "./text";
import { World } from "../engine/model";
import { axial, pixel, index, fromPixel } from "../engine/hex";
import { openStep, preview } from "./battle";
import { Unit } from "./engine";
import { Game, territory } from "./engine";
import { Book, Def } from "./rules";
export function icon(d: Def) {
  if (d.kind === "Supply")
    return "/resources/" + encodeURIComponent(d.name) + ".svg";
  return /^([A-Z]\d+|T0[1-9])$/.test(d.id)
    ? "/game/" + d.kind + "/" + d.id + ".svg"
    : "/game/book.svg";
}
export function Board({
  inspect,
  w,
  g,
  b,
  active,
  target,
  focus,
  select,
}: {
  w: World;
  inspect: () => void;
  g: Game;
  b: Book;
  active?: Unit;
  target: number;
  focus: number[];
  select: (j: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    [center, pan] = useState(pixel(w.tiles[focus[0]])),
    [z, zoom] = useState(44),
    drag = useRef<number[]>([]);
  useEffect(() => pan(pixel(w.tiles[focus[0]])), [focus, w]);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!,
      imgs = new Map<string, HTMLImageElement>();
    let frame = 0;
    function render() {
      const W = canvas.clientWidth,
        H = canvas.clientHeight,
        dpr = window.devicePixelRatio || 1;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      const l = center.x - W / 2 / z,
        t = center.y - H / 2 / z;
      ctx.scale(z * dpr, z * dpr);
      ctx.translate(-l, -t);
      draw(ctx, w, 0, [0, 1, 2, 3, 4, 5], l, t, l + W / z, t + H / z, z);
      const seen = new Set(g.nations[0].seen),
        colors = ["#ffd77f", "#64e3ff", "#ff9078", "#8af8ad"],
        borders = new Map<number, string>();
      g.nations.forEach((n, k) =>
        n.cities.forEach((c) =>
          territory(w, g, c).forEach((j) => borders.set(j, colors[k])),
        ),
      );
      function paint(url: string, x: number, y: number, size: number) {
        if (!imgs.has(url)) {
          const img = new Image();
          imgs.set(url, img);
          img.onload = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(render);
          };
          img.src = url;
        }
        const img = imgs.get(url)!;
        if (img.naturalWidth)
          ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
      }
      for (
        let r = Math.max(0, Math.floor(t / 1.5) - 1);
        r < Math.min(w.height, (t + H / z) / 1.5 + 2);
        r++
      )
        for (
          let col = Math.floor(l / rt) - 1;
          col < (l + W / z) / rt + 1;
          col++
        ) {
          const p = axial(col, r),
            j = index(w, p),
            { x, y } = pixel(p);
          if (j < 0) continue;
          hex(ctx, x, y, 1.01);
          if (!seen.has(j)) {
            ctx.fillStyle = (r + col) % 2 ? "#122737" : "#142b3b";
            ctx.fill();
            continue;
          }
          if (borders.has(j) || j === target) {
            ctx.fillStyle = (borders.get(j) || "#ffffff") + "24";
            ctx.fill();
            ctx.strokeStyle = j === target ? "white" : borders.get(j)!;
            ctx.lineWidth = j === target ? 0.075 : 0.035;
            ctx.stroke();
          }
          if (g.roads[j]) {
            ctx.fillStyle = "#72452a";
            ctx.fillRect(x - 0.8, y - 0.05, 1.6, 0.1);
          }
          if (g.tiles[j])
            paint(icon(b.by[g.tiles[j]]), x - 0.4, y + 0.27, 0.75);
          if (active) {
            const attack = preview(w, g, b, g.nations[0], active, j);
            const step = openStep(w, g, b, g.nations[0], active, j);
            if (step || attack || active.at === j) {
              hex(ctx, x, y, 0.92);
              ctx.fillStyle = attack ? "#f43c3755" : "#56eeee33";
              ctx.fill();
              ctx.lineWidth = 0.071;
              ctx.strokeStyle = attack
                ? "#ff6654"
                : step
                  ? "#83fff4"
                  : "#fff2ad";
              ctx.stroke();
              if (step) {
                ctx.beginPath();
                ctx.arc(x, y, 0.11, 0, 7);
                ctx.fillStyle = "#e2fffa";
                ctx.fill();
              }
            }
          }
          g.nations.forEach((n, k) => {
            for (const c of n.cities) {
              const district = Object.keys(c.sites).find(
                (id) => c.sites[id] === j,
              );
              if (district) paint(icon(b.by[district]), x, y, 1.25);
              if (c.at !== j) continue;
              paint("/game/city.svg", x, y, 1.65);
              const size = Math.max(0.25, 12 / z);
              ctx.font = "bold " + size + "px Georgia";
              ctx.textAlign = "center";
              const label =
                  c.name +
                  "  ·  " +
                  c.pop +
                  ((c.hp ?? 100) < 100 ? " ♥" + c.hp : ""),
                width = ctx.measureText(label).width + 0.4;
              ctx.fillStyle = "#0b1d2b";
              ctx.fillRect(x - width / 2, y - 0.88 - size, width, size * 1.5);
              ctx.fillStyle = colors[k];
              ctx.fillText(label, x, y - 0.78);
            }
            n.units
              .filter((u) => u.at === j)
              .forEach((u, i) => {
                const a = x + 0.52 - i * 0.5;
                ctx.beginPath();
                ctx.arc(a, y + 0.42, 0.37, 0, 7);
                ctx.fillStyle = "#142331";
                ctx.fill();
                ctx.strokeStyle = colors[k];
                ctx.lineWidth = 0.045;
                ctx.stroke();
                paint(icon(b.by[u.id]), a, y + 0.42, 0.68);
                if (u.hp < 100 || active === u) {
                  ctx.fillStyle = "#09171f";
                  ctx.fillRect(a - 0.35, y + 0.78, 0.7, 0.105);
                  ctx.fillStyle = u.hp < 40 ? "#ff8263" : "#6effb1";
                  ctx.fillRect(a - 0.35, y + 0.78, 0.007 * u.hp, 0.1);
                }
              });
          });
        }
    }
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
      imgs.forEach((i) => (i.onload = null));
    };
  }, [w, g, z, center, target, active, b]);
  const change = (v: number) => zoom(Math.max(16, Math.min(86, v)));
  return (
    <div className="board">
      <canvas
        ref={ref}
        onWheel={(e) => change(z * Math.exp(-e.deltaY * 0.001))}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = [e.clientX, e.clientY, center.x, center.y];
        }}
        onPointerMove={(e) => {
          const [x, y, a, b] = drag.current;
          if (drag.current.length)
            pan({
              x: w.wrapX
                ? a + (x - e.clientX) / z
                : Math.min(w.width * rt, Math.max(0, a + (x - e.clientX) / z)),
              y: Math.max(0, Math.min(w.height * 1.5, b + (y - e.clientY) / z)),
            });
        }}
        onPointerCancel={() => (drag.current = [])}
        onPointerUp={(e) => {
          const [x, y] = drag.current;
          drag.current = [];
          if (Math.hypot(e.clientX - x, e.clientY - y) > 5) return;
          const rect = e.currentTarget.getBoundingClientRect(),
            j = index(
              w,
              fromPixel(
                center.x + (x - rect.left - rect.width / 2) / z,
                center.y + (y - rect.top - rect.height / 2) / z,
              ),
            );
          if (j >= 0) select(j);
        }}
      />
      <div className="magnify">
        <button onClick={inspect}>{say("inspectTile")}</button>
        <button onClick={() => change(z + 8)}>＋</button>
        <button onClick={() => change(z - 8)}>−</button>
      </div>
    </div>
  );
}
