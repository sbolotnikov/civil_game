import { improvementArt } from "./improvementArt";
import { Navigator } from "./Navigator";
import { political } from "./mapIntel";
import { atlas } from "./voyages";
import { destinations } from "./heritage";
import { commandRadius, covers } from "./formations";
import { activeTrip } from "./tradeJourneys";
import { postKey } from "./transport";
import caravanRules from "../../public/rules/caravans.json";
import { damagedTile } from "./damage";
import { useMemo } from "react";
import { sight, views } from "./architecture";
import { skyline, clearUnused } from "./skyline";
import { useEffect, useRef, useState } from "react";
import { draw, hex, rt } from "../art";
import { drawRoutes } from "./drawRoutes";
import { say } from "./text";
import { World } from "../engine/model";
import {
  getTilesInRadius,
  dirs,
  axial,
  nearest,
  pixel,
  index,
  fromPixel,
} from "../engine/hex";
import {
  LayerMenu,
  defaults,
  markers,
  output,
  yields,
  type Layers,
} from "./Layers";
import { peak } from "../engine/model";
import F from "../../public/locales/en/spread.json";
import { palette, reach } from "./Spread";
import { colors } from "./Colors";
import { debate } from "./faith";
import type { Destinations } from "./reach";
import { preview } from "./battle";
import { Unit } from "./engine";
import { Game } from "./engine";
import { Book, Def } from "./rules";
import { AnimationManager } from "./AnimationManager";
import {
  action,
  ambient,
  preference,
  sheets,
  storage,
  type Preset,
} from "./motion";
import unitPack from "./unitPack.json";
import { wonderArt } from "./wonderArt";
export function icon(d: Def, person = "") {
  if (person.startsWith("Explorer")) return "/Heritage/GreatExplorer.svg";
  if (person.startsWith("Diplomat")) return "/Heritage/GreatDiplomat.svg";
  if (d.kind === "Improvement") return improvementArt(d.id);
  if (d.kind === "Wonder") return wonderArt(d.id) ?? "/game/book.svg";
  if (d.kind === "Unit" && Object.hasOwn(unitPack, d.id))
    return "/game/Unit/Unit_pack/" + unitPack[d.id as keyof typeof unitPack];
  if (d.kind === "Supply")
    return "/resources/" + encodeURIComponent(d.name) + ".svg";
  return /^([A-Z]\d+|T0[1-9])$/.test(d.id)
    ? "/game/" + d.kind + "/" + d.id + ".svg"
    : "/game/book.svg";
}
export function Board({
  layers = defaults,
  update,
  toggleFaith,
  sites,
  highlights,
  inspect,
  w,
  g,
  b,
  active,
  tiles,
  path,
  stops,
  quick,
  target,
  focus,
  select,
}: {
  w: World;
  layers?: Layers;
  update?: (v: Layers) => void;
  toggleFaith?: () => void;
  sites?: number[];
  highlights?: Set<number>;
  inspect: () => void;
  g: Game;
  b: Book;
  active?: Unit;
  tiles?: Destinations;
  path?: number[];
  stops?: number[];
  quick?: (j: number) => void;
  target: number;
  focus: number[];
  select: (j: number) => void;
}) {
  const faith = layers.faith;
  const { visible, buildings, intel } = useMemo(() => {
    const visible = sight(w, g, b);
    const buildings = views(w, g, b, visible);
    return { visible, buildings, intel: political(w, g, visible, buildings) };
  }, [w, g, b]);
  const [manager] = useState(() => new AnimationManager()),
    [quality, preset] = useState(preference),
    [debug, diagnose] = useState(false),
    panel = useRef<HTMLOutputElement>(null);
  const seen = useMemo(() => new Set(g.nations[0].seen), [g]);
  const stacks = useMemo(() => {
    const stacks = new Map<number, { u: Unit; k: number }[]>();
    if (layers.units)
      g.nations.forEach((n, k) =>
        n.units.forEach((u) => {
          if (k && !visible.has(u.at)) return;
          const stack = stacks.get(u.at) ?? [];
          stack.push({ u, k });
          stacks.set(u.at, stack);
        }),
      );
    return stacks;
  }, [g, layers.units, visible]);
  const animated = useRef<HTMLDivElement>(null),
    ref = useRef<HTMLCanvasElement>(null),
    [center, pan] = useState(pixel(w.tiles[focus[0]])),
    [z, zoom] = useState(44),
    drag = useRef<number[]>([]);
  useEffect(() => manager.attach(ref.current!), [manager]);
  function choose(v: Preset) {
    preset(v);
    try {
      localStorage.setItem(storage, v);
    } catch {}
  }
  function navigate(p: { x: number; y: number }) {
    manager.navigate();
    pan(p);
  }
  useEffect(() => {
    const p = pixel(w.tiles[focus[0]]);
    if (p.x !== center.x || p.y !== center.y) navigate(p);
  }, [focus, w]);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!;
    let frame = 0,
      disposed = false;
    const refresh = () => {
      if (!disposed && !frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          render();
        });
    };
    manager.refresh = refresh;
    const trail = new Map(
        path?.map((j, i) => [j, i ? path![i - 1] : active?.at]),
      ),
      halts = new Set(stops);
    const museumTiles = new Set(
      layers.heritage ? Object.values(g.heritage.works).map((x) => x.city) : [],
    );
    function render() {
      const overlay = animated.current;
      if (disposed || !overlay || ref.current !== canvas) return;
      if (manager.asleep) return;
      manager.begin(quality, z * rt, panel.current);
      const now = performance.now();
      const W = canvas.clientWidth,
        H = canvas.clientHeight,
        dpr = window.devicePixelRatio || 1;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      const l = center.x - W / 2 / z,
        t = center.y - H / 2 / z;
      ctx.scale(z * dpr, z * dpr);
      ctx.translate(-l, -t);
      const charted = !!atlas(g);
      draw(
        ctx,
        w,
        0,
        [
          layers.grid,
          layers.rivers,
          true,
          true,
          layers.resources,
          layers.wonders,
        ].flatMap((on, i) => (on ? [i] : [])),
        l,
        t,
        l + W / z,
        t + H / z,
        z,
        seen,
      );
      const hubs = new Set(g.nations.flatMap((n) => n.cities.map((c) => c.at))),
        borders = new Map<number, string>();
      if (faith || layers.borders)
        for (const [j, { color, city }] of intel.land) {
          if (!seen.has(j) || (faith && !seen.has(city.at))) continue;
          borders.set(j, faith ? palette[reach(city, g.spirit.focus)] : color);
        }
      const gold = new Set(
        active?.id === "U91"
          ? getTilesInRadius(w, w.tiles[active.at], commandRadius(active))
          : active?.person
            ? destinations(g, b, 0, active.person, w).map((t) => t.j)
            : [],
      );
      const tokens: {
        u: Unit;
        k: number;
        x: number;
        y: number;
        size: number;
      }[] = [];
      const commercial = new Map<
        number,
        {
          next: number;
          blocked: boolean;
          sea: boolean;
          arrow?: boolean;
          domestic?: boolean;
          physical?: boolean;
        }[]
      >();
      if (layers.freight)
        for (const route of g.commerce.routes) {
          if (route.a && route.b) continue;
          for (const [i, j] of route.path.entries()) {
            if (!seen.has(j)) continue;
            for (const next of [route.path[i - 1], route.path[i + 1]])
              if (seen.has(next)) {
                const items = commercial.get(j) ?? [];
                items.push({
                  next,
                  blocked: !!route.blocked,
                  sea: route.mode === "Sea" || route.mode === "Mixed",
                });
                commercial.set(j, items);
              }
          }
        }
      if (layers.freight)
        for (const trip of g.commerce.journeys) {
          if (trip.owner || !activeTrip(trip)) continue;
          const path =
            trip.path[0] === (trip.back ? trip.origin : trip.end)
              ? [...trip.path].reverse()
              : trip.path;
          for (const [z, j] of path.entries()) {
            if (!seen.has(j)) continue;
            for (const next of [path[z - 1], path[z + 1]])
              if (seen.has(next)) {
                const items = commercial.get(j) || [];
                items.push({
                  next,
                  physical: true,
                  arrow: next === path[z + 1],
                  domestic: !trip.partner,
                  blocked:
                    !!trip.reason ||
                    trip.status === "Suspended" ||
                    damagedTile(g, j),
                  sea: !!trip.sea,
                });
                commercial.set(j, items);
              }
          }
        }
      function paint(
        url: string,
        x: number,
        y: number,
        size: number,
        accent = "",
      ) {
        const img = manager.asset(url, accent);
        if (img) ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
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
          if (
            x >= l - 0.866 &&
            x <= l + W / z + 0.866 &&
            y >= t - 1 &&
            y <= t + H / z + 1
          )
            manager.count();
          hex(ctx, x, y, 1.01);
          if (!seen.has(j)) {
            ctx.fillStyle = charted
              ? "#10263945"
              : (r + col) % 2
                ? "#122737"
                : "#142b3b";
            ctx.fill();
            continue;
          }
          if (borders.has(j) || j === target) {
            ctx.fillStyle =
              (borders.get(j) || "#ffffff") +
              (faith && borders.has(j) ? "88" : "24");
            ctx.fill();
            const color = borders.get(j);
            if (color) {
              ctx.save();
              ctx.lineCap = "round";
              dirs.forEach(([q, dr], d) => {
                const other = index(w, { q: p.q + q, r: p.r + dr });
                const inside = borders.get(other) === color;
                if (inside && !layers.interiors) return;
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate((d * Math.PI) / 3);
                const side = new Path2D();
                const a = inside ? 0.866 : 0.83;
                side.moveTo(a, -0.515);
                side.lineTo(a, 0.515);
                if (!inside) {
                  ctx.strokeStyle = "#102331b0";
                  ctx.lineWidth = 0.096;
                  ctx.stroke(side);
                }
                ctx.strokeStyle = inside ? color + "99" : color;
                ctx.lineWidth = inside ? 0.026 : 0.06;
                ctx.stroke(side);
                ctx.restore();
              });
              ctx.restore();
            }
            if (j === target) {
              ctx.strokeStyle = "white";
              ctx.lineWidth = 0.075;
              ctx.stroke();
            }
          }
          if (highlights?.has(j)) {
            ctx.save();
            hex(ctx, x, y, 0.88);
            ctx.fillStyle = "#ffd34a44";
            ctx.fill();
            ctx.strokeStyle = "#1e242b";
            ctx.lineWidth = 0.145;
            ctx.stroke();
            ctx.strokeStyle = j === target ? "#ffffff" : "#ffe060";
            ctx.lineWidth = 0.085;
            ctx.stroke();
            ctx.restore();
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
          if (
            faith &&
            seen.has(j) &&
            (g.spirit.sacred[j] !== undefined || buildings.get(j)?.faith)
          )
            paint("/Heritage/Prophet.svg", x - 0.5, y - 0.25, 0.65);
          if (layers.heritage && seen.has(j)) {
            const h = g.heritage;
            const mark = h.parks.includes(j)
              ? "Park"
              : h.rules.archaeology !== "Disabled" &&
                  h.sites[j] &&
                  !h.sites[j].dug
                ? "Artifact"
                : visible.has(j) &&
                    (h.protected.includes(j) || museumTiles.has(j))
                  ? "Museum"
                  : "";
            if (mark)
              paint("/Heritage/" + mark + ".svg", x + 0.4, y - 0.35, 0.85);
          }
          const live = visible.has(j) || intel.land.has(j);
          if (live && layers.roads && (g.roads[j] || hubs.has(j)))
            drawRoutes(ctx, w, g, j, x, y, seen);
          if (live && layers.roads && peak(w.tiles[j]) && g.roads[j] === "A5")
            paint("/game/Improvement/mountain_tunnel.svg", x, y, 1.22);
          if (live && layers.improvements && g.tiles[j]) {
            const src = icon(b.by[g.tiles[j]]);
            const animatedSite =
              manager.detail &&
              visible.has(j) &&
              !stacks.has(j) &&
              !damagedTile(g, j) &&
              manager.offer({
                key: "site-" + r + "-" + col,
                priority: 5,
                kind: manager.detail === 2 ? "site" : "shine",
                x: (x - l - 0.34) * z,
                y: (y - t + 0.285) * z,
                size: z * 0.89,
                image: manager.detail === 2 ? src : undefined,
              });
            if (!animatedSite) paint(src, x - 0.34, y + 0.285, 0.89);
          }
          const res = w.tiles[j].resource;
          if (
            manager.detail &&
            layers.resources &&
            res &&
            visible.has(j) &&
            !stacks.has(j) &&
            !buildings.has(j) &&
            !g.tiles[j] &&
            !w.tiles[j].wonder &&
            (ambient[res] || sheets[res])
          )
            manager.offer({
              key: "deposit-" + r + "-" + col,
              priority: 6,
              kind: ambient[res] || "sheet",
              sheet: sheets[res],
              x: (x - l) * z,
              y: (y - t) * z,
              size: z * 1.16,
            });
          if (layers.damage && visible.has(j) && damagedTile(g, j))
            paint("/game/broken.svg", x - 0.34, y + 0.27, 0.64);
          if (gold.has(j)) {
            if (active?.id === "U91") {
              hex(ctx, x, y, 0.94);
              ctx.fillStyle = "#ffcd5428";
              ctx.fill();
            }
            hex(ctx, x, y, 0.81);
            ctx.lineWidth = 0.11;
            ctx.strokeStyle = "#ffd875";
            ctx.stroke();
          }
          if (active) {
            const challenge = debate(w, g, b, g.nations[0], active, j);
            const attack =
              challenge || preview(w, g, b, g.nations[0], active, j);
            const step = tiles?.get(j);
            const selected = trail.has(j);
            if (selected || step || attack || active.at === j) {
              hex(ctx, x, y, 0.92);
              ctx.fillStyle = challenge
                ? "#bb7bff66"
                : attack
                  ? "#f43c3755"
                  : selected
                    ? "#ffcb5066"
                    : "#56eeee33";
              ctx.fill();
              ctx.lineWidth = 0.071;
              ctx.strokeStyle = challenge
                ? "#e0b1ff"
                : attack
                  ? "#ff6654"
                  : step
                    ? selected
                      ? "#ffe087"
                      : "#83fff4"
                    : "#fff2ad";
              ctx.stroke();
              if (step) {
                const cost = Math.min(active.mp, step.cost),
                  route = step.bank ? "bank" : "";
                ctx.save();
                ctx.fillStyle = selected
                  ? "#603b09"
                  : route === "bank"
                    ? "#006ac2"
                    : "#0c2337";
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
          const art = buildings.get(j);
          if (art) {
            const stale = art.owner !== 0 && !visible.has(j);
            skyline(ctx, x, y, art, layers, z, refresh, stale);
            if (manager.detail && !stale) {
              if (
                art.combat ||
                (art.building &&
                  layers.construction &&
                  z >= 29 &&
                  !layers.simpleArt)
              )
                manager.offer({
                  key: "work-" + r + "-" + col,
                  kind: art.combat ? "impact" : "build",
                  priority: art.combat ? 0 : 2,
                  x: (x - l) * z,
                  y: (y - t + (art.combat ? 0 : 0.62)) * z,
                  size: z * 0.74,
                });
              if (layers.banners && !stacks.has(j))
                manager.offer({
                  key: "banner-" + r + "-" + col,
                  kind: "banner",
                  priority: 4,
                  x: (x - l + 0.535) * z,
                  y: (y - t - 0.51) * z,
                  size: z * 0.34,
                  color: art.flag,
                });
            }
            if (art.type === "city" || art.type === "settlement") {
              const size = Math.max(0.25, 11 / z);
              ctx.save();
              ctx.font = "bold " + size + "px Georgia";
              ctx.textAlign = "center";
              const count = art.followers[g.spirit.focus] || 0;
              const label =
                (stale ? "~ " : "") +
                art.name +
                " / " +
                (faith
                  ? g.nations[g.spirit.focus].symbol +
                    " " +
                    count +
                    "/" +
                    art.pop
                  : art.pop) +
                (art.hp < 100 ? " HP " + art.hp : "");
              const width = Math.min(
                ctx.measureText(label).width + 0.36,
                Math.max(1.6, 144 / z),
              );
              ctx.fillStyle = "#0b1d2bea";
              ctx.beginPath();
              ctx.roundRect(
                -width / 2 + x,
                y - 0.85 - size,
                width,
                size * 1.44,
                0.11,
              );
              ctx.fill();
              ctx.fillStyle = faith
                ? palette[
                    count > art.pop / 2
                      ? "majority"
                      : count
                        ? "partial"
                        : "none"
                  ]
                : art.flag;
              ctx.fillText(label, x, y - 0.78, width - 0.16);
              ctx.restore();
            }
          }
          const stack = stacks.get(j);
          if (stack) {
            const columns = Math.ceil(Math.sqrt(stack.length));
            const size = Math.min(1, 2 / columns);
            stack.forEach(({ u, k }, i) => {
              const col = i % columns,
                row = Math.floor(i / columns);
              const count = Math.min(columns, stack.length - row * columns);
              tokens.push({
                u,
                k,
                size,
                x:
                  x +
                  (stack.length === 1
                    ? 0.46
                    : ((count - 1) / 2 - col) * 0.8 * size),
                y: y + (stack.length <= 2 ? 0.36 : (0.39 - row * 0.84) * size),
              });
            });
          }
          const enabled = yields.filter((k) => layers[k]);
          if (live && enabled.length && !peak(w.tiles[j])) {
            const v = output(w.tiles[j], g, b),
              size = Math.min(0.51, 1.48 / enabled.length),
              width = size * enabled.length,
              top = y - 0.68;
            ctx.save();
            ctx.fillStyle = "#071b29ed";
            ctx.beginPath();
            ctx.roundRect(x - width / 2 - 0.045, top, width + 0.09, 0.36, 0.1);
            ctx.fill();
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.font = "bold .25px sans-serif";
            enabled.forEach((key, i) => {
              const left = x - width / 2 + i * size;
              paint("/game/" + markers[key] + ".svg", left, top + 0.05, 0.25);
              ctx.fillStyle = v[key] ? "#fff4d1" : "#a7bac4";
              ctx.fillText(
                String(v[key]),
                left + 0.265,
                top + 0.19,
                size - 0.26,
              );
            });
            ctx.restore();
          }
          for (const edge of commercial.get(j) ?? []) {
            const d = dirs.find(
              ([q, r]) => index(w, { q: p.q + q, r: p.r + r }) === edge.next,
            );
            if (!d) continue;
            const delta = pixel({ q: d[0], r: d[1] });
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x + delta.x * 0.51, y + delta.y * 0.51);
            ctx.lineWidth = 0.15;
            ctx.strokeStyle = "#142237";
            ctx.stroke();
            ctx.lineWidth = 0.085;
            ctx.strokeStyle = edge.blocked
              ? "#ff6652"
              : edge.sea
                ? "#70faff"
                : edge.domestic
                  ? "#77ecac"
                  : "#ffd264";
            if (!edge.physical) ctx.globalAlpha = 0.45;
            ctx.setLineDash([0.19, 0.09]);
            ctx.stroke();
            if (edge.arrow) {
              ctx.translate(x + delta.x * 0.43, y + delta.y * 0.43);
              ctx.rotate(Math.atan2(delta.y, delta.x));
              ctx.beginPath();
              ctx.moveTo(-0.15, -0.12);
              ctx.lineTo(0, 0);
              ctx.lineTo(-0.15, 0.12);
              ctx.setLineDash([]);
              ctx.stroke();
            }
            ctx.restore();
          }
          if (layers.freight && seen.has(j)) {
            const post =
              (g.commerce.posts[postKey(0, j)] || 0) >= caravanRules.postsAfter;
            const here = stacks.get(j)?.some((x) => !x.k && x.u.caravan);
            if (post || here) {
              ctx.save();
              ctx.beginPath();
              ctx.arc(x, y, 0.76, 0, Math.PI * 2);
              ctx.lineWidth = 0.065;
              ctx.strokeStyle = here ? "#fff4a1" : "#70faff";
              ctx.stroke();
              ctx.restore();
            }
          }
          if (trail.has(j)) {
            const from = trail.get(j);
            if (halts.has(j) || path?.at(-1) === j) {
              hex(ctx, x, y, 0.72);
              ctx.lineWidth = 0.09;
              ctx.strokeStyle = halts.has(j) ? "#ffca69" : "#afffea";
              ctx.stroke();
            }
            const d = dirs.find(
              ([q, r]) => index(w, { q: p.q + q, r: p.r + r }) === from,
            );
            if (d) {
              const delta = pixel({ q: d[0], r: d[1] });
              ctx.save();
              ctx.translate(x + delta.x * 0.42, y + delta.y * 0.42);
              ctx.rotate(Math.atan2(-delta.y, -delta.x));
              ctx.beginPath();
              ctx.moveTo(0.19, 0);
              ctx.lineTo(-0.13, -0.155);
              ctx.lineTo(-0.07, 0);
              ctx.lineTo(-0.13, 0.155);
              ctx.closePath();
              ctx.lineWidth = 0.065;
              ctx.lineJoin = "round";
              ctx.strokeStyle = "#35220a";
              ctx.stroke();
              ctx.fillStyle = "#ffe078";
              ctx.fill();
              ctx.restore();
            }
          }
        }

      ctx.save();
      for (const { u, k, x, y, size } of tokens) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(size, size);
        if (k === 0 && active?.id === "U91" && covers(w, b, active, u)) {
          ctx.beginPath();
          ctx.arc(0, 0, 0.46, 0, Math.PI * 2);
          ctx.lineWidth = 0.11;
          ctx.strokeStyle = "#0a3340";
          ctx.stroke();
          ctx.lineWidth = 0.065;
          ctx.strokeStyle = "#69ffda";
          ctx.stroke();
        }
        const url = icon(b.by[u.id], u.person),
          accent =
            g.diplomacy.factions[g.nations[k].factionId]?.color ??
            colors[k] ??
            colors[0],
          img = manager.asset(url, accent),
          s = u.person?.length ? 0.91 : 0.76;
        const event = action(u, now),
          selected = u === active,
          command = selected && u.id === "U91";
        let covered = false;
        if (manager.detail && img instanceof HTMLImageElement) {
          const key = "unit-" + k + "-" + x + "-" + y;
          const from =
              event && visible.has(event.from)
                ? pixel(nearest(w, w.tiles[u.at], w.tiles[event.from]))
                : undefined,
            to = pixel(w.tiles[u.at]);
          const kind = event?.attack
            ? "attack"
            : event?.hit
              ? "damage"
              : from
                ? "move"
                : command
                  ? "command"
                  : selected
                    ? "selected"
                    : u.journey && !u.journey.paused
                      ? "march"
                      : "idle";
          covered = manager.offer({
            key,
            kind,
            priority:
              selected || event?.attack || event?.hit
                ? 0
                : from || kind === "march"
                  ? 1
                  : 3,
            x: (x - l) * z,
            y: (y - t) * z,
            size: z * size * s,
            until: event?.until,
            image: img.currentSrc || img.src,
            color: accent,
            dx: from
              ? Math.max(-z * 1.8, Math.min(z * 1.8, (from.x - to.x) * z))
              : 0,
            dy: from
              ? Math.max(-z * 1.6, Math.min(z * 1.6, (from.y - to.y) * z))
              : 0,
          });
        }
        if (!covered && img) ctx.drawImage(img, -s / 2, -s / 2, s, s);
        if (u.person) {
          ctx.save();
          ctx.font = "bold .38px serif";
          ctx.textAlign = "center";
          ctx.lineWidth = 0.055;
          ctx.strokeStyle = "#332412";
          ctx.fillStyle = "#ffdc68";
          ctx.strokeText("\u2605", 0.32, -0.2);
          ctx.fillText("\u2605", 0.32, -0.2);
          ctx.restore();
        }

        const faith = b.by[u.id].domain === "Faith";
        const health = u.hp < 100 || active === u;
        function bar(top: number, value: number, color: string) {
          ctx.fillStyle = "#09171f";
          ctx.fillRect(-0.3, top, 0.6, 0.072);
          ctx.fillStyle = color;
          ctx.fillRect(-0.3, top, 0.006 * value, 0.061);
        }
        if (faith && u.alignment !== undefined) {
          ctx.font = "bold .22px sans-serif";
          ctx.fillStyle = "#ffe8b6";
          ctx.textAlign = "center";
          ctx.fillText(g.nations[u.alignment].symbol, 0.3, -0.22);
        }
        if (faith) bar(0.325, u.resolve, "#dcafff");
        if (health)
          bar(faith ? 0.4 : 0.335, u.hp, u.hp < 40 ? "#ff8263" : "#6effb1");
        if (u.stance !== "ready") {
          ctx.fillStyle = "#0a1a29";
          ctx.beginPath();
          ctx.arc(0.29, -0.29, 0.135, 0, Math.PI * 2);
          ctx.fill();
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.font = "bold .225px sans-serif";
          ctx.fillStyle = u.stance === "fortified" ? "#ffda73" : "#86ffba";
          ctx.fillText(u.stance === "fortified" ? "\u265c" : "+", 0.29, -0.29);
        }
        ctx.restore();
      }
      ctx.restore();
      manager.finish(overlay, W, H);
    }
    const ro = new ResizeObserver(render);
    ro.observe(canvas);
    return () => {
      disposed = true;
      clearUnused(refresh);
      ro.disconnect();
      cancelAnimationFrame(frame);
      manager.refresh = () => {};
    };
  }, [
    w,
    g,
    z,
    center,
    target,
    active,
    b,
    sites,
    highlights,
    faith,
    layers,
    tiles,
    path,
    stops,
    visible,
    buildings,
    intel,
    seen,
    stacks,
    manager,
    quality,
    debug,
  ]);
  const change = (v: number) => {
    manager.navigate();
    zoom(Math.max(16, Math.min(86, v)));
  };
  return (
    <div className="board">
      <canvas
        ref={ref}
        onContextMenu={(e) => {
          if (quick && active) e.preventDefault();
        }}
        onWheel={(e) => change(z * Math.exp(-e.deltaY * 0.001))}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = [e.clientX, e.clientY, center.x, center.y];
        }}
        onPointerMove={(e) => {
          const [x, y, a, b] = drag.current;
          if (drag.current.length)
            navigate({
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
          if (j >= 0) {
            if (quick && active && (e.button === 2 || e.shiftKey)) quick(j);
            else if (e.button === 0) select(j);
          }
        }}
      />
      <div
        ref={animated}
        className="map-motion-host"
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          overflow: "hidden",
          pointerEvents: "none",
        }}
      />
      <Navigator
        {...{
          w,
          g,
          b,
          visible,
          intel,
          target,
          center,
          pan: navigate,
          highlights,
        }}
        board={ref}
        zoom={z}
      />
      {process.env.NODE_ENV === "development" && debug && (
        <output className="motion-panel" ref={panel} />
      )}
      {update && (
        <LayerMenu
          {...{ quality, choose, debug, diagnose }}
          layers={layers}
          update={update}
        />
      )}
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
