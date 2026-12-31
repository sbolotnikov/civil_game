import { accessScore, enrich } from "./distribution";
import { createNoise3D } from "simplex-noise";
import {
  World,
  Settings,
  Tile,
  water,
  peak,
  forest,
  placeNaturalWonder,
  placeResource,
  suitable,
  fertility,
  fresh,
  getMovementCost,
  keys,
  Layer,
} from "./model";
import {
  axial,
  getNeighbors,
  getConnectedRegion,
  getHexDistance,
  mod,
  getTilesInRadius,
} from "./hex";
import { canonical } from "./commodities";
import { definitions, meets, resourceIssue } from "./catalog";
import { drainage, vertex } from "./drain";
export function random(seed: string) {
  let a = 17;
  for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (x: number) => Math.max(0, Math.min(1, x));
export function breakdown(w: World, t: Tile) {
  const near = getTilesInRadius(w, t, w.radius).map((i) => w.tiles[i]),
    n = near.length;
  const coast = getNeighbors(w, t).some((i) => water(w.tiles[i]));
  const matches =
    w.preference === "River"
      ? fresh(w, t)
      : w.preference === "Mountain"
        ? near.some(peak)
        : w.preference === "Coastal"
          ? coast
          : w.preference === "Forest"
            ? forest(t)
            : w.preference === "Tropical"
              ? t.temperature > 23
              : w.preference === "Island"
                ? near.filter(water).length > n / 3
                : t.terrain === w.preference;
  return {
    food: Math.round((near.reduce((a, b) => a + fertility(b), 0) / n) * 0.32),
    production: Math.min(
      14,
      near.filter((a) => forest(a) || a.relief === "Hills").length * 2,
    ),
    water: +fresh(w, t) * 12,
    coast: +coast * 6,
    resources: Math.min(15, near.filter((a) => a.resource).length * 3),
    expansion: Math.round(
      (15 * near.filter((a) => isFinite(getMovementCost(a))).length) / n,
    ),
    wonder: +near.some((a) => a.wonder) * 5,
    preference: +matches * 25,
  };
}
export function score(w: World, t: Tile) {
  return Math.min(
    100,
    Object.values(breakdown(w, t)).reduce((a, b) => a + b, 0),
  );
}
export function calculateStartingPositions(w: World) {
  const rand = random(w.seed + "starts");
  const spots = w.tiles
    .filter(
      (t) =>
        isFinite(getMovementCost(t)) &&
        !t.wonder &&
        (w.template !== 8 || t.id % w.width < w.width / 2),
    )
    .map((t) => ({
      t,
      value:
        w.balance === "Random"
          ? rand() * 100
          : (w.balance === "Challenging" ? -1 : 1) * score(w, t) +
            (w.balance === "Historical" ? +fresh(w, t) * 22 : 0),
    }))
    .sort((a, b) => b.value - a.value);
  // Evaluate the leading candidate in each small neighborhood plus the global shortlist.
  if (w.balance !== "Random") {
    const blocks = new Set<number>();
    for (const [i, row] of spots.entries()) {
      const block =
        Math.floor(row.t.r / 6) * 100 + Math.floor((row.t.id % w.width) / 6);
      if (i < 64 || !blocks.has(block)) {
        blocks.add(block);
        row.value +=
          (w.balance === "Challenging" ? -1 : 1) * accessScore(w, row.t);
      }
    }
    spots.sort((a, b) => b.value - a.value);
  }
  const chosen: Tile[] = [];
  for (const { t } of spots) {
    if (chosen.length >= w.civs + w.towns) break;
    if (
      chosen.every(
        (a) =>
          getHexDistance(w, a, t) >=
          Math.max(
            3,
            Math.sqrt(
              w.tiles.length /
                (chosen.length < w.civs ? w.civs : w.civs + w.towns),
            ) * 0.46,
          ),
      )
    ) {
      t.start =
        (chosen.length < w.civs ? "Civilization " : "Settlement ") +
        (chosen.length + 1);
      chosen.push(t);
      if (
        w.abundance > 0 &&
        w.balance === "Legendary" &&
        definitions(w).some((a) => a.name === "Wheat" && a.enabled)
      )
        for (const a of getTilesInRadius(w, t, 1).map((i) => w.tiles[i]))
          if (
            !a.resource &&
            !a.wonder &&
            !a.start &&
            !a.locks.includes("Resources")
          )
            placeResource(a, "Wheat", w);
    }
  }
  return chosen;
}
export function generateWorld(
  s: Settings,
  stage: (s: string) => void = () => {},
  base?: World,
  keepLand = false,
  heightmap?: Float32Array,
  replacing?: Layer[],
): World {
  const rnd = random(s.seed),
    noise = createNoise3D(rnd),
    W = s.width,
    H = s.height,
    N = W * H,
    p = s.template === 18 ? Math.floor(rnd() * 18) : s.template;
  const w: World = {
    ...s,
    custom: s.custom ?? [],
    tiles: [],
    schemaVersion: 1,
    generatorVersion: "1.3",
  };
  stage("Tectonic plates");
  const plates = Array.from({ length: Math.max(2, s.plates) }, () => ({
    x: rnd(),
    y: rnd(),
    vx: rnd() - 0.5,
    vy: rnd() - 0.5,
    h: rnd() - 0.5,
  }));
  const heights = new Float32Array(N),
    ridge = new Float32Array(N),
    local = new Float32Array(N);
  stage("Elevation");
  for (let id = 0; id < N; id++) {
    const r = Math.floor(id / W),
      col = id % W,
      y = (r + 0.5) / H;
    let x = (col + 0.5) / W;
    if (s.symmetry || p === 17) x = Math.min(x, 1 - x);
    const angle = x * Math.PI * 2;
    const f = (k: number, b = 0) =>
      noise(Math.cos(angle) * k + b, Math.sin(angle) * k, y * k * 4 + b);
    const u = x + 0.046 * f(1, 5),
      v = y + 0.07 * f(1, 6);
    let a = 0,
      b = 1,
      d1 = Infinity,
      d2 = Infinity;
    for (let j = 0; j < plates.length; j++) {
      const dx = Math.abs(u - plates[j].x),
        d = Math.hypot(Math.min(dx, 1 - dx), 0.65 * (v - plates[j].y));
      if (d < d1) {
        b = a;
        d2 = d1;
        d1 = d;
        a = j;
      } else if (d < d2) {
        b = j;
        d2 = d;
      }
    }
    const A = plates[a],
      B = plates[b];
    const convergence =
      (A.vx - B.vx) * (mod(B.x - A.x + 0.5, 1) - 0.5) +
      (A.vy - B.vy) * (B.y - A.y);
    ridge[id] =
      ((Math.exp(-(43 - 0.3 * s.rangeLength) * (d2 - d1)) * s.activity) / 50) *
        (1.5 - s.age / 100) *
        (0.75 + convergence * 3) +
      0.32 * (1 - Math.abs(f(3)));
    const dist = Math.hypot((u - 0.5) * 1.35, v - 0.5);
    let mask =
      0.36 * Math.cos(2 * Math.PI * s.continents * u) - 1.7 * Math.abs(v - 0.5);
    if (p === 7)
      mask =
        0.5 * Math.cos(2 * Math.PI * 2 * u) -
        2 * Math.abs(v - 0.45) +
        0.45 * A.h;
    if (p === 1) mask = -4 * dist;
    if ([2, 3, 4, 10].includes(p))
      mask = f(p === 3 ? 1.6 : 3) * 0.72 - 0.55 * Math.abs(v - 0.5);
    if (p === 5 || p === 6)
      mask = 3 * Math.hypot((u - 0.5) * (p === 5 ? 1 : 0.52), v - 0.5);
    if ([8, 16, 17].includes(p))
      mask = -Math.cos(4 * Math.PI * u) * 0.8 - 1.6 * Math.abs(v - 0.5);
    if (p === 15) mask = -7 * Math.abs(dist - 0.31);
    if (p === 9) mask = -Math.abs(f(1.4)) * 1.5;
    local[id] = f(2, 9);
    heights[id] =
      mask +
      (f(0.86) * 0.9 * s.variation) / 50 +
      (s.islands - 50) * 0.008 * f(7) +
      (s.chains - 50) * 0.01 * Math.abs(f(3, 6)) +
      f(2) * 0.35 +
      ((f(4) * 0.27 + f(9) * 0.14 + f(18) * 0.08) * s.detail) / 50 +
      0.32 * A.h +
      0.17 * ridge[id];
    w.tiles.push({
      ...axial(col, r),
      id,
      terrain: "Ocean",
      landmass: 0,
      plate: a,
      elevation: 0,
      relief: "Flatland",
      temperature: 0,
      moisture: 0,
      rainfall: 0,
      biome: "Marine",
      features: [],
      resource: "",
      wonder: "",
      start: "",
      watershed: 0,
      edges: {},
      locks: [],
      name: "",
      notes: "",
    });
  }
  stage("Land and water");
  const sea = heights.slice().sort()[
    Math.min(
      N - 1,
      Math.floor(
        N *
          (1 -
            clamp(
              (s.land + 50 - s.seaLevel) / 100 +
                (p === 10
                  ? -0.3
                  : p === 2
                    ? -0.15
                    : [5, 6, 9, 11].includes(p)
                      ? 0.21
                      : 0),
            )),
      ),
    )
  ];
  const tiles = w.tiles,
    neighbors = tiles.map((t) => getNeighbors(w, t));
  for (const t of tiles) {
    const i = t.id,
      h = heightmap ? heightmap[i] : heights[i] - sea,
      old = base?.tiles[i];
    if (p !== 19 && h >= 0 && s.land) t.terrain = "Plains";
    if (old) t.terrain = old.terrain;
    const m = ridge[i] + Math.max(0, h) * 0.14 + (p === 11 ? 0.36 : 0);
    t.elevation = water(t)
      ? -clamp(Math.abs(h) * 0.014 * s.depth) || 0
      : clamp(0.09 + Math.abs(h) * 0.31 + m * 0.26);
    if (!water(t))
      t.relief =
        m > 1.38 - s.mountains * 0.01
          ? "Mountains"
          : m > 0.98 - s.hills * 0.009
            ? "Hills"
            : h > 1.8 - s.plateaus * 0.017
              ? "Plateau"
              : "Flatland";
    if (heightmap) {
      t.elevation = h;
      t.relief = h > 0.72 ? "Mountains" : h > 0.44 ? "Hills" : "Flatland";
    }
    if (old && keepLand) {
      t.relief = old.relief;
      t.elevation = old.elevation;
    }
  }
  if (!base && !heightmap && p !== 19)
    for (const t of tiles)
      if (
        !water(t) &&
        t.elevation < 0.25 &&
        local[t.id] < -1 + s.lakes * 0.007 &&
        neighbors[t.id].every((j) => tiles[j].elevation > t.elevation)
      ) {
        t.terrain = "Lake";
        t.elevation = -0.08;
        t.relief = "Flatland";
      }
  let mass = 0;
  const seen = new Set<number>();
  for (const t of tiles)
    if (!seen.has(t.id)) {
      const wet = water(t),
        ids = getConnectedRegion(w, t.id, (i) => water(tiles[i]) === wet);
      if (!wet) mass++;
      for (const i of ids) {
        seen.add(i);
        if (!wet) tiles[i].landmass = mass;
        else if (!base && ids.length < N * 0.0003 * s.lakeSize)
          tiles[i].terrain = "Lake";
      }
    }
  for (let k = 0; !base && k < s.shelf; k++) {
    const coast = tiles.filter(
      (t) =>
        t.terrain === "Ocean" &&
        neighbors[t.id].some(
          (i) => !water(tiles[i]) || tiles[i].terrain === "Coast",
        ),
    );
    for (const t of coast) t.terrain = "Coast";
  }
  stage("Temperature");
  for (const t of tiles)
    t.temperature =
      Math.round(
        s.equator -
          (s.equator - s.polar) *
            Math.pow(Math.abs(((t.r + 0.5) / H) * 2 - 1), 1.6) -
          Math.max(0, t.elevation) * 13 +
          local[t.id] * s.variability * 0.12 +
          (s.seasons - 50) * 0.04 * (water(t) ? 0 : 1) +
          (s.heat - 50) * 0.5 +
          (p === 13 ? -14 : p === 14 ? 10 : 0),
      ) || 0;
  stage("Wind and rainfall");
  for (let r = 0; r < H; r++) {
    let vapor = 0.8,
      last = 0;
    for (let j = 0; j < 2 * W; j++) {
      const t = tiles[r * W + mod(j * s.wind, W)],
        rise = Math.max(0, t.elevation - last);
      vapor = water(t) ? 1 : vapor * 0.957 - rise * 0.27;
      last = Math.max(0, t.elevation);
      t.moisture = Math.round(
        100 *
          clamp(
            0.36 +
              (s.humidity - 50) * 0.006 +
              vapor * 0.48 +
              rise * 0.43 +
              local[t.id] * 0.34 +
              (s.rain - 55) * 0.011 +
              (p === 12 ? -0.44 : p === 14 ? 0.2 : 0) -
              0.31 * Math.exp(-(((Math.abs(r / H - 0.5) - 0.17) * 15) ** 2)),
          ),
      );
      t.rainfall = Math.round(t.moisture * 19 * (1 + rise));
    }
  }
  stage("Watersheds");
  if (s.rivers && p !== 19) {
    const route = drainage(w);
    for (const t of tiles)
      if (
        !water(t) &&
        t.elevation > 0.27 &&
        rnd() < (s.rivers * t.moisture) / 99000
      ) {
        const path = route(vertex(w, t, 0));
        if (path.length < Math.max(1, Math.round((100 - s.riverLength) * 0.06)))
          continue;
        if (
          s.branching < 50 &&
          path.some((e) => e.t.edges[e.d]) &&
          rnd() * 50 > s.branching
        )
          continue;
        for (const { t: a, d, reverse } of path) {
          const e = (a.edges[d] ??= {
            kind: "River",
            flow: 0,
            reverse,
            name: "",
          });
          e.flow++;
          if (e.flow > 5 - s.major * 0.04) e.kind = "Major River";
          a.watershed = path.at(-1)!.to;
        }
      }
  }
  stage("Biomes");
  for (const t of tiles)
    if (!water(t)) {
      if (base) {
        t.terrain = base.tiles[t.id].terrain;
      }
      const m = t.moisture,
        T = t.temperature;
      if (!base)
        t.terrain =
          T < (s.snow - 50) * 0.25 - 6
            ? "Snow"
            : T < 3
              ? "Tundra"
              : m < s.desert && T > 13
                ? "Desert"
                : m < s.plains
                  ? "Plains"
                  : "Grassland";
      t.biome = peak(t)
        ? "Alpine Meadow"
        : T < -6
          ? "Arctic"
          : T < 3
            ? "Taiga"
            : t.terrain === "Desert"
              ? "Sand Dunes"
              : m < 48
                ? "Steppe"
                : T > 23
                  ? m > 72
                    ? "Tropical Rainforest"
                    : "Savannah"
                  : "Temperate Forest";
    }
  stage("Vegetation");
  for (const t of tiles) {
    if (
      suitable(t, "Woods") &&
      rnd() < ((s.trees / 55) * (t.moisture - 38)) / 64
    )
      t.features.push(suitable(t, "Rainforest") ? "Rainforest" : "Woods");
    if (t.terrain === "Coast" && t.temperature > 18 && rnd() < s.reefs / 100)
      t.features.push("Reef");
    if (peak(t) && ridge[t.id] > 1.25 && rnd() < s.volcanoes / 100)
      t.features.push("Volcano");
    if (t.relief === "Flatland" && !water(t)) {
      if (
        t.watershed &&
        ["Desert", "Grassland", "Plains"].includes(t.terrain) &&
        rnd() < s.floodplain / 100
      )
        t.features.push(t.terrain + " Floodplains");
      else if (t.terrain === "Desert" && rnd() < s.oases / 100)
        t.features.push("Oasis");
      else if (
        t.moisture > 75 &&
        t.temperature > 6 &&
        !t.features.length &&
        rnd() < s.wetlands / 100
      )
        t.features.push("Marsh");
    }
  }
  stage("Resources");
  // Use the retained habitat when redistributing resources on existing terrain.
  if (base && replacing) {
    for (const t of tiles) {
      const old = base.tiles[t.id];
      for (const layer of [
        "Climate",
        "Biomes",
        "Features",
        "Elevation",
      ] as const)
        if (!replacing.includes(layer) || old.locks.includes(layer))
          for (const key of keys[layer]) Object.assign(t, { [key]: old[key] });
    }
  }
  const enabled = definitions(w).filter(
    (d) => d.enabled && d.weight && (s.legendary || d.category !== "Legendary"),
  );
  const resources = enabled.filter(
      (d) => d.kind === "Resource" && canonical(d.name) === d.name,
    ),
    wonders = enabled.filter((d) => d.kind === "Wonder");
  const marine = resources.filter((d) =>
    d.terrain.some((f) => ["Coast", "Ocean", "Lake"].includes(f)),
  );
  for (const t of tiles)
    if (
      p !== 19 &&
      !t.resource &&
      !peak(t) &&
      rnd() < s.abundance / (water(t) ? 710 : 220)
    ) {
      const pool = water(t) ? marine : resources;
      if (s.regional >= 90 && t.plate % 3 === 0 && rnd() < 0.74) continue;
      for (let attempt = 0; attempt < 4 && pool.length; attempt++) {
        const f =
          pool[
            Math.floor(
              (rnd() * (1 - s.regional * 0.0052) +
                (t.plate / plates.length) * s.regional * 0.0052) *
                pool.length,
            )
          ];
        const abundance =
          f.category === "Bonus"
            ? s.bonus
            : ["Strategic", "Energy", "Industrial"].includes(f.category)
              ? s.strategic
              : f.category === "Luxury"
                ? s.luxury
                : 50;
        if (
          meets(t, f) &&
          rnd() * 100 < (f.weight * abundance) / 50 &&
          !getTilesInRadius(w, t, Math.min(f.spacing, 10)).some(
            (i) => tiles[i].resource === f.name,
          )
        ) {
          t.resource = f.name;
          if (f.spacing <= 1 && rnd() * 100 < s.clustering) {
            const a = neighbors[t.id]
              .map((j) => tiles[j])
              .find((a) => !a.resource && !peak(a) && meets(a, f));
            if (a) a.resource = f.name;
          }
          break;
        }
      }
    }
  stage("Natural wonders");
  for (
    let j = 0, n = 0;
    p !== 19 && j < Math.min(N, 2000) && n < s.wonderCount;
    j++
  ) {
    const t = tiles[Math.floor(rnd() * N)];
    const f = wonders[Math.floor(rnd() * wonders.length)];
    if (
      f &&
      rnd() * 100 < f.weight &&
      !t.wonder &&
      placeNaturalWonder(w, t, f.name)
    )
      n++;
  }
  // Retry remaining eligible names individually when random placement fell short.
  const placed = new Set(tiles.map((t) => t.wonder).filter(Boolean));
  if (p !== 19 && placed.size < s.wonderCount) {
    for (const d of wonders) {
      if (placed.size >= s.wonderCount) break;
      if (placed.has(d.name)) continue;
      const start = Math.floor(rnd() * N);
      let attempts = 0;
      for (let j = 0; j < N && attempts < 48; j++) {
        const t = tiles[(start + j) % N];
        if (t.wonder || !meets(t, d)) continue;
        attempts++;
        if (placeNaturalWonder(w, t, d.name)) {
          placed.add(d.name);
          break;
        }
      }
    }
  }
  stage("Starting positions");
  if (base && replacing) {
    for (const t of tiles) {
      const old = base.tiles[t.id];
      if (!replacing.includes("Resources") || old.locks.includes("Resources")) {
        t.resource = old.resource;
        t.locks = [...old.locks];
      }
      if (!replacing.includes("Wonders") || old.locks.includes("Wonders"))
        t.wonder = old.wonder;
    }
  }
  const starts =
    !base || !replacing || replacing.includes("Starts")
      ? calculateStartingPositions(w).slice(0, w.civs)
      : base.tiles
          .filter((t) => t.start && !t.start.startsWith("Settlement"))
          .map((t) => {
            const next = tiles[t.id];
            next.start = t.start;
            return next;
          });
  if (!replacing || replacing.includes("Resources"))
    enrich(w, starts, random(w.seed + "essentials"));
  return w;
}
export function regenerateRegion(
  w: World,
  next: World,
  chosen: readonly Layer[],
  ids?: Set<number>,
) {
  const protectedNames = new Set<string>();
  for (const t of w.tiles)
    if ((ids && !ids.has(t.id)) || t.locks.includes("Wonders")) {
      if (t.wonder) protectedNames.add(t.wonder);
      if (next.tiles[t.id].wonder) protectedNames.add(next.tiles[t.id].wonder);
    }
  return w.tiles
    .filter((t) => !ids || ids.has(t.id))
    .map((t) => {
      const a = { ...t };
      for (const l of chosen)
        if (!t.locks.includes(l))
          for (const k of keys[l])
            Object.assign(a, { [k]: next.tiles[t.id][k] });
      if (protectedNames.has(t.wonder) || protectedNames.has(a.wonder))
        a.wonder = t.wonder;
      if (a.resource && resourceIssue(w, a)) {
        if (t.locks.includes("Resources")) {
          // Preserve a valid locked habitat rather than stranding its resource.
          if (!resourceIssue(w, t))
            for (const l of [
              "Geography",
              "Elevation",
              "Climate",
              "Biomes",
              "Features",
            ] as const)
              for (const key of keys[l]) Object.assign(a, { [key]: t[key] });
        } else a.resource = "";
      }
      return a;
    });
}
export const regenerateLayer = (w: World, next: World, l: Layer) =>
  regenerateRegion(w, next, [l]);
