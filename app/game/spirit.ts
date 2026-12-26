import { ministry, remember, worshipRules as R, dominant } from "./worship";
import { earning } from "./freight";
import { online, broken } from "./condition";
import D from "../../public/rules/religions.json";
import { town, doctrine, type Doctrine } from "../engine/religion";
import {
  type Game,
  type Nation,
  type City,
  type Unit,
  unit,
  territory,
  choices,
} from "./engine";
import type { Book } from "./rules";
import { getHexDistance, getNeighbors } from "../engine/hex";
import { water, peak, type World } from "../engine/model";
import { sharedAccess } from "./contacts";
import { known } from "./diplomacy";
import { spendCharge } from "./progression";
import { convert } from "./faith";
import { relics, people, destinations, capacity } from "./heritage";
type S = Game["spirit"];
export const enabled = (g: Game) => g.spirit.rules.mode !== "Disabled";
export const majority = dominant;
export const vacant = (c: City) =>
  c.pop - Object.values(c.followers).reduce((a, x) => a + x, 0);
export const local = (g: Game, c: City) =>
  Math.min(vacant(c), g.spirit.cities[c.at]?.local || 0);
const community = (g: Game, c: City) => (g.spirit.cities[c.at] ??= town());
export const limit = (g: Game) =>
  g.spirit.rules.limit ||
  Math.min(3, Math.ceil(g.nations.filter((n) => !n.minor).length * 0.65));
const metric = (s: Pick<S, "metrics">, k: string, v = 1) =>
  (s.metrics[k] = (s.metrics[k] || 0) + v);
const log = (g: Game, i: number, msg: string) => {
  if (!i) g.log.push(g.turn + " / " + msg);
};
export const pantheon = (n: Nation) => n.beliefs.find((k) => k.startsWith("N"));
export function free(g: Game, i: number, id: string) {
  const mode = g.spirit.rules.exclusivity;
  return (
    mode === "Shared" ||
    (mode === "Mixed" && !id.startsWith("F")) ||
    !g.nations.some(
      (n, j) =>
        j !== i &&
        (n.beliefs.includes(id) ||
          [
            g.spirit.faiths[j]?.enhancement,
            g.spirit.faiths[j]?.worship,
          ].includes(id)),
    )
  );
}
export function dedicate(g: Game, b: Book, i: number, id: string) {
  const n = g.nations[i];
  if (
    !enabled(g) ||
    !g.spirit.rules.pantheons ||
    g.winner ||
    pantheon(n) ||
    !n.known.includes("R2") ||
    b.by[id]?.kind !== "Pantheon" ||
    b.by[id].disabled ||
    !free(g, i, id) ||
    (n.points.Faith || 0) < D.pantheonCost
  )
    return false;
  n.points.Faith -= D.pantheonCost;
  n.beliefs.push(id);
  metric(g.spirit, "pantheons");
  log(g, i, "Pantheon established / " + b.by[id].name);
  return true;
}
export function prophet(g: Game, i: number, preferred?: string) {
  return people.find(
    (x) =>
      x.role === "Prophet" &&
      (!preferred || x.id === preferred) &&
      g.heritage.hall[x.id]?.owner === i &&
      g.heritage.hall[x.id].left &&
      g.nations[i].units.some((u) => u.person === x.id),
  );
}
export function opportunity(g: Game, i: number) {
  const s = g.spirit,
    n = g.nations[i];
  return (
    enabled(g) &&
    s.rules.identities !== "Scenario" &&
    !n.minor &&
    n.known.includes("R3") &&
    (!s.rules.pantheons || !!pantheon(n)) &&
    !s.faiths[i] &&
    Object.keys(s.faiths).length < limit(g) &&
    (!!prophet(g, i) || capacity(g).remaining > 0)
  );
}
export function identityFree(g: Game, name: string) {
  return !Object.values(g.spirit.faiths).some(
    (f) => f.name.trim().toLowerCase() === name.trim().toLowerCase(),
  );
}
export function suggested(g: Game, b: Book, i: number): Doctrine {
  const n = g.nations[i],
    focus = n.profile.primary;
  const pick = (kind: string, want: string) =>
    b.items
      .filter((x) => x.kind === kind && !x.disabled && free(g, i, x.id))
      .sort((a, b) => Number(b.id === want) - Number(a.id === want))[0]?.id ||
    "";
  const index = D.identities.findIndex((name) => identityFree(g, name));
  return {
    name:
      g.spirit.rules.identities === "Custom" || index < 0
        ? n.name + " tradition"
        : D.identities[index],
    symbol: D.symbols[index] || n.symbol,
    founder: pick(
      "Founder",
      focus === "science"
        ? "F2"
        : focus === "culture"
          ? "F3"
          : focus === "commerce"
            ? "F5"
            : "F4",
    ),
    follower: pick(
      "Belief",
      focus === "science"
        ? "L2"
        : focus === "culture"
          ? "L4"
          : focus === "industry"
            ? "L1"
            : "L5",
    ),
    worship: Object.keys(D.worship)
      .filter((k) => free(g, i, k))
      .sort(
        (a, b) =>
          Number(
            D.worship[b as keyof typeof D.worship]
              .toLowerCase()
              .includes(focus),
          ) -
          Number(
            D.worship[a as keyof typeof D.worship]
              .toLowerCase()
              .includes(focus),
          ),
      )[0],
    enhancement: Object.keys(D.enhancement).find((k) => free(g, i, k))!,
  };
}
function valid(g: Game, b: Book, i: number, d: Doctrine) {
  return (
    doctrine.safeParse(d).success &&
    b.by[d.founder]?.kind === "Founder" &&
    b.by[d.follower]?.kind === "Belief" &&
    !b.by[d.founder].disabled &&
    !b.by[d.follower].disabled &&
    Object.hasOwn(D.worship, d.worship) &&
    Object.hasOwn(D.enhancement, d.enhancement) &&
    [d.founder, d.follower, d.worship, d.enhancement].every((k) =>
      free(g, i, k),
    )
  );
}
function establish(g: Game, i: number, c: City, d: Doctrine, id: string) {
  const n = g.nations[i],
    s = g.spirit;
  n.religion = d.name;
  n.symbol = d.symbol;
  n.beliefs = [
    ...n.beliefs.filter((k) => k.startsWith("N")),
    d.founder,
    d.follower,
  ];
  s.faiths[i] = { ...d, holy: c.at, turn: g.turn, prophet: id, reformed: 0 };
  if (s.rules.state) s.state[i] = i;
  community(g, c).shrine = i;
  for (let k = 0; k < Math.floor(c.pop / 2) + 1; k++) convert(c, i);
  community(g, c).local = local(g, c);
  metric(s, "founded");
  if (!i || known(g, g.nations[0].factionId, n.factionId))
    g.log.push(g.turn + " / " + d.name + " founded in " + c.name);
}
export function foundFaith(
  w: World,
  g: Game,
  b: Book,
  i: number,
  at: number,
  d: Doctrine,
  preferred?: string,
) {
  const n = g.nations[i],
    s = g.spirit,
    x = prophet(g, i, preferred),
    c = n.cities.find((c) => c.at === at);
  if (
    !x ||
    !c ||
    !destinations(g, b, i, x.id).some(
      (t) =>
        t.c === c && n.units.some((u) => u.person === x.id && u.at === t.j),
    ) ||
    !opportunity(g, i) ||
    !valid(g, b, i, d) ||
    g.winner
  )
    return false;
  d = doctrine.parse(d);
  const history = D.identities.some(
    (k) => k.toLowerCase() === d.name.toLowerCase(),
  );
  if (
    (s.rules.identities === "Historical" && !history) ||
    (s.rules.identities === "Custom" && history) ||
    Object.values(s.faiths).some(
      (f) => f.name.toLowerCase() === d.name.toLowerCase() || f.holy === at,
    )
  )
    return false;
  if (!identityFree(g, d.name) || !w.tiles[at] || g.heritage.works[x.id + "-1"])
    return false;
  const a = g.heritage.hall[x.id];
  n.units.splice(
    n.units.findIndex((u) => u.person === x.id),
    1,
  );
  a.left--;
  a.history.push(g.turn + " / " + c.name + " / " + d.name);
  metric(g.heritage, "activated");
  if (s.rules.heritage)
    g.heritage.works[x.id + "-1"] = {
      title: d.name + " / Founding manuscript",
      origin: i,
      owner: i,
      era: x.era,
      creator: x.id,
      turn: g.turn,
      role: "Prophet",
      history: [g.turn + " / " + c.name],
    };
  // A practice roster may contain alternate founders sharing one reservation.
  for (const u of [...n.units])
    if (u.person && prophet(g, i, u.person)) {
      const entry = g.heritage.hall[u.person];
      entry.left = 0;
      entry.history.push(
        g.turn + " / Retired after " + x.name + " founded " + d.name,
      );
      n.units.splice(n.units.indexOf(u), 1);
    }
  establish(g, i, c, d, x.id);
  return true;
}
export function reform(g: Game, b: Book, i: number, d: Doctrine) {
  const n = g.nations[i],
    f = g.spirit.faiths[i];
  if (
    g.winner ||
    !enabled(g) ||
    !g.spirit.rules.reform ||
    !f ||
    !n.known.includes("R8") ||
    (n.points.Faith || 0) < D.reformCost ||
    (f.reformed && g.turn - f.reformed < 20) ||
    !valid(g, b, i, d) ||
    (d.follower === f.follower &&
      d.enhancement === f.enhancement &&
      d.worship === f.worship)
  )
    return false;
  n.points.Faith -= D.reformCost;
  n.beliefs = n.beliefs.map((id) => (id === f.follower ? d.follower : id));
  Object.assign(f, {
    follower: d.follower,
    worship: d.worship,
    enhancement: d.enhancement,
    reformed: g.turn,
  });
  metric(g.spirit, "reforms");
  return true;
}
export function alignment(g: Game, n: Nation, c: City) {
  const i = g.nations.indexOf(n),
    s = g.spirit,
    k = majority(c);
  if (!enabled(g)) return;
  if (s.rules.state && s.state[i] !== undefined && s.faiths[s.state[i]])
    return s.state[i];
  if (s.faiths[k]) return k;
  if (s.faiths[i]) return i;
}
export function adopt(g: Game, i: number, k: number) {
  const n = g.nations[i],
    s = g.spirit;
  if (
    !enabled(g) ||
    !s.rules.state ||
    g.winner ||
    g.turn < (s.cooldown[i] || 0) ||
    (k !== -1 &&
      (!s.faiths[k] || (i !== k && !n.cities.some((c) => c.followers[k] > 0))))
  )
    return false;
  if (k === -1) delete s.state[i];
  else s.state[i] = k;
  s.cooldown[i] = g.turn + 10;
  return true;
}
export function preservation(g: Game, n: Nation, c?: City) {
  if (!c || !g.spirit.rules.heritage || g.heritage.works["manuscript" + c.at])
    return "";
  const remaining = relics.filter(
    (r) => !Object.values(g.heritage.works).some((x) => x.title === r.title),
  );
  return (
    (remaining.find((r) => r.tradition === n.religion) ?? remaining[0])
      ?.title ?? c.name + " / Collected teachings"
  );
}
export function ritual(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  action: string,
) {
  if (
    !enabled(g) ||
    g.winner ||
    !n.units.includes(u) ||
    !u.mp ||
    !u.charges ||
    b.by[u.id]?.domain !== "Faith"
  )
    return false;
  const i = g.nations.indexOf(n),
    c = n.cities.find(
      (c) => getHexDistance(w, w.tiles[c.at], w.tiles[u.at]) <= 1,
    ),
    s = g.spirit,
    t = w.tiles[u.at];
  if (action === "Pray" && u.id === "U15") {
    const amount = D.prayer + (t.wonder || s.sacred[u.at] === i ? 6 : 0);
    n.points.Faith = (n.points.Faith || 0) + amount;
    metric(s, "prayers");
    metric(s, "faith", amount);
    if (c) community(g, c).local = Math.min(vacant(c), local(g, c) + 1);
  } else if (
    action === "Consecrate" &&
    u.id === "U15" &&
    s.sacred[u.at] === undefined &&
    n.cities.some((c) => territory(w, g, c).includes(u.at))
  ) {
    s.sacred[u.at] = i;
  } else if (c && u.alignment !== undefined && s.faiths[u.alignment]) {
    const a = community(g, c);
    if (
      action === "Guard" &&
      ["U16", "U21", "U81"].includes(u.id) &&
      a.ward < g.turn
    ) {
      a.ward = g.turn + (u.id === "U81" ? 11 : 7);
      if (u.id === "U21") convert(c, u.alignment);
    } else if (action === "Teach" && ["U19", "U82"].includes(u.id)) {
      const key = "manuscript" + c.at;
      if (u.id === "U82" && s.rules.heritage && !g.heritage.works[key]) {
        g.heritage.works[key] = {
          creator: "Academy #" + c.at,
          title: preservation(g, n, c),
          origin: i,
          owner: i,
          role: "Prophet",
          era: b.by.R5.era,
          turn: g.turn,
          history: [c.name + " / " + g.turn],
        };
        log(g, i, g.heritage.works[key].title + " preserved in Heritage");
      }
      n.points.Science = (n.points.Science || 0) + 25;
      n.points.Culture = (n.points.Culture || 0) + 15;
    } else if (action === "Revival" && u.id === "U20") {
      for (const city of n.cities)
        if (getHexDistance(w, w.tiles[c.at], w.tiles[city.at]) <= 4)
          convert(city, u.alignment);
    } else return false;
  } else return false;
  u.xp += 3;
  u.mp = 0;
  spendCharge(n, u);
  metric(s, "rituals");
  log(g, i, action + " / " + b.by[u.id].name);
  return true;
}
export function feast(g: Game, i: number, c: City) {
  const n = g.nations[i];
  if (
    !enabled(g) ||
    g.winner ||
    !n.cities.includes(c) ||
    (n.points.Faith || 0) < D.festivalCost ||
    community(g, c).festival >= g.turn
  )
    return false;
  community(g, c).festival = g.turn + 5;
  n.points.Faith -= D.festivalCost;
  return true;
}

export function spiritIncome(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  c: City,
  land: number[],
  add: (label: string, key: string, value: number) => void,
) {
  if (!enabled(g)) return;
  const s = g.spirit,
    i = g.nations.indexOf(n),
    m = majority(c),
    f = s.faiths[m],
    a = s.cities[c.at],
    policy = s.policies[i] || "Tolerance";
  const office = ministry(g, b, n, c);
  const district = office.district ? c.sites.D5 : undefined;
  if (district !== undefined)
    add(
      "Sacred surroundings",
      "Faith",
      getNeighbors(w, w.tiles[district]).filter(
        (j) =>
          w.tiles[j].wonder || peak(w.tiles[j]) || s.sacred[j] !== undefined,
      ).length,
    );
  add(
    "Sacred ground",
    "Faith",
    land.filter((j) => s.sacred[j] !== undefined).length * 2,
  );
  if (n.minor?.school === "Religious") add("Religious community", "Faith", 3);
  if (pantheon(n))
    add("Local traditions", "Faith", 1 + Math.min(2, local(g, c)));
  if (a?.festival >= g.turn) {
    add("Religious festival", "Happiness", 2);
    add("Religious festival", "Culture", 3);
    add("Religious festival", "Tourism", 3);
  }
  if (a?.tension) add("Religious tension", "Happiness", -a.tension);
  if (a?.pilgrims) {
    add("Pilgrims", "Gold", a.pilgrims);
    add("Pilgrims", "Tourism", 2 * a.pilgrims);
  }
  if (policy === "Secular") add("Public education", "Science", 2);
  if (
    policy === "Tolerance" &&
    Object.values(c.followers).filter((v) => v > 0).length > 1
  )
    add("Coexistence", "Culture", 2);
  if (m === s.state[i] && policy === "Orthodoxy")
    add("State support", "Faith", 3);
  if (office.temple) add("Temple services", "Culture", R.templeCulture);
  if (office.temple && office.priests)
    add("Clergy services", "Happiness", R.serviceHappiness);
  if (office.minority && policy === "Tolerance")
    add("Minority worship", "Faith", R.minorityFaith);
  if (office.heritage) {
    add("Sacred heritage", "Culture", R.heritageCulture);
    add("Sacred heritage", "Tourism", R.heritageTourism);
  }
  if (!f) return;
  if (f.holy === c.at) {
    add("Holy City", "Faith", 4);
    add("Holy City", "Tourism", 5);
  }
  if (f.enhancement === "Open sanctuaries") add(f.enhancement, "Tourism", 3);
  if (f.enhancement === "Devotional service") add(f.enhancement, "Faith", 3);
  if (office.active) {
    const key = D.worship[f.worship as keyof typeof D.worship].split(" ")[1];
    add(f.worship, key, R.beliefYield);
  }
}
export function religiousGoal(g: Game, b: Book, i: number) {
  const s = g.spirit,
    n = g.nations[i],
    rows = g.nations.flatMap((o, j) => {
      if (o.minor || !o.cities.length) return [];
      const total = o.cities.reduce((a, c) => a + c.pop, 0),
        count = o.cities.reduce((a, c) => a + (c.followers[i] || 0), 0),
        visible = i === j || known(g, n.factionId, o.factionId);
      return [
        { j, total, count, visible, majority: visible && count > total / 2 },
      ];
    });
  const turns = Math.max(
      1,
      Math.round(s.rules.stability * b.balance.speeds[g.speed][0]),
    ),
    streak = s.streak[i] || 0;
  const ready =
    enabled(g) &&
    s.rules.victory &&
    !!s.faiths[i] &&
    !n.minor &&
    !!n.cities.length &&
    n.known.includes("R7") &&
    rows.length > 1 &&
    rows.every((r) => r.majority);
  return {
    rows,
    turns,
    streak,
    ready,
    converted: rows.filter((x) => x.majority).length,
  };
}
export function retention(g: Game, c: City, i: number) {
  const s = g.spirit,
    m = majority(c),
    a = s.cities[c.at];
  return (
    (a?.ward >= g.turn ? 10 : 0) +
    (s.faiths[m]?.enhancement === "Living tradition" ? 4 : 0) +
    (s.policies[i] === "Secular" ? 3 : 0) +
    Number(c.built.includes("D5") && !broken(g, c.sites.D5, "D5")) * 2 +
    Number(g.nations[i].cards.includes("P13")) * 4 +
    local(g, c)
  );
}
export function resolveReligion(w: World, g: Game, b: Book, pilot = false) {
  const s = g.spirit;
  if (!enabled(g) || s.processed >= g.turn) return;
  s.processed = g.turn;
  const cities = g.nations.flatMap((n, i) =>
    n.cities.map((c) => ({ c, i, m: majority(c), a: community(g, c) })),
  );
  const faiths = Object.entries(s.faiths);
  const links = new Map<string, number>();
  for (const route of g.commerce.journeys)
    if (earning(g, b, route)) {
      links.set(route.origin + "-" + route.end, 1);
      links.set(route.end + "-" + route.origin, 1);
    }
  const relations = g.nations.map((n, i) =>
    g.nations.map((o, j) => {
      if (i === j) return 1;
      if (n.war.includes(j)) return 0;
      if (!known(g, n.factionId, o.factionId)) return 0;
      const access = sharedAccess(g, n.factionId, o.factionId);
      return access?.peace
        ? access.religiousTolerance
          ? 1.6
          : access.openBorders
            ? 1.2
            : 1
        : 0;
    }),
  );
  for (const { c, i, a, m } of cities) {
    a.pressure = {};
    a.pilgrims = 0;
    a.outgoing = 0;
    a.local = local(g, c);
    const add = (k: number, v: number) => {
      if (s.faiths[k] && v > 0) a.pressure[k] = (a.pressure[k] || 0) + v;
    };
    for (const [key, f] of faiths) if (c.at === f.holy) add(+key, 10);
    if (s.rules.state && s.policies[i] !== "Secular")
      add(s.state[i], s.policies[i] === "Orthodoxy" ? 4 : 1);
    add(m, ministry(g, b, g.nations[i], c).pressure);
    if (a.festival >= g.turn) add(m, 4);
    if (g.nations[i].minor?.school === "Religious") add(m, 3);
    if (m >= 0) add(m, 1);
  }
  for (const { c, i, m, a } of cities) {
    const f = s.faiths[m];
    if (!f) continue;
    const office = ministry(g, b, g.nations[i], c);
    const power =
      (f.holy === c.at ? 3 : 1) +
      office.pressure +
      Number(g.nations[i].known.includes("R7")) +
      Number(g.nations[i].known.includes("R10")) +
      Number(g.nations[i].profile.primary === "religion") +
      Number(
        c.built.some(
          (id) =>
            b.by[id]?.kind === "Wonder" &&
            online(g, b, c, id) &&
            b.by[id].mods.some((x) => x.key === "Faith"),
        ),
      );
    for (const { c: target, i: j, a: dest } of cities) {
      if (c === target || !relations[i][j]) continue;
      const trade = links.has(c.at + "-" + target.at);
      const distance = getHexDistance(w, w.tiles[c.at], w.tiles[target.at]);
      const nearby = distance <= D.radius;
      if (!nearby && !trade) continue;
      if (
        trade &&
        s.rules.pilgrimage &&
        a.pilgrims < R.pilgrimCap &&
        (f.holy === c.at ||
          office.active ||
          office.heritage ||
          c.built.some(
            (k) =>
              b.by[k]?.kind === "Wonder" &&
              online(g, b, c, k) &&
              b.by[k].mods.some((x) => x.key === "Faith"),
          ))
      ) {
        a.pilgrims++;
        metric(s, "pilgrimages");
      }
      const weight =
        (nearby ? (D.radius + 1 - distance) / D.radius : 0) +
        (trade ? R.tradeWeight : 0);
      const pressure =
        weight *
        power *
        relations[i][j] *
        (f.enhancement === "Itinerant teachers" ? 1.35 : 1);
      a.outgoing += pressure;
      dest.pressure[m] = (dest.pressure[m] || 0) + pressure;
      if (trade) metric(s, "routePressure", pressure);
    }
  }
  for (const { c, i, m, a } of cities) {
    const n = g.nations[i];
    const ranked = Object.keys(a.pressure)
      .map(Number)
      .sort(
        (x, y) =>
          a.pressure[y] - a.pressure[x] ||
          Number(y === m) - Number(x === m) ||
          x - y,
      );
    const k = ranked[0];
    a.tension =
      s.rules.mode === "Advanced" &&
      s.policies[i] === "Orthodoxy" &&
      m !== s.state[i] &&
      ranked.length > 1
        ? 2
        : 0;
    if (k === undefined) continue;
    const resist = s.rules.mode === "Simplified" ? 0 : retention(g, c, i);
    const net =
      a.pressure[k] -
      (a.pressure[ranked[1]] || 0) * 0.6 -
      (k === m ? 0 : resist * 0.45);
    for (const id in a.carry)
      if (+id !== k) a.carry[id] = Math.max(0, a.carry[id] - 2);
    if ((c.followers[k] || 0) >= c.pop) {
      a.carry[k] = 0;
      continue;
    }
    const threshold =
      D.conversionCost *
      b.balance.speeds[g.speed][0] *
      (s.rules.mode === "Simplified" ? 0.6 : 1);
    a.carry[k] = Math.max(
      0,
      (a.carry[k] || 0) +
        net * { Slow: 0.6, Standard: 1, Fast: 1.6 }[s.rules.spread],
    );
    if (a.carry[k] >= threshold) {
      convert(c, k);
      a.local = local(g, c);
      a.carry[k] = Math.min(threshold, a.carry[k] - threshold);
      metric(s, "conversions");
      if (majority(c) !== m)
        log(
          g,
          i,
          c.name + " / " + (s.faiths[majority(c)]?.name || "No majority"),
        );
    }
    if (
      (i || pilot) &&
      m !== k &&
      s.state[i] !== undefined &&
      s.state[i] !== k &&
      n.points.Faith > 100 &&
      a.ward < g.turn
    ) {
      a.ward = g.turn + 4;
      n.points.Faith -= 20;
      metric(s, "defenses");
    }
  }
  for (const [i, n] of g.nations.entries()) {
    if (n.minor) continue;
    const r = religiousGoal(g, b, i);
    s.streak[i] = r.ready ? r.streak + 1 : 0;
    if (s.streak[i] === r.turns && !s.metrics.victory)
      s.metrics.victory = g.turn;
  }
}

export function spiritualPlan(
  w: World,
  g: Game,
  b: Book,
  i: number,
  pilot = false,
) {
  const n = g.nations[i],
    s = g.spirit;
  if (!enabled(g) || !n.cities.length || n.minor) return;
  const auto = (key: string) =>
    i || pilot || (s.rules.automation && s.auto.includes(key));
  if (n.known.includes("R1") && !s.awakened.includes(i)) {
    s.awakened.push(i);
    if (
      !n.units.some((u) => u.id === "U15") &&
      !s.faiths[i] &&
      b.by.U15 &&
      !b.by.U15.disabled
    ) {
      n.units.push(unit("U15", n.cities[0].at, b));
      log(g, i, "Shaman ready / Pray for Faith or consecrate a tile");
    }
  }
  if (
    auto("Pantheon") &&
    !pantheon(n) &&
    s.rules.pantheons &&
    n.known.includes("R2")
  ) {
    if ((n.points.Faith || 0) < D.pantheonCost) return;
    const land = territory(w, g, n.cities[0]).map((j) => w.tiles[j]);
    const wanted =
      n.profile.primary === "culture"
        ? "N14"
        : n.profile.primary === "science"
          ? "N11"
          : land.some(water)
            ? "N4"
            : land.some((t) => t.terrain === "Desert")
              ? "N6"
              : n.profile.primary === "religion"
                ? "N2"
                : "N19";
    const id =
      b.items.find(
        (x) =>
          x.kind === "Pantheon" &&
          !x.disabled &&
          x.id === wanted &&
          free(g, i, x.id),
      ) ??
      b.items.find(
        (x) => x.kind === "Pantheon" && !x.disabled && free(g, i, x.id),
      );
    if (id) dedicate(g, b, i, id.id);
  }
  if (auto("Found") && prophet(g, i) && opportunity(g, i)) {
    const x = prophet(g, i)!;
    const c = destinations(g, b, i, x.id).find((t) =>
      n.units.some((u) => u.person === x.id && u.at === t.j),
    )?.c;
    if (c) foundFaith(w, g, b, i, c.at, suggested(g, b, i));
  }
  if (!i && !pilot) return;
  const rival = Object.keys(s.faiths)
    .map(Number)
    .find((k) => k !== i && n.cities.some((c) => majority(c) === k));
  if (s.faiths[i]) {
    const challenge = Object.keys(s.faiths)
      .map(Number)
      .some((k) => k !== i && s.streak[k] > 0);
    s.policies[i] =
      challenge || rival !== undefined || n.profile.primary === "religion"
        ? "Orthodoxy"
        : "Tolerance";
    if ((n.points.Faith || 0) > 500 && g.turn % 20 === i)
      feast(g, i, n.cities[0]);
  } else if (rival !== undefined && s.state[i] === undefined)
    adopt(g, i, rival);
}
export function seedSpirit(w: World, g: Game, b: Book) {
  const spec = w.religionSetup;
  if (!spec) return;
  const s = g.spirit;
  s.sacred = { ...spec.sacred };
  for (const [i, row] of spec.players.entries()) {
    const n = g.nations[i];
    if (!n) throw Error("Unknown religious founder");
    const c = n.cities[0];
    n.points.Faith = row.faith;
    if (row.pantheon) {
      if (b.by[row.pantheon]?.kind !== "Pantheon" || !free(g, i, row.pantheon))
        throw Error("Invalid pantheon");
      n.beliefs.push(row.pantheon);
    }
    if (row.religion) {
      if (
        !valid(g, b, i, row.religion) ||
        Object.keys(s.faiths).length >= limit(g)
      )
        throw Error("Invalid religion");
      establish(g, i, c, row.religion, "Scenario");
      n.known = [...new Set([...n.known, "R1", "R2", "R3"])];
      n.queue = n.queue.filter((k) => !n.known.includes(k));
    }
    for (const id of row.buildings) {
      if (
        !b.by[id] ||
        c.built.includes(id) ||
        (id !== "D5" && b.by[id].district !== "Religious District")
      )
        throw Error("Invalid religious building");
      if (id === "D5") {
        const x = choices(w, g, c, b.by[id], b)[0];
        if (!x) throw Error("No religious district site");
        c.sites[id] = x.j;
      }
      c.built.push(id);
    }
    if (row.state !== undefined) s.state[i] = row.state;
    if (Object.keys(row.followers).length) c.followers = { ...row.followers };
    remember(g, b, n, c, true);
    community(g, c).local = row.local;
    community(g, c).carry = { ...row.pressure };
    for (const x of row.units) {
      if (
        b.by[x.unit]?.domain !== "Faith" ||
        (x.unit !== "U15" && x.alignment === undefined)
      )
        throw Error("Invalid clergy");
      n.units.push({ ...unit(x.unit, c.at, b), alignment: x.alignment });
    }
  }
  validateSpirit(w, g, b);
}
export function validateSpirit(w: World, g: Game, b: Book, legacy = false) {
  const s = g.spirit;
  if (legacy)
    for (const [i, n] of g.nations.entries()) {
      if (!n.minor && n.known.includes("R3") && n.cities.length) {
        const d = suggested(g, b, i);
        s.faiths[i] = {
          ...d,
          name: n.religion || n.name,
          symbol: n.symbol || "*",
          founder: n.beliefs.find((k) => k.startsWith("F")) || d.founder,
          follower: n.beliefs.find((k) => k.startsWith("L")) || d.follower,
          prophet: "Legacy",
          holy: n.cities[0].at,
          turn: 0,
          reformed: 0,
        };
        s.state[i] = i;
        s.awakened.push(i);
      }
    }
  const names = new Set<string>(),
    holy = new Set<number>();
  for (const [key, f] of Object.entries(s.faiths)) {
    const n = g.nations[+key];
    if (
      !n ||
      n.minor ||
      !w.tiles[f.holy] ||
      holy.has(f.holy) ||
      !valid(g, b, +key, f) ||
      (names.has(f.name.toLowerCase()) && f.prophet !== "Legacy")
    )
      throw Error("Invalid religion registry");
    names.add(f.name.toLowerCase());
    holy.add(f.holy);
  }
  for (const [i, n] of g.nations.entries()) {
    for (const u of n.units)
      if (b.by[u.id].domain === "Faith" && u.id !== "U15") {
        if (u.alignment === undefined) u.alignment = s.state[i] ?? i;
        if (
          !g.nations[u.alignment] ||
          (!s.faiths[u.alignment] && u.alignment !== i)
        )
          throw Error("Unknown affiliation");
      }
    for (const c of n.cities) {
      if (
        vacant(c) < 0 ||
        Object.keys(c.followers).some(
          (k) => !g.nations[+k] || !Number.isInteger(c.followers[k]),
        )
      )
        throw Error("Invalid demographics");
      if (s.cities[c.at]) s.cities[c.at].local = local(g, c);
    }
  }
  if (
    !g.nations[s.focus] ||
    Object.entries(s.cities).some(
      ([k, a]) =>
        !w.tiles[+k] ||
        (a.shrine !== undefined && !s.faiths[a.shrine]) ||
        Object.keys(a.carry).some((id) => !g.nations[+id]),
    ) ||
    s.processed > g.turn ||
    Object.entries(s.state).some(([k, v]) => !g.nations[+k] || !s.faiths[v]) ||
    Object.entries(s.sacred).some(([k, v]) => !w.tiles[+k] || !g.nations[v])
  )
    throw Error("Invalid spiritual scenario");
}
