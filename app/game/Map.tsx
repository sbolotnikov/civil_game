import { useEffect, useRef, useState } from "react";
import { draw, hex, rt } from "../art";
import { say } from "./text";
import { World } from "../engine/model";
import { axial, pixel, index, fromPixel } from "../engine/hex";
import F from "../../public/locales/en/spread.json";
import { palette, reach, followers } from "./Spread";
import { movement } from "./tactics";
import { openStep, preview } from "./battle";
import { Unit } from "./engine";
import { Game, territory } from "./engine";
import { Book, Def } from "./rules";
export function icon(d: Def) {
  if (d.kind === "Unit" && d.id === "U4") return "/game/Unit/Settler.svg";
  if (d.kind === "Supply")
    return "/resources/" + encodeURIComponent(d.name) + ".svg";
  return /^([A-Z]\d+|T0[1-9])$/.test(d.id)
    ? "/game/" + d.kind + "/" + d.id + ".svg"
    : "/game/book.svg";
}
export function Board({
  faith,
  toggleFaith,
  sites,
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
  faith?: boolean;
  toggleFaith?: () => void;
  sites?: number[];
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
          territory(w, g, c).forEach((j) => {
            if (!faith || seen.has(c.at))
              borders.set(j, faith ? palette[reach(c)] : colors[k]);
          }),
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
            ctx.fillStyle =
              (borders.get(j) || "#ffffff") +
              (faith && borders.has(j) ? "88" : "24");
            ctx.fill();
            ctx.strokeStyle = j === target ? "white" : borders.get(j)!;
            ctx.lineWidth = j === target ? 0.075 : 0.035;
            ctx.stroke();
          }
          if (sites?.includes(j)) {
            const k = sites.indexOf(j);
            ctx.fillStyle = k < 3 ? "#ffce5266" : "#46ffae55";
            ctx.fill();
            ctx.strokeStyle =
              j === target ? "white" : k < 3 ? "#ffdb62" : "#56fbb2";
            ctx.lineWidth = j === target ? 0.13 : 0.06;
            ctx.stroke();
            if (k < 3) {
              ctx.fillStyle = "#19283c";
              ctx.fillRect(x - 0.24, y - 0.56, 0.48, 0.48);
              ctx.fillStyle = "#ffdb62";
              ctx.font = "bold 0.36px sans-serif";
              ctx.fillText(String(k + 1), x - 0.11, y - 0.18);
            }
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
                const { cost, route } = movement(w, g, b, active, j);
                ctx.save();
                ctx.fillStyle = route === "bank" ? "#006ac2" : "#0c2337";
                ctx.beginPath();
                ctx.roundRect(x - 0.43, y - 0.23, 0.86, 0.46, 0.17);
                ctx.fill();
                ctx.strokeStyle = route === "bank" ? "#72cbff" : "#83fff4";
                ctx.lineWidth = 0.034;
                ctx.stroke();
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.font = "bold 0.31px sans-serif";
                ctx.fillStyle = "white";
                ctx.fillText(String(cost), x, y, 0.78);
                ctx.restore();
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
                  (faith
                    ? g.nations[0].symbol + " " + followers(c) + "/" + c.pop
                    : c.pop) +
                  ((c.hp ?? 100) < 100 ? " ♥" + c.hp : ""),
                width = ctx.measureText(label).width + 0.4;
              ctx.fillStyle = "#0b1d2b";
              ctx.fillRect(x - width / 2, y - 0.88 - size, width, size * 1.5);
              ctx.fillStyle = faith ? palette[reach(c)] : colors[k];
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
                if (u.stance !== "ready") {
                  ctx.save();
                  ctx.fillStyle = "#0a1a29";
                  ctx.beginPath();
                  ctx.arc(a + 0.2, y + 0.13, 0.21, 0, 7);
                  ctx.fill();
                  ctx.textAlign = "center";
                  ctx.textBaseline = "middle";
                  ctx.font = "bold 0.33px sans-serif";
                  ctx.fillStyle =
                    u.stance === "fortified" ? "#ffda73" : "#86ffba";
                  ctx.fillText(
                    u.stance === "fortified" ? "\u265c" : "+",
                    a + 0.2,
                    y + 0.13,
                  );
                  ctx.restore();
                }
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
  }, [w, g, z, center, target, active, b, sites, faith]);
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
        {!sites && <button onClick={inspect}>{say("inspectTile")}</button>}
        {toggleFaith && (
          <button
            className={faith ? "sel" : ""}
            aria-pressed={!!faith}
            onClick={toggleFaith}
          >
            {faith ? F.hide : F.map}
          </button>
        )}
        <button onClick={() => change(z + 8)}>＋</button>
        <button onClick={() => change(z - 8)}>−</button>
      </div>
    </div>
  );
}
