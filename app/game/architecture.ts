import { advanced, sizeOfDistrict, dominant } from "./worship";
import { cityEffect, broken, location } from "./condition";
import { periods, scales, type View } from "../engine/architecture";
import { water, type World } from "../engine/model";
import { getNeighbors, getTilesInRadius, pixel } from "../engine/hex";
import type { Book } from "./rules";
import { era, price, type Game, type City, type Nation } from "./engine";
import matrix from "../../public/assets/architecture.json";
import frontier from "../../public/rules/frontier.json";
import { wonderArt } from "./wonderArt";
import type { Layers } from "./Layers";

export const period = (age: number) =>
  periods[age <= 2 ? 0 : age <= 4 ? 1 : age <= 6 ? 2 : 3];
export const density = (pop: number) => scales[pop < 5 ? 1 : pop < 10 ? 2 : 3];
export const development = (built: number) =>
  scales[built === 0 ? 0 : built === 1 ? 1 : built < 4 ? 2 : 3];
const support: Record<string, string[]> = {
  D2: ["B12", "B15", "B17", "B21", "B22"],
  D9: ["B13", "B14", "B23", "B25"],
  D10: ["B18", "B19", "B20"],
  D12: ["B23", "B50"],
  D14: ["B24", "B25", "B85", "B86"],
  D16: ["B45", "B46", "B47", "B48", "B49", "B50"],
  D17: ["B24", "B25"],
  D18: ["B37", "B38", "B39", "B41"],
  D19: ["B74", "B75", "B76"],
  D20: ["B39", "B40", "B49", "B70"],
  D21: ["B85", "B87", "B101"],
};
export function belongs(b: Book, id: string, type: string) {
  const d = b.by[id];
  if (!d) return false;
  if (type === "city")
    return d.kind === "Wonder" || (d.kind === "Building" && !d.district);
  return (
    d.kind === "Building" &&
    ((!!d.district && d.district === b.by[type]?.name) ||
      support[type]?.includes(id))
  );
}
export function resolveView(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  type: string,
  j: number,
  age = era(b, n),
): View {
  const i = g.nations.indexOf(n),
    f = g.diplomacy.factions[n.factionId],
    city = type === "city",
    pending = !city && !c.built.includes(type);
  const done = c.built.filter(
      (k) => belongs(b, k, type) && !(city && c.sites[k] != null),
    ),
    head = c.queue[0],
    next = b.by[head];
  const building =
    next &&
    !(city && c.plans[head] != null) &&
    (pending ? head === type : belongs(b, head, type))
      ? head
      : "";
  const sacred = dominant(c);
  const tile = w.tiles[j],
    coast = getNeighbors(w, tile).filter((k) => water(w.tiles[k]));
  const holy = Object.values(g.spirit.faiths).find((x) => x.holy === c.at);
  const heritage = g.heritage.protected.includes(c.at);
  const priority = (id: string) =>
    id.startsWith("W")
      ? 100
      : (heritage ? -1 : 1) * (b.by[id]?.era || 0) * 5 +
        Number(["B14", "B63", "B81", "B10", "B35"].includes(id)) * 10;
  const capital = city && !n.minor && c === n.cities[0];
  const result: View = {
    name: c.name,
    type: city && n.minor ? "settlement" : type,
    era: period(age),
    pop: c.pop,
    stage: f?.stage ?? 0,
    owner: i,
    turn: g.turn,
    anchor: c.at,
    density: city
      ? density(c.pop)
      : pending
        ? "empty"
        : type === "D5"
          ? sizeOfDistrict(c)
          : development(Math.max(1, done.length)),
    hp: city ? c.hp : (g.damage[j + ":" + type]?.hp ?? 100),
    unrest: city ? c.unrest : 0,
    combat: city && c.hitTurn === g.turn && c.hp < 100,
    flag: /^#[a-f\d]{6}$/i.test(f?.color || "") ? f.color : "#ebc377",
    capital,
    walls: city && c.built.some((id) => ["B18", "B19", "B20"].includes(id)),
    protected: heritage,
    landmarks: done.sort((a, b) =>
      type === "D5" && advanced.includes(a) !== advanced.includes(b)
        ? advanced.includes(a)
          ? -1
          : 1
        : priority(b) - priority(a),
    ),
    building,
    progress: building
      ? Math.max(0, Math.min(1, c.work / Math.max(1, price(w, g, b, n, next))))
      : 0,
    faith: city
      ? holy?.symbol || ""
      : type === "D5"
        ? g.spirit.faiths[sacred]?.symbol || ""
        : "",
    future: age >= 9,
    style: /Snow|Tundra/.test(tile.terrain)
      ? "Snow"
      : tile.terrain === "Desert"
        ? "Desert"
        : coast.length
          ? "Coastal"
          : "Temperate",
    mirror:
      (type === "D8" || type === "D21") &&
      coast.some((k) => pixel(w.tiles[k]).x < pixel(tile).x),
    school: n.minor ? frontier.icons[n.minor.school] : "",
    followers: city ? { ...c.followers } : {},
    pillaged:
      !type.startsWith("W") &&
      c.built.some((k) => broken(g, j, k) && location(b, c, k) === j),
  };
  if (type.startsWith("W")) return result;
  const override = w.architecture?.[j];
  if (!override) return result;
  return {
    ...result,
    ...override,
    hp: result.hp,
    pillaged: result.pillaged,
    combat: result.combat,
    unrest: result.unrest,
    style:
      override.style === "Local"
        ? result.style
        : (override.style ?? result.style),
    anchor: c.at,
    turn: g.turn,
  };
}
export function sight(w: World, g: Game, b: Book) {
  const n = g.nations[0],
    visible = new Set<number>();
  for (const c of [...n.cities, ...n.units]) {
    if (!w.tiles[c.at]) continue;
    const r =
      "id" in c
        ? (b.by[c.id]?.vision ?? 2) + Number(n.known.includes("T45"))
        : 3;
    for (const j of getTilesInRadius(w, w.tiles[c.at], r)) visible.add(j);
  }
  return visible;
}
export function views(
  w: World,
  g: Game,
  b: Book,
  visible = sight(w, g, b),
  remember = false,
) {
  const index = new Map<number, View>();
  for (const [key, v] of Object.entries(g.observed)) {
    const j = +key;
    if (visible.has(j)) {
      if (remember) delete g.observed[key];
    } else index.set(j, v);
  }
  for (const [i, n] of g.nations.entries()) {
    if ((remember && i === 0) || !n.cities.length) continue;
    const age = era(b, n);
    for (const c of n.cities) {
      function add(type: string, j: number) {
        if (!w.tiles[j] || (i && !visible.has(j))) return;
        const v = resolveView(w, g, b, n, c, type, j, age);
        index.set(j, v);
        if (remember && i) g.observed[j] = v;
      }
      add("city", c.at);
      for (const [id, j] of Object.entries(c.sites)) add(id, j);
      for (const [id, j] of Object.entries(c.plans))
        if (c.queue[0] === id && !c.built.includes(id)) add(id, j);
    }
  }
  return index;
}
export function observe(w: World, g: Game, b: Book) {
  if (g.observed && g.nations[0]) views(w, g, b, sight(w, g, b), true);
}
export const entries: Record<string, string> = matrix.entries;
export const types = matrix.types;
export function baseKey(v: View, l: Layers) {
  if (v.type.startsWith("W")) return v.type;
  if (v.type === "ruin") return "ruin";
  if (v.type === "settlement") return "settlement_" + v.stage;
  if (v.density === "empty") return "foundation";
  const type = v.type === "city" ? "city" : types[Number(v.type.slice(1))];
  const size = (v.type === "city" ? !l.density : !l.development)
    ? "small"
    : v.density;
  return type + "_" + (l.evolution ? v.era : "ancient") + "_" + size;
}
export function sources(v: View, l: Layers) {
  if (v.type.startsWith("W"))
    return v.density === "empty"
      ? [entries.foundation]
      : [wonderArt(v.type) ?? "/game/book.svg", "/game/book.svg"];
  const legacy =
    v.type === "city"
      ? "/game/city.svg"
      : v.type === "settlement"
        ? frontier.art[v.stage]
        : /^D\d+$/.test(v.type)
          ? "/game/District/" + v.type + ".svg"
          : "/game/city.svg";
  const key = baseKey(v, l);
  return l.dynamic
    ? [
        ...new Set(
          [
            entries[key],
            ...(v.type === "city" && entries[key]?.includes("city_center_")
              ? ["/assets/cities/" + key.split("_")[1] + "/" + key + ".svg"]
              : []),
            entries[key.replace(/_(medium|large)$/, "_small")],
            entries[
              key.replace(
                /_(ancient|medieval|industrial|modern)_.+$/,
                "_ancient_small",
              )
            ],
            legacy,
            "/game/city.svg",
          ].filter(Boolean),
        ),
      ]
    : [legacy];
}
export function artStack(v: View, l: Layers, z: number) {
  const low = l.simpleArt || z < 29;
  const stack: {
    urls: string[];
    x: number;
    y: number;
    size: number;
    flip: boolean;
  }[] = [];
  function push(urls: string[], x = 0, y = 0, size = 1.76, flip = false) {
    stack.push({ urls, x, y, size, flip });
  }
  const effect = cityEffect(v.hp, v.combat);
  push(
    sources(v, l),
    0,
    0,
    v.type === "settlement"
      ? 1.3 + 0.11 * v.stage
      : v.type === "city"
        ? 1.84
        : 1.62,
    v.mirror,
  );
  if (l.dynamic && !low) {
    if (v.style === "Snow") push([entries.snow]);
    if (v.walls) push([entries.walls]);
    if (v.future && l.evolution) push([entries.future]);
    if (v.protected && l.landmarks) push([entries.heritage], -0.5, 0.3, 0.7);
    if (l.landmarks) {
      let k = 0;
      for (const id of v.landmarks) {
        const url = wonderArt(id) || entries["building_" + id.toLowerCase()];
        if (!url) continue;
        const wonder = id.startsWith("W");
        push([url], k ? 0.43 : -0.39, k ? 0.17 : 0.03, wonder ? 1 : 0.74);
        if (++k >= (z >= 50 ? 2 : 1)) break;
      }
    }
    if (/^D\d+$/.test(v.school))
      push(["/game/District/" + v.school + ".svg"], -0.49, 0.19, 0.55);
  }
  if (l.banners && (v.capital || (v.type === "settlement" && v.stage === 4)))
    push([entries.crown], 0, -0.51, 0.39);
  if (l.construction && v.building)
    push([entries.construction], 0.39, 0.04, 0.9);
  if (l.damage) {
    if (effect === "fire" && (v.type === "city" || v.type === "settlement"))
      push([entries.damage], -0.34, -0.07, 0.94);
    else if (
      effect === "smoke" &&
      (v.type === "city" || v.type === "settlement")
    )
      push(["/game/smoke.svg"], -0.3, -0.22, 0.9);
    if (v.pillaged) push(["/game/broken.svg"], 0.31, 0.27, 0.68);
  }
  return stack;
}
