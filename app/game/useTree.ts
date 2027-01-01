import { useEffect, useLayoutEffect, useRef, useState } from "react";
type Point = { x: number; y: number };
export function useTree(editing: boolean) {
  const scroll = useRef<HTMLDivElement>(null),
    [zoom, scale] = useState(0.9),
    positions = useRef(new Map<number, Point>()),
    moved = useRef(false),
    pending = useRef<Point | null>(null);
  function change(value: number, point?: Point, old = point) {
    const el = scroll.current;
    if (!el) return;
    const next = Math.min(2.5, Math.max(0.025, value)),
      p = point ?? { x: el.clientWidth / 2, y: el.clientHeight / 2 };
    const x = ((el.scrollLeft + (old ?? p).x) * next) / zoom - p.x,
      y = ((el.scrollTop + (old ?? p).y) * next) / zoom - p.y;
    if (next === zoom) {
      el.scrollTo(x, y);
      return;
    }
    pending.current = { x, y };
    scale(next);
  }
  useLayoutEffect(() => {
    const p = pending.current;
    if (p) scroll.current?.scrollTo(p.x, p.y);
    pending.current = null;
  }, [zoom]);
  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const r = el!.getBoundingClientRect();
      change(
        zoom *
          Math.exp(
            -Math.sign(e.deltaY) *
              Math.min(0.35, Math.abs(e.deltaY) * (e.deltaMode ? 0.08 : 0.002)),
          ),
        { x: e.clientX - r.left, y: e.clientY - r.top },
      );
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoom]);
  const release = (e: React.PointerEvent) =>
    positions.current.delete(e.pointerId);
  const gestures = {
    onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
      if (editing || e.button !== 0 || (e.target as Element).closest("details"))
        return;
      const points = positions.current;
      if (!points.size) moved.current = false;
      points.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (points.size > 1) moved.current = true;
      (e.target as Element).setPointerCapture(e.pointerId);
    },
    onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
      const el = e.currentTarget,
        points = positions.current,
        last = points.get(e.pointerId);
      if (!last) return;
      const next = { x: e.clientX, y: e.clientY };
      if (!moved.current && Math.hypot(last.x - next.x, last.y - next.y) < 4)
        return;
      moved.current = true;
      const other = Array.from(points).find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const r = el.getBoundingClientRect(),
          dist = (a: Point) =>
            Math.max(1, Math.hypot(a.x - other.x, a.y - other.y)),
          mid = (a: Point) => ({
            x: (a.x + other.x) / 2 - r.left,
            y: (a.y + other.y) / 2 - r.top,
          });
        change((zoom * dist(next)) / dist(last), mid(next), mid(last));
      } else el.scrollBy(last.x - next.x, last.y - next.y);
      points.set(e.pointerId, next);
    },
    onPointerCancel: release,
    onPointerUp: release,
    onLostPointerCapture: release,
    onClickCapture(e: React.MouseEvent) {
      if (moved.current && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
      moved.current = false;
    },
  };
  return { scroll, zoom, change, gestures };
}
