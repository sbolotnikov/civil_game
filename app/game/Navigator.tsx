import { useEffect, useRef, useState } from "react";
import type { World } from "../engine/model";
import {
  miniPan,
  miniPoint,
  miniSize,
  miniWindows,
  paintMini,
} from "../minimap";
import { hex } from "../art";
import type { political } from "./mapIntel";
import { discovered } from "./progression";
import type { Game } from "./engine";
import type { Book } from "./rules";
import { atlas } from "./voyages";
export const modes = [
  "Terrain",
  "Political",
  "Resources",
  "Exploration",
] as const;
type Point = { x: number; y: number };
type Props = {
  w: World;
  g: Game;
  b: Book;
  visible: Set<number>;
  intel: ReturnType<typeof political>;
  target: number;
  center: Point;
  pan: (p: Point) => void;
  zoom: number;
  board: React.RefObject<HTMLCanvasElement | null>;
  highlights?: Set<number>;
};
export function Navigator({
  w,
  g,
  b,
  visible,
  intel,
  target,
  center,
  pan,
  zoom,
  board,
  highlights,
}: Props) {
  const [size, resize] = useState([0, 0]),
    [expanded, toggle] = useState<boolean>(),
    [mode, choose] = useState<string>("Political");
  const ref = useRef<HTMLCanvasElement>(null),
    cache = useRef<{
      world: World;
      known: string;
      layer: string;
      base: HTMLCanvasElement;
    }>(undefined);
  const open = expanded ?? (size[0] >= 730 && size[1] >= 430);
  useEffect(() => {
    const el = board.current!;
    const ro = new ResizeObserver(() =>
      resize([el.clientWidth, el.clientHeight]),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, [board]);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const n = g.nations[0],
      charted = !!atlas(g),
      seen = new Set(n.seen);
    const known = charted ? "atlas" : n.seen.join(",");
    if (
      !cache.current ||
      cache.current.world !== w ||
      cache.current.known !== known
    ) {
      const base = document.createElement("canvas");
      paintMini(base, w, charted ? undefined : seen);
      cache.current = { base, world: w, known, layer: "" };
    }
    const memo = cache.current;
    const layer = JSON.stringify([
      mode,
      Array.from(intel.cities),
      mode === "Political"
        ? Array.from(intel.land, ([j, v]) => [j, v.color])
        : null,
      mode === "Exploration" ? Array.from(visible) : null,
      charted ? n.seen.join(",") : null,
      mode === "Resources" ? Array.from(highlights ?? []) : null,
    ]);
    if (memo.layer === layer && canvas.dataset.painted) return;
    memo.layer = layer;
    canvas.dataset.painted = "yes";
    Object.assign(canvas, miniSize(w));
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(memo.base, 0, 0);
    function mark(j: number, fill: string, r = 3.95) {
      const { x, y } = miniPoint(w.tiles[j]);
      hex(ctx, x, y, r);
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (mode === "Political")
      for (const [j, v] of intel.land) if (seen.has(j)) mark(j, v.color + "be");
    if (mode === "Exploration") {
      ctx.fillStyle = "#0615209e";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (const j of seen) mark(j, visible.has(j) ? "#ffe490" : "#56adae99");
    }
    if (mode === "Resources") {
      ctx.fillStyle = "#05121e73";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (const j of seen) {
        const resource = w.tiles[j]?.resource;
        if (
          resource &&
          discovered(b, n, resource) &&
          (!highlights?.size || highlights.has(j))
        )
          mark(j, "#ffdf71", Math.max(3, w.width / 30));
      }
    }
    for (const [j, color] of intel.cities)
      if (seen.has(j)) {
        const r = Math.max(4, w.width / 22);
        mark(j, "#061521", r + 1.7);
        mark(j, color, r);
        mark(j, "#fff", r * 0.5);
      }
  }, [w, g, b, visible, intel, mode, open, highlights]);
  const dims = miniSize(w),
    pin = miniPoint(w.tiles[target]);
  function navigate(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    pan(
      miniPan(
        w,
        (e.clientX - rect.left) / rect.width,
        (e.clientY - rect.top) / rect.height,
      ),
    );
  }
  return (
    <div className="game-mini" data-open={open}>
      <div>
        <button
          onClick={() => toggle(!open)}
          aria-label="Minimap"
          aria-expanded={open}
        >
          {open ? "Hide" : "Minimap"}
        </button>
        {open && (
          <select
            aria-label="Minimap mode"
            value={mode}
            onChange={(e) => choose(e.target.value)}
          >
            {modes.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        )}
      </div>
      {open && (
        <>
          <div className="mini-chart">
            <canvas
              ref={ref}
              aria-label="Navigate world"
              onPointerDown={(e) => {
                if (!e.isPrimary || e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                navigate(e);
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) navigate(e);
              }}
            />
            {miniWindows(w, center, size[0] / zoom, size[1] / zoom).map(
              (r, i) => (
                <i
                  key={i}
                  style={{
                    left: r.left + "%",
                    top: r.top + "%",
                    width: r.width + "%",
                    height: r.height + "%",
                  }}
                />
              ),
            )}
            <b
              style={{
                left: (100 * pin.x) / dims.width + "%",
                top: (100 * pin.y) / dims.height + "%",
              }}
            />
          </div>
          {mode === "Exploration" && (
            <small>Gold / in sight &nbsp; Teal / explored</small>
          )}
          {mode === "Resources" && (
            <small>
              {highlights?.size ? "Finder results" : "Known deposits"}
            </small>
          )}
        </>
      )}
    </div>
  );
}
