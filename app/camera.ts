import { medallion } from "./illustrations/sprites";
import { enclosure, pastePlan } from "./engine/selection";
import { footprint, lookupDefinition, resourceIssue } from "./engine/catalog";
import { draw, rt, hex, color } from "./art";
import { Editor, set, useUI } from "./editor";
import {
  pixel,
  fromPixel,
  index,
  line,
  mod,
  offset,
} from "./engine/hex";
import type { Application, Sprite } from "pixi.js";
export function camera(
  host: HTMLDivElement,
  mini: HTMLCanvasElement,
  ed: Editor,
  info: (s: string, z: number) => void,
) {
  const w = ed.w,
    period = w.width * rt;
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  host.append(canvas);
  let app: Application | undefined,
    pixi: typeof import("pixi.js") | undefined,
    disposed = false;
  let frameKey = "";
  let W = 0,
    H = 0,
    x = period * 0.602,
    y = w.height * 0.7,
    R = 30,
    m = 0,
    o: number[] = [],
    hover = -1,
    prev = -1,
    pan = false,
    space = false,
    raf = 0,
    miniDirty = true;
  const cache = new Map<string, { c: HTMLCanvasElement; s?: Sprite }>();
  function discard(key: string) {
    const e = cache.get(key);
    e?.s?.destroy({ texture: true, textureSource: true });
    cache.delete(key);
  }
  function clear() {
    frameKey = "";
    for (const key of cache.keys()) discard(key);
  }
  import("pixi.js")
    .then(async (lib) => {
      if (disposed || !document.createElement("canvas").getContext("webgl2"))
        return;
      const a = new lib.Application();
      await a.init({
        width: W,
        height: H,
        preference: "webgl",
        autoStart: false,
        background: 0x103e69,
        antialias: false,
      });
      if (disposed) {
        a.destroy(true);
        return;
      }
      app = a;
      pixi = lib;
      host.prepend(a.canvas);
      refresh();
    })
    .catch(() => {});
  function refresh() {
    if (!raf && !disposed) raf = requestAnimationFrame(render);
  }
  function render() {
    raf = 0;
    const { selection, tool } = useUI.getState();
    if (ed.dirty.size) {
      frameKey = "";
      miniDirty = true;
      for (const key of cache.keys()) {
        const [a, b] = key.split(",").map(Number);
        if (
          ed.dirty.size > 100 ||
          [...ed.dirty].some((i) => {
            const p = pixel(w.tiles[i]),
              dx = Math.abs(p.x - a - 5);
            return (
              Math.abs(p.y - b - 5) < 8 &&
              (dx < 8 ||
                (w.wrapX &&
                  Math.abs(dx - Math.round(dx / period) * period) < 8))
            );
          })
        )
          discard(key);
      }
      ed.dirty.clear();
    }
    ctx.resetTransform();
    ctx.clearRect(0, 0, W, H);
    if (!app) {
      ctx.fillStyle = "#103e69";
      ctx.fillRect(0, 0, W, H);
    }
    const L = x - W / 2 / R,
      T = y - H / 2 / R,
      B = R < 10 ? 6 : R < 23 ? 20 : R < 48 ? 42 : 64;
    const current = [x, y, W, H, R, !!app].join();
    if (!app || frameKey !== current) {
      frameKey = current;
      app?.stage.removeChildren();
      for (let a = Math.floor(L / 10) * 10; a < L + W / R; a += 10)
        for (let b = Math.floor(T / 10) * 10; b < T + H / R; b += 10) {
          if (
            b > w.height * 1.5 ||
            b < -10 ||
            (!w.wrapX && (a > period || a < -10))
          )
            continue;
          const key = [a, b, B].join();
          let entry = cache.get(key);
          if (!entry) {
            const c = document.createElement("canvas");
            c.width = c.height = 10 * B;
            const g = c.getContext("2d", { willReadFrequently: true })!;
            g.scale(B, B);
            g.translate(-a, -b);
            draw(g, w, m, o, a, b, a + 10, b + 10, B);
            entry = { c };
          }
          cache.delete(key);
          cache.set(key, entry);
          const X = Math.round((a - L) * R),
            Y = Math.round((b - T) * R),
            width = Math.round((a + 10 - L) * R) - X,
            height = Math.round((b + 10 - T) * R) - Y;
          if (app && pixi) {
            const s = (entry.s ??= new pixi.Sprite(
              pixi.Texture.from(entry.c, true),
            ));
            s.position.set(X, Y);
            s.width = width;
            s.height = height;
            app.stage.addChild(s);
          } else ctx.drawImage(entry.c, X, Y, width, height);
        }
      app?.render();
      while (cache.size > Math.max(90, (W * H) / (R * R * 55)))
        discard(cache.keys().next().value!);
    }
    function outline(i: number, stroke: string) {
      const p = pixel(w.tiles[i]);
      let X = p.x;
      if (w.wrapX) X += Math.round((x - X) / period) * period;
      hex(ctx, (X - L) * R, (p.y - T) * R, R);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.fillStyle = stroke + "32";
      ctx.fill();
      ctx.stroke();
    }
    if (tool === "River" && R >= 12) {
      for (const t of w.tiles) {
        const p = pixel(t);
        if (w.wrapX) p.x += Math.round((x - p.x) / period) * period;
        if (
          p.x < L - 1 ||
          p.x > L + W / R + 1 ||
          p.y < T - 1 ||
          p.y > T + H / R + 1
        )
          continue;
        for (const [d, e] of Object.entries(t.edges))
          if (e.flow) {
            ctx.save();
            ctx.translate((p.x - L) * R, (p.y - T) * R);
            ctx.rotate((+d * Math.PI) / 3);
            ctx.translate(0.866 * R, 0);
            if (e.reverse) ctx.rotate(Math.PI);
            ctx.fillStyle = "#fff";
            ctx.beginPath();
            ctx.moveTo(0, 5);
            ctx.lineTo(-4, -4);
            ctx.lineTo(4, -4);
            ctx.fill();
            ctx.restore();
          }
      }
    }
    selection.forEach((i) => {
      if (w.tiles[i]) outline(i, "#70ffcb");
    });
    const ui = useUI.getState();
    function ghost(i: number, opacity: number) {
      if (R < 9 || !ui.item) return;
      const pos = pixel(w.tiles[i]);
      if (w.wrapX) pos.x += Math.round((x - pos.x) / period) * period;
      ctx.save();
      ctx.translate((pos.x - L) * R, (pos.y - T) * R);
      ctx.scale(R, R);
      ctx.globalAlpha = opacity;
      medallion(ctx, ui.item, tool);
      ctx.restore();
    }
    if (hover >= 0 && ui.pasting) {
      for (const { target } of pastePlan(
        w,
        ed.clip,
        w.tiles[hover],
        ui.turn,
        ui.mirror,
      ))
        if (target) outline(target.id, "#ffe490");
    } else if (hover >= 0 && tool === "Wonder") {
      const { item, turn, mirror } = useUI.getState(),
        d = lookupDefinition(w, item);
      if (d) {
        const { ids, error } = footprint(w, w.tiles[hover], d, turn, mirror);
        for (const i of ids)
          if (i >= 0) {
            outline(i, error ? "#ff635d" : "#65ffad");
            ghost(i, error ? 0.34 : 0.76);
          }
      }
    } else if (hover >= 0 && tool === "Resource") {
      for (const i of ed.area(w.tiles[hover])) {
        const blocked =
          resourceIssue(w, w.tiles[i], ui.item) ||
          w.tiles[i].locks.includes("Resources");
        outline(i, blocked ? "#ff635d" : "#65ffad");
        if (i === hover) ghost(i, blocked ? 0.33 : 0.8);
      }
    } else if (hover >= 0 && tool !== "Pan")
      for (const i of tool === "Region" || tool === "Fill"
        ? [hover]
        : ed.area(w.tiles[hover]))
        outline(i, "#ffe8a2");

    if (miniDirty) {
      const g = mini.getContext("2d")!;
      mini.width = w.width * 6 + 3;
      mini.height = w.height * 5 + 2;
      g.fillStyle = "#124569";
      g.fillRect(0, 0, mini.width, mini.height);
      for (const t of w.tiles) {
        const x = offset(t) * 6 + (t.r % 2) * 3 + 3,
          y = t.r * 5 + 3;
        hex(g, x, y, 3.98);
        g.fillStyle = t.terrain === "Ocean" ? color(t) : color(t, 2);
        g.fill();
      }
      miniDirty = false;
    }
    const box = mini.nextElementSibling as HTMLElement;
    box.style.cssText =
      "left:" +
      (100 * (L + 0.866)) / period +
      "%;top:" +
      (100 * (T + 1)) / (w.height * 1.5) +
      "%;width:" +
      (100 * W) / R / period +
      "%;height:" +
      (100 * H) / R / (w.height * 1.5) +
      "%";
    const t = w.tiles[hover];
    info(
      t
        ? offset(t) +
            ", " +
            t.r +
            "  ·  " +
            [t.terrain, t.resource, t.wonder].filter(Boolean).join(" · ")
        : "",
      Math.round((R / 30) * 100),
    );
  }
  const obs = new ResizeObserver(() => {
    W = canvas.width = host.clientWidth;
    H = canvas.height = host.clientHeight;
    app?.renderer.resize(W, H);
    refresh();
  });
  obs.observe(host);
  function zoom(f: number, u = W / 2, v = H / 2) {
    const r = R;
    R = Math.min(
      112,
      Math.max(
        Math.min(W / (period + 2), H / (w.height * 1.5 + 1)) * 0.85,
        R * f,
      ),
    );
    x += (u - W / 2) * (1 / r - 1 / R);
    y += (v - H / 2) * (1 / r - 1 / R);
    refresh();
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.0014), e.offsetX, e.offsetY);
  };
  canvas.oncontextmenu = (e) => e.preventDefault();
  let touchStart: PointerEvent | undefined;
  const points = new Map<number, number[]>();
  let trace: number[] = [];
  function interact(e: PointerEvent, down = false) {
    const u = x + (e.offsetX - W / 2) / R,
      v = y + (e.offsetY - H / 2) / R,
      p = fromPixel(u, v),
      pos = pixel(p);
    hover = index(w, p);
    refresh();
    if (!points.has(e.pointerId) || pan || hover < 0) return;
    const { tool } = useUI.getState();
    const { item, pasting } = useUI.getState();
    if (
      tool === "Region" &&
      !pasting &&
      ["Rectangle", "Lasso"].includes(item)
    ) {
      if (down) trace = [];
      if (trace.at(-1) !== hover) {
        trace.push(hover);
        set({
          selection: enclosure(
            w,
            trace.map((i) => w.tiles[i]),
            item === "Rectangle",
          ),
        });
      }
      return;
    }
    if (
      !down &&
      tool === "River" &&
      ["To target", "To sea", "Reverse"].includes(useUI.getState().item)
    )
      return;
    if (
      !down &&
      ["Select", "Fill", "Measure", "Region", "Eyedropper", "Wonder"].includes(
        tool,
      )
    )
      return;
    const d = mod(
      Math.round((Math.atan2(v - pos.y, u - pos.x) * 3) / Math.PI),
      6,
    );
    if (hover === prev && !["River", "Cliff"].includes(tool)) return;
    for (const i of prev < 0 || prev === hover
      ? [hover]
      : line(w, w.tiles[prev], p).slice(1))
      if (i >= 0) ed.paint(w.tiles[i], d, e.shiftKey);
    prev = hover;
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, [e.offsetX, e.offsetY]);
    pan =
      space || !!e.button || points.size > 1 || useUI.getState().tool === "Pan";
    touchStart = e.pointerType === "touch" && !pan ? e : undefined;
    if (!touchStart) interact(e, true);
  };
  canvas.onpointermove = (e) => {
    if (touchStart) {
      if (
        Math.hypot(
          touchStart.offsetX - e.offsetX,
          touchStart.offsetY - e.offsetY,
        ) < 5
      )
        return;
      interact(touchStart, true);
      touchStart = undefined;
    }
    const old = points.get(e.pointerId);
    if (old) {
      if (pan) {
        if (points.size === 2) {
          const [a, b] = [...points].find(([id]) => id !== e.pointerId)![1];
          zoom(
            Math.hypot(a - e.offsetX, b - e.offsetY) /
              Math.max(1, Math.hypot(a - old[0], b - old[1])),
            a,
            b,
          );
        }
        x += (old[0] - e.offsetX) / R / points.size;
        y += (old[1] - e.offsetY) / R / points.size;
        if (w.wrapX) x = mod(x, period);
        else x = Math.max(0, Math.min(period, x));
        y = Math.max(0, Math.min(w.height * 1.5, y));
      }
      points.set(e.pointerId, [e.offsetX, e.offsetY]);
    }
    interact(e);
  };
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    if (touchStart && e.type === "pointerup") interact(e, true);
    touchStart = undefined;
    points.delete(e.pointerId);
    ed.commit();
    prev = -1;
    refresh();
  };
  canvas.onpointerleave = () => {
    hover = -1;
    refresh();
  };
  mini.onpointerdown = (e) => {
    x = (e.offsetX / mini.clientWidth) * period;
    y = (e.offsetY / mini.clientHeight) * w.height * 1.5;
    refresh();
  };
  function key(e: KeyboardEvent) {
    if ((e.target as HTMLElement)?.matches("input,textarea,select")) return;
    if (e.code === "Space") space = e.type === "keydown";
    if (e.type === "keydown" && e.key.startsWith("Arrow")) {
      x += ((+(e.key === "ArrowRight") - +(e.key === "ArrowLeft")) * 80) / R;
      y += ((+(e.key === "ArrowDown") - +(e.key === "ArrowUp")) * 80) / R;
      refresh();
    }
  }
  window.addEventListener("keydown", key);
  window.addEventListener("keyup", key);
  const unsub = useUI.subscribe(refresh);
  return {
    zoom,
    refresh,
    hover: () => hover,
    focus(i: number) {
      if (!w.tiles[i]) return;
      ({ x, y } = pixel(w.tiles[i]));
      R = 42;
      refresh();
    },
    fit() {
      x = period / 2 - 0.43;
      y = (w.height - 1) * 0.75;
      R = Math.min(W / (period + 1), H / (w.height * 1.5 + 1));
      refresh();
    },
    layers(mode: number, list: number[]) {
      m = mode;
      o = list;
      clear();
      refresh();
    },
    destroy() {
      disposed = true;
      obs.disconnect();
      unsub();
      cancelAnimationFrame(raf);
      clear();
      app?.destroy(true);
      canvas.remove();
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
    },
  };
}
