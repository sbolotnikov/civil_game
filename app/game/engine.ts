import { labelText } from "./text";
import { fight, openStep } from "./battle";
import {
  World,
  peak,
  water,
  fresh,
  getTileYields,
  forest,
} from "../engine/model";
import {
  getTilesInRadius as radius,
  getHexDistance as dist,
  getNeighbors,
} from "../engine/hex";
import { apply, Book, Def, Mod, plan, stats } from "./rules";
type Values = Record<string, number>;
export function city(at: number, name: string, capital = false) {
  return {
    at,
    name,
    pop: 1,
    hp: 100,
    food: 0,
    work: 0,
    focus: "",
    manual: [] as number[],
    specialists: 0,
    queue: [] as string[],
    built: capital ? ["B13"] : ([] as string[]),
    sites: {} as Values,
    followers: {} as Values,
    history: ["City founded"],
    border: 0,
  };
}
export type City = ReturnType<typeof city>;
export function unit(id: string, at: number, b: Book) {
  const d = b.by[id];
  return { id, at, mp: d.move ?? 2, hp: 100, xp: 0, charges: d.charges ?? 0 };
}
export type Unit = ReturnType<typeof unit>;
export function nation(at: number, i: number, b: Book) {
  return {
    name: [
      labelText("Aurora"),
      labelText("Azure"),
      labelText("Ochre"),
      labelText("Cedar"),
    ][i],
    cities: [
      city(
        at,
        [
          labelText("Sunhaven"),
          labelText("Aquamarine"),
          labelText("Daybreak"),
          labelText("Highlands"),
        ][i],
        true,
      ),
    ],
    units: [unit("U1", at, b), unit("U23", at, b)],
    gold: b.balance.initialGold,
    known: [] as string[],
    queue: ["T02", "C1", "R1"],
    points: {} as Values,
    gov: "G1",
    cards: [] as string[],
    beliefs: [] as string[],
    religion: "Path " + (i + 1),
    symbol: ["✦", "✺", "☽", "✧"][i],
    settlers: 0,
    stock: {} as Values,
    influence: 0,
    tourism: 0,
    pollution: 0,
    seen: [] as number[],
    routes: [] as number[],
    war: [] as number[],
    heroes: [] as string[],
    renown: 0,
  };
}
export type Nation = ReturnType<typeof nation>;
export function start(w: World, b: Book, speed = "Standard", at = -1) {
  const land = w.tiles.filter((t) => !peak(t) && !water(t) && !t.wonder);
  if (!land.length) throw Error("Choose a map with land");
  const starts = land.filter((t) => t.start);
  const sites = [
    land.find((t) => t.id === at) ??
      starts[0] ??
      land.find((t) => getTileYields(t).food >= 2) ??
      land[0],
  ];
  for (let i = 1; i < 4; i++) {
    const t = [...starts, ...land].find(
      (t) =>
        sites.every((s) => dist(w, t, s) >= Math.min(12, w.width / 4)) &&
        getTileYields(t).food > 0,
    );
    if (t) sites.push(t);
  }
  const nations = sites.map((s, i) => nation(s.id, i, b));
  for (const n of nations) reveal(w, n, b);
  return {
    nations,
    turn: 1,
    speed,
    tiles: {} as Record<number, string>,
    roads: {} as Record<number, string>,
    log: ["Capital founded"],
    winner: "",
  };
}
export type Game = ReturnType<typeof start>;
export function reveal(w: World, n: Nation, b: Book) {
  const seen = new Set(n.seen);
  for (const x of [...n.cities, ...n.units])
    for (const j of radius(
      w,
      w.tiles[x.at],
      "id" in x
        ? (b.by[x.id].vision ?? 2) + Number(n.known.includes("T45"))
        : 3,
    )) {
      if (!seen.has(j) && w.tiles[j].wonder && n.beliefs.includes("N18"))
        n.points.Faith = (n.points.Faith || 0) + b.by.N18.mods[0].value;
      seen.add(j);
    }
  n.seen = [...seen];
}
export const era = (b: Book, n: Nation) =>
  Math.max(0, ...n.known.map((id) => b.by[id].era));
export function enqueue(b: Book, n: Nation, id: string) {
  for (const p of plan(b, id, n.known))
    if (!n.queue.includes(p)) n.queue.push(p);
}
export function slots(b: Book, n: Nation, cards: string[]) {
  const left = [...(b.by[n.gov].slots ?? [0, 0, 0, 0, 0, 0])];
  if (n.cities.some((c) => c.built.includes("W17"))) left[5]++;
  for (const id of cards) {
    const i = b.by[id].slot ?? 5;
    if (left[i] > 0) left[i]--;
    else left[5]--;
  }
  return left;
}
export function territory(w: World, g: Game, c: City) {
  return radius(
    w,
    w.tiles[c.at],
    c.border >= 250 ? 3 : c.border >= 40 ? 2 : 1,
  ).filter(
    (j) =>
      !peak(w.tiles[j]) &&
      !g.nations.some((n) =>
        n.cities.some(
          (o) =>
            o !== c &&
            dist(w, w.tiles[j], w.tiles[o.at]) <=
              (o.border >= 250 ? 3 : o.border >= 40 ? 2 : 1) &&
            (dist(w, w.tiles[j], w.tiles[o.at]) <
              dist(w, w.tiles[j], w.tiles[c.at]) ||
              (dist(w, w.tiles[j], w.tiles[o.at]) ===
                dist(w, w.tiles[j], w.tiles[c.at]) &&
                o.at < c.at)),
        ),
      ),
  );
}
export function boosted(w: World, g: Game, n: Nation, d: Def, b: Book) {
  if (!d.boost) return false;
  const seen = n.seen.map((i) => w.tiles[i]),
    count = (name: string) =>
      n.cities.flatMap((c) => c.built).filter((id) => b.by[id].name === name)
        .length;
  return !!(
    {
      T07: seen.filter((t) => getTileYields(t).food >= 2).length >= 3,
      T11: seen.some((t) => t.resource === "Copper"),
      T13: n.cities.some((c) =>
        getNeighbors(w, w.tiles[c.at]).some((i) => water(w.tiles[i])),
      ),
      T14: g.nations.some(
        (o) => o !== n && o.cities.some((c) => n.seen.includes(c.at)),
      ),
      T12:
        n.cities
          .flatMap((c) => territory(w, g, c))
          .filter((i) => g.tiles[i] === "I1").length >= 3,
      T24: n.routes.length,
      T26:
        n.known.includes("T21") &&
        Object.keys(g.roads).some(
          (i) => fresh(w, w.tiles[+i]) && n.seen.includes(+i),
        ),
      T37: count("Library") >= 3,
      T27: seen.filter(water).length >= 20,
      T38: n.gold >= 500,
      T60: count("Foundry") >= 3,
      T62: count("Research Institute"),
      T84: count("University") >= 5,
      T86: count("Airport") >= 3,
      T96: count("Computer Center") >= 3,
    } as Record<string, unknown>
  )[d.id];
}
export function price(w: World, g: Game, b: Book, n: Nation, d: Def) {
  const geo = n.cities.some((c) => {
    const t = w.tiles[c.at],
      near = getNeighbors(w, t);
    return (
      d.kind === "Tech" &&
      ((d.lane === 0 && fresh(w, t)) ||
        (d.lane === 3 && near.some((j) => water(w.tiles[j]))) ||
        (d.lane === 4 && near.some((j) => peak(w.tiles[j]))))
    );
  });
  return Math.ceil(
    (d.cost + (d.id === "U4" ? n.settlers * b.balance.settler : 0)) *
      b.balance.speeds[g.speed][0] *
      (boosted(w, g, n, d, b) ? 1 - (d.discount ?? 0) / 100 : 1) *
      (geo ? 1 - b.balance.geoBonus / 100 : 1) *
      (d.kind === "Building" && n.cards.includes("P2") ? 0.85 : 1),
  );
}
export function growth(b: Book, p: number) {
  const [a, x, y] = b.balance.growth;
  return Math.ceil(a + x * p + y * p * p);
}
export function income(w: World, g: Game, b: Book, n: Nation, c: City) {
  const r = b.balance,
    land = territory(w, g, c),
    rank = (j: number) => {
      const y: Values = getTileYields(w.tiles[j]);
      return (
        (c.manual.includes(j) ? 1000 : 0) +
        (y[c.focus] || 0) * 10 +
        y.food * 2 +
        y.production +
        y.gold +
        (g.tiles[j] ? 4 : 0)
      );
    };
  const worked = [
    c.at,
    ...land
      .filter((j) => j !== c.at)
      .sort((a, b) => rank(b) - rank(a))
      .slice(0, c.pop - c.specialists),
  ];
  const tags = [
    ...worked.flatMap((j) => [
      w.tiles[j].terrain,
      w.tiles[j].relief,
      w.tiles[j].resource,
      g.tiles[j],
    ]),
    ...c.built,
    ...n.known,
    ...n.cards,
    ...getNeighbors(w, w.tiles[c.at]).map((j) => "near:" + w.tiles[j].terrain),
    ...(n.routes.length ? ["trade"] : []),
    ...(c === n.cities[0] ? ["capital"] : []),
  ];
  const near = getNeighbors(w, w.tiles[c.at]).map((i) => w.tiles[i]),
    owner = g.nations.indexOf(n);
  if (near.some(peak)) {
    tags.push("mountain");
    if (tags.includes("B2")) tags.push("mountainShrine");
  }
  if (worked.some((j) => fresh(w, w.tiles[j]) && g.tiles[j] === "I1"))
    tags.push("riverFarm");
  if (worked.some((j) => g.tiles[j] && w.tiles[j].terrain === "Grassland"))
    tags.push("improvedGrass");
  if (worked.some((j) => g.tiles[j] && forest(w.tiles[j])))
    tags.push("woodland");
  if (near.some((t) => t.wonder)) tags.push("wonder");
  if (
    g.nations.some(
      (o) =>
        o !== n &&
        o.cities.some((x) => dist(w, w.tiles[c.at], w.tiles[x.at]) < 7),
    )
  )
    tags.push("border");
  if (tags.includes("trade") && near.some(water)) tags.push("seaTrade");
  if (worked.filter((j) => g.tiles[j] === "I1").length >= 2) tags.push("farms");
  if (c.followers[owner] > c.pop / 2) tags.push("majority");
  if (["U65", "U66", "U67"].includes(c.queue[0])) tags.push("space");
  const sources: { name: string; m: Mod }[] = [];
  function add(name: string, key: string, value: number, op: Mod["op"] = "+") {
    if (value) sources.push({ name, m: { key, value, op } });
  }
  function use(id: string, regional = false) {
    const d = b.by[id];
    if (!d || d.disabled) return;
    for (const m of d.mods)
      if (!regional || m.scope === "empire") {
        const followers = c.followers[owner] || 0;
        const foreign = g.nations
          .filter((o) => o !== n)
          .flatMap((o) => o.cities)
          .filter((x) => x.followers[owner] > 0).length;
        const factor: Record<string, number> = {
          F1: Math.floor(followers / 4),
          F2: Math.floor(followers / 6),
          F3: Math.floor(followers / 5),
          F4: foreign,
          F5: n.routes.length,
          F8: Math.floor(foreign / 3),
        };
        sources.push({
          name: d.name,
          m: { ...m, value: m.value * (factor[id] ?? 1) },
        });
      }
    if (!regional) add(d.name, "Maintenance", d.maintenance || 0);
  }
  for (const id of [
    n.gov,
    ...n.cards,
    ...n.beliefs,
    ...n.known,
    ...n.heroes,
    ...c.built,
  ])
    use(id);
  for (const o of n.cities) if (o !== c) o.built.forEach((id) => use(id, true));
  for (const j of worked) {
    const t = w.tiles[j];
    for (const [key, v] of Object.entries(getTileYields(t)))
      if (key !== "gold")
        add(t.terrain, key[0].toUpperCase() + key.slice(1), v);
    if (t.resource) {
      const s = b.items.find(
        (d) => d.kind === "Supply" && d.name === t.resource,
      );
      if (s && s.requires.every((p) => n.known.includes(p))) use(s.id);
    }
    if (g.tiles[j]) use(g.tiles[j]);
  }
  if (c === n.cities[0]) {
    add(labelText("Trade"), "Gold", n.routes.length * r.trade);
    for (const u of n.units)
      add(
        b.by[u.id].name,
        "Maintenance",
        (b.by[u.id].maintenance || 0) * (n.cards.includes("P15") ? 0.85 : 1),
      );
  }
  add(labelText("Population"), "Food", -c.pop * r.consumption);
  add(labelText("Specialists"), c.focus || "Science", 3 * c.specialists);
  add(labelText("Citizens"), "Science", c.pop);
  add(labelText("Citizens"), "Culture", c.pop / 2);
  add(
    labelText("Distance"),
    "Stability",
    -dist(w, w.tiles[c.at], w.tiles[n.cities[0].at]),
  );
  const calc = (k: string) =>
    apply(
      r.base[k] || 0,
      sources.filter((s) => s.m.key === k).map((s) => s.m),
      tags,
      g.turn,
    );
  add(labelText("Maintenance"), "Gold", -calc("Maintenance"));
  add(labelText("Pollution"), "Health", -Math.floor(n.pollution / 50));
  add(labelText("Health"), "Happiness", Math.min(0, calc("Health")));
  add(
    labelText("Overcrowding"),
    "Happiness",
    Math.min(0, calc("Housing") - c.pop),
  );
  const h = calc("Happiness"),
    row = r.happiness.find((a) => h >= a[0]);
  add(labelText("Morale"), "Production", row?.[1] || 0, "%");
  add(labelText("Morale"), "Food", row?.[2] || 0, "%");
  add(labelText("Morale"), "Stability", h * 2);
  if (calc("Energy") < 0)
    add(labelText("Power shortage"), "Production", -40, "%");
  const y: Values = Object.fromEntries(stats.map((k) => [k, calc(k)]));
  y.Stability = Math.max(0, Math.min(100, y.Stability));
  return { y, sources, worked, land, tags };
}
export function reason(w: World, g: Game, b: Book, n: Nation, c: City, d: Def) {
  if (d.disabled || !d.cost) return labelText("Unavailable");
  const miss = d.requires.filter(
    (x) => !n.known.includes(x) && !c.built.includes(x),
  );
  if (miss.length) return miss.map((i) => b.by[i].name).join(", ");
  if (d.era > era(b, n)) return b.balance.eras[d.era];
  if (d.district && !c.built.some((id) => b.by[id].name === d.district))
    return d.district;
  if (d.resource && !n.stock[d.resource]) return d.resource;
  if (
    d.terrain &&
    !territory(w, g, c).some((i) => w.tiles[i].terrain === d.terrain)
  )
    return d.terrain;
  if (d.domain === "Sea" || d.name === "Harbor") {
    if (!getNeighbors(w, w.tiles[c.at]).some((i) => water(w.tiles[i])))
      return labelText("Coast required");
  }
  if (
    d.kind === "Wonder" &&
    g.nations.some((o) => o.cities.some((t) => t.built.includes(d.id)))
  )
    return labelText("Already built");
  if (
    d.kind === "District" &&
    (c.built.filter((i) => b.by[i].kind === "District").length >=
      Math.ceil(c.pop / 3) ||
      site(w, g, c) === undefined)
  )
    return labelText("No room for a district");
  if (c.built.includes(d.id)) return labelText("Built");
  return "";
}
function site(w: World, g: Game, c: City) {
  return territory(w, g, c).find(
    (i) => i !== c.at && !Object.values(c.sites).includes(i) && !g.tiles[i],
  );
}
export function finish(w: World, g: Game, b: Book, n: Nation, c: City, d: Def) {
  if (reason(w, g, b, n, c, d)) return false;
  if (d.kind === "Unit") {
    n.units.push(
      unit(
        d.id,
        d.domain === "Sea"
          ? getNeighbors(w, w.tiles[c.at]).find((i) => water(w.tiles[i]))!
          : c.at,
        b,
      ),
    );
    if (d.id === "U4") n.settlers++;
    if (
      d.domain === "Civil" &&
      d.charges &&
      n.cities.some((x) => x.built.includes("W2"))
    )
      n.units.at(-1)!.charges++;
  } else {
    c.built.push(d.id);
    if (d.id === "W13") n.cities.forEach((x) => x.pop++);
    if (d.kind === "District") c.sites[d.id] = site(w, g, c)!;
  }
  if (d.resource) n.stock[d.resource]--;
  c.history.push(g.turn + " · " + d.name);
  g.log.push(c.name + " · " + d.name);
  return true;
}
export function move(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  if (fight(w, g, b, n, u, j)) return true;
  if (g.winner || !openStep(w, g, b, n, u, j)) return false;
  const t = w.tiles[j];
  u.at = j;
  u.mp = Math.max(
    0,
    u.mp -
      (b.by[g.roads[j]]?.move ?? (forest(t) || t.relief === "Hills" ? 2 : 1)),
  );
  reveal(w, n, b);
  return true;
}
export function found(w: World, g: Game, n: Nation, u: Unit) {
  if (
    u.mp <= 0 ||
    u.id !== "U4" ||
    water(w.tiles[u.at]) ||
    g.nations.some((o) =>
      o.cities.some((c) => dist(w, w.tiles[c.at], w.tiles[u.at]) < 3),
    )
  )
    return false;
  n.cities.push(city(u.at, n.name + " " + (n.cities.length + 1)));
  n.units.splice(n.units.indexOf(u), 1);
  return true;
}
