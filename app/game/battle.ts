import { civilian, detain } from "./captives";
import {
  members,
  commandMods,
  formationLoss,
  leadership,
  commander,
  commandRules,
} from "./formations";
import { cavalryGround } from "./cavalry";
import {
  cavalry,
  branch,
  mountedAttack,
  withdrawal,
  difficult,
} from "./cavalry";
import { intercept } from "./tradeJourneys";
import { siegeDamage } from "./condition";
import damageRules from "../../public/rules/damage.json";
import F from "../../public/locales/en/faithUnits.json";
import { territory } from "./engine";
import { agreements, relation, interaction, deactivate } from "./diplomacy";
import {
  restricted,
  fires,
  keep,
  attackClass,
  defenseClass,
  type Encounter,
} from "./classes";
import {
  movement,
  bonus,
  walls,
  riverRoute,
  terrain,
  type Stance,
} from "./tactics";
import { World, water, peak } from "../engine/model";
import { getTilesInRadius, getHexDistance, getNeighbors } from "../engine/hex";
import type { City, Game, Nation, Unit } from "./engine";
import type { Book, Def } from "./rules";
import cfg from "../../public/rules/cities.json";
import { award } from "./rewards";
import config from "../../public/rules/combat.json";
import { say } from "./text";
export const military = (d: Def) =>
  !!d.str && ["Land", "Sea", "Air"].includes(d.domain || "");
export function posture(
  w: World,
  g: Game,
  b: Book,
  u: Unit,
  stance: Exclude<Stance, "ready">,
) {
  if (g.winner || u.mp <= 0 || !military(b.by[u.id])) return false;
  if (
    stance === "resting"
      ? u.hp >= 100
      : b.by[u.id].domain !== "Land" ||
        water(w.tiles[u.at]) ||
        u.stance === "fortified"
  )
    return false;
  const owner = g.nations.find((n) => n.units.includes(u));
  for (const x of owner ? members(owner, u) : [u]) {
    x.stance = stance;
    x.mp = 0;
  }
  return true;
}
export function passable(w: World, n: Nation, d: Def, j: number) {
  const t = w.tiles[j];
  return (
    !!t &&
    !restricted(d, t) &&
    (d.domain === "Air" ||
      (!peak(t) &&
        (d.domain === "Sea" ? water(t) : !water(t) || n.known.includes("T13"))))
  );
}
export function openStep(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
): boolean {
  if (u.group)
    return members(n, u).every(
      (x) =>
        x.mp > 0 &&
        openStep(w, g, b, n, { ...x, at: u.at, mp: u.mp, group: 0 }, j),
    );
  const faith = b.by[u.id].domain === "Faith";
  return (
    !u.caravan &&
    u.mp > 0 &&
    getHexDistance(w, w.tiles[u.at], w.tiles[j]) === 1 &&
    passable(w, n, b.by[u.id], j) &&
    (!u.struck || movement(w, g, b, u, j).cost <= u.mp + 1e-8) &&
    !g.nations.some((o) => {
      if (faith || o === n || !o.cities.length) return false;
      const r = relation(g, n.factionId, o.factionId);
      if (
        !r ||
        r.state === "war" ||
        r.state === "closed" ||
        !o.cities.some(
          (c) =>
            getHexDistance(w, w.tiles[c.at], w.tiles[j]) <= 3 &&
            territory(w, g, c).includes(j),
        )
      )
        return false;
      const treaties = agreements(g, r.a, r.b),
        soldier = military(b.by[u.id]);
      if (
        treaties.some(
          (t) =>
            ["access", "alliance"].includes(t.kind) ||
            (!soldier && t.kind === "openBorders"),
        )
      )
        return false;
      return !o.cities.some(
        (c) =>
          getHexDistance(w, w.tiles[c.at], w.tiles[u.at]) <= 3 &&
          territory(w, g, c).includes(u.at),
      );
    }) &&
    !g.nations.some(
      (o) =>
        o !== n &&
        (o.units.some(
          (x) => x.at === j && (b.by[x.id].domain === "Faith") === faith,
        ) ||
          o.cities.some((c) => c.at === j)),
    )
  );
}

const factor = (mods: ReturnType<typeof terrain>) =>
  Math.max(0.1, 1 + mods.reduce((sum, m) => sum + m.value, 0) / 100);
export function attackStrength(
  w: World,
  d: Def,
  u: Unit,
  specialty: "assault" | "field",
  j?: number,
  ctx?: Encounter,
) {
  const attackMods = attackClass(
    d,
    j != null &&
      cavalryGround(d.id, w.tiles[j]) < cavalryGround(d.id, w.tiles[u.at])
      ? w.tiles[j]
      : w.tiles[u.at],
    specialty === "assault",
    ctx,
  );
  if (u.xp > 0)
    attackMods.push({
      name: say("training"),
      value:
        Math.round(((Math.min(100, u.xp) * 100) / config.training) * 10) / 10,
    });

  if (bonus(u, specialty))
    attackMods.push({ name: say(specialty), value: bonus(u, specialty) });

  if (j != null) {
    const tile = w.tiles[j],
      distance = getHexDistance(w, w.tiles[u.at], tile);
    if (d.domain === "Land") {
      if (!fires(d) && distance === 1 && riverRoute(w, u.at, j) === "crossing")
        attackMods.push({ name: say("crossing"), value: -config.crossing });
      if (w.tiles[u.at].relief === "Hills" && tile.relief !== "Hills")
        attackMods.push({ name: say("downhill"), value: config.highGround });
    }
  }
  const base = d.ranged || d.str || 1,
    health = 0.5 + u.hp / 200;
  return {
    base,
    health,
    power: base * health * factor(attackMods),
    attackMods,
  };
}
export function defenseStrength(
  w: World,
  b: Book,
  j: number,
  defender?: Unit,
  city?: City,
  attacker?: Def,
) {
  const fort = walls(city?.built ?? []),
    defenseMods =
      defender && b.by[defender.id].domain === "Air" ? [] : terrain(w.tiles[j]);
  if (defender)
    defenseMods.push(...defenseClass(b.by[defender.id], w.tiles[j], attacker));
  if (defender && bonus(defender, "guard"))
    defenseMods.push({ name: say("guard"), value: bonus(defender, "guard") });
  if (defender?.stance === "fortified")
    defenseMods.push({ name: say("fortified"), value: config.fortify });

  const base = defender
    ? military(b.by[defender.id])
      ? b.by[defender.id].str!
      : config.civil
    : config.city + (city?.pop || 1);
  return {
    base,
    fort,
    defenseMods,
    resistance: (base + fort) * factor(defenseMods),
  };
}
// Faith occupies a separate layer. Military suppression is an explicit order.
export function condemnTarget(g: Game, b: Book, n: Nation, u: Unit) {
  if (
    g.winner ||
    u.group ||
    u.struck ||
    u.mp <= 0 ||
    !military(b.by[u.id]) ||
    b.by[u.id].domain === "Air" ||
    !n.units.includes(u)
  )
    return;
  for (const i of n.war) {
    const enemy = g.nations[i];
    if (!enemy?.cities.length || enemy === n) continue;
    const rival = enemy.units.find(
      (x) => x.at === u.at && b.by[x.id].domain === "Faith",
    );
    if (rival) return { enemy, rival };
  }
}
export function condemn(g: Game, b: Book, n: Nation, u: Unit) {
  const target = condemnTarget(g, b, n, u);
  if (!target) return false;
  const { enemy, rival } = target;
  enemy.units.splice(enemy.units.indexOf(rival), 1);
  u.mp = 0;
  u.stance = "ready";
  interaction(g, n, enemy, "civilian", u.at, {
    unit: u.id,
    target: b.by[rival.id].name,
    action: F.condemn,
  });
  if (n === g.nations[0] || enemy === g.nations[0])
    g.log.push(
      n.name +
        " / " +
        F.condemn +
        " / " +
        enemy.name +
        " / " +
        b.by[rival.id].name,
    );
  return true;
}
export function firstDefender(b: Book, stack: Unit[]) {
  return stack
    .filter((x) => military(b.by[x.id]))
    .sort((a, c) => (b.by[c.id].str || 0) - (b.by[a.id].str || 0))[0];
}
export function preview(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
) {
  const d = b.by[u.id],
    tile = w.tiles[j];
  if (
    u.struck ||
    (u.group && members(n, u).some((x) => x.struck || x.mp <= 0)) ||
    (branch(u.id) === "mobile" && u.mp < cavalry.shotCost) ||
    !tile ||
    !military(d) ||
    u.mp <= 0 ||
    g.winner ||
    !n.seen.includes(j)
  )
    return;
  const distance = getHexDistance(w, w.tiles[u.at], tile);
  if (distance < 1 || distance > (d.range || 1)) return;
  if (!fires(d) && restricted(d, tile)) return;
  const enemy = g.nations.find(
    (o, i) =>
      o.cities.length &&
      n.war.includes(i) &&
      (o.units.some((x) => x.at === j && b.by[x.id].domain !== "Faith") ||
        o.cities.some((x) => x.at === j)),
  );
  if (!enemy) return;
  const stack = enemy.units.filter(
    (x) => x.at === j && b.by[x.id].domain !== "Faith",
  );
  const city = enemy.cities.find((x) => x.at === j);
  const defender =
    firstDefender(b, stack) ??
    (city ? undefined : (stack.find((x) => !civilian(b, x)) ?? stack[0]));
  const captives = stack.filter((x) => civilian(b, x));
  const seize = !!defender && civilian(b, defender);
  if (
    seize &&
    (distance !== 1 ||
      d.domain === "Air" ||
      !n.units.includes(u) ||
      !members(n, u).every((x) => passable(w, n, b.by[x.id], j)))
  )
    return;
  const target = defender || city;
  if (!target) return;
  const hp = target.hp ?? 100,
    armed = defender && military(b.by[defender.id]);
  const { base, health, attackMods } = attackStrength(
    w,
    d,
    u,
    city ? "assault" : "field",
    j,
    {
      keep: keep(n, u.at),
      protected: keep(enemy, j),
      target: defender,
      opponent: defender ? b.by[defender.id] : undefined,
    },
  );
  if (branch(d.id)) {
    const support = n.units.some(
      (v) =>
        v !== u &&
        v.at !== u.at &&
        v.hp > 0 &&
        military(b.by[v.id]) &&
        b.by[v.id].domain === "Land" &&
        getHexDistance(w, w.tiles[v.at], tile) === 1,
    );
    const extra = mountedAttack(
      d,
      u,
      w.tiles[u.at],
      tile,
      !!city,
      riverRoute(w, u.at, j) === "crossing",
      keep(enemy, j),
      support,
      defender,
      defender ? b.by[defender.id] : undefined,
    );
    attackMods.push(...extra);
  }
  attackMods.push(...commandMods(w, n, u, b, j, true, !!city));
  const power = base * health * factor(attackMods);
  const {
    fort,
    defenseMods,
    base: defBase,
  } = defenseStrength(w, b, j, defender, city, d);
  if (defender)
    defenseMods.push(...commandMods(w, enemy, defender, b, j, false, !!city));
  const resistance = (defBase + fort) * factor(defenseMods);
  const damage = Math.min(
    hp,
    Math.max(1, Math.round(config.hit * Math.sqrt(power / resistance))),
  );
  const counter =
    fires(d) || distance > 1 || (defender && !armed)
      ? 0
      : Math.min(
          u.hp,
          Math.max(
            1,
            Math.round(config.counter * Math.sqrt(resistance / power)),
          ),
        );
  const occupy =
    !!city &&
    !defender &&
    !fires(d) &&
    distance === 1 &&
    d.domain === "Land" &&
    members(n, u).every((x) => passable(w, n, b.by[x.id], j));
  const capture = occupy && u.hp > counter;
  return {
    enemy,
    defender,
    city,
    hp,
    fort,
    power,
    resistance,
    defenseMods,
    attackMods,
    counter,
    seize,
    captives,
    retreat: seize || u.group ? 0 : withdrawal(u),
    damage: seize
      ? 0
      : !defender && !capture
        ? Math.min(damage, hp - 1)
        : damage,
    name: defender ? b.by[defender.id].name : city!.name,
    occupy,
    capture,
  };
}
export function fight(
  w: World,
  g: Game,
  b: Book,
  n: Nation,
  u: Unit,
  j: number,
  occupy = false,
) {
  const p = preview(w, g, b, n, u, j);
  if (!p || (occupy && !p.occupy)) return false;
  if (occupy) {
    p.damage = 0;
    p.counter = 0;
  }
  const { enemy, defender, city, damage, counter, hp } = p;
  for (const x of members(n, u)) {
    x.mp = p.retreat;
    x.stance = "ready";
  }
  const chief = commander(n, u),
    guard = defender && commander(enemy, defender);
  if (
    !occupy &&
    damage > 0 &&
    (city || (defender && military(b.by[defender.id])))
  ) {
    if (chief) chief.xp += 2;
    if (guard) guard.xp += 1;
    const army = n.armies[u.group],
      rival = defender && enemy.armies[defender.group];
    if (army && damage >= hp)
      army.morale = Math.min(100, army.morale + commandRules.win);
    if (rival && damage >= 25)
      rival.morale = Math.max(
        0,
        rival.morale - (guard?.training === "Defensive" ? 3 : 6),
      );
  }
  u.mp = p.retreat;
  u.struck = p.retreat > 0;
  u.hp -= counter;
  if (!occupy && damage > 0 && (!defender || military(b.by[defender.id])))
    u.xp += config.attackXP + Number(n.cards.includes("P16"));
  if (defender && defender.hp > damage && military(b.by[defender.id]))
    defender.xp += config.defenseXP + Number(enemy.cards.includes("P16"));
  let outcome = "";
  if (p.seize) {
    for (const x of members(n, u)) x.at = j;
    const count = detain(w, g, b, n, enemy, j);
    outcome = "Captured " + count + " civilian" + (count === 1 ? "" : "s");
  } else if (defender) {
    defender.hp -= damage;
    if (defender.hp <= 0) {
      if (defender.caravan) intercept(g, defender, g.nations.indexOf(n));
      leadership(n, u, b, defender);
      formationLoss(enemy, defender);
      enemy.units.splice(enemy.units.indexOf(defender), 1);
      outcome = say("defeated", { name: p.name });
    }
  } else if (city) {
    city.hp = hp - damage;
    if (!occupy) siegeDamage(g, b, city, hp);
    if (occupy || city.hp <= 0) {
      city.manual = [];
      city.pins = [];
      city.locks = {};
      city.staff = {};
      city.specialists = 0;
      city.management = "Tiles";
      city.minimumFood = 0;
      city.focus = "";
      city.repair = "";
      city.occupation = damageRules.occupationTurns;
      city.plans = {};
      city.unrest = occupy ? cfg.occupation : cfg.siege;
      city.hp = config.occupation;
      city.queue = [];
      city.work = 0;
      enemy.cities.splice(enemy.cities.indexOf(city), 1);
      n.cities.push(city);
      if (!occupy && damage > 0) leadership(n, u, b, undefined, true);
      for (const x of members(n, u)) x.at = j;
      detain(w, g, b, n, enemy, j);
      for (const x of enemy.units)
        if (x.at === j || !enemy.cities.length) formationLoss(enemy, x);
      for (const x of enemy.units)
        if (x.caravan && (x.at === j || !enemy.cities.length))
          intercept(g, x, x.at === j ? g.nations.indexOf(n) : undefined);
      enemy.units = enemy.units.filter(
        (x) => x.at !== j && enemy.cities.length,
      );
      outcome =
        say("captured", { name: city.name }) +
        " " +
        award(g, b, n, enemy, city);
    }
  }
  if (u.hp <= 0) {
    if (defender) leadership(enemy, defender, b, u);
    formationLoss(n, u);
    n.units.splice(n.units.indexOf(u), 1);
    outcome += " " + say("defeated", { name: b.by[u.id].name });
  }
  const captured = city && n.cities.includes(city);
  interaction(
    g,
    n,
    enemy,
    captured
      ? "capture"
      : defender && !military(b.by[defender.id])
        ? "civilian"
        : "attack",
    j,
    { damage, counter, occupy, unit: u.id, target: p.name },
  );
  if (enemy.minor) {
    const m = enemy.minor;
    m.progress = Math.max(0, m.progress - 2);
    if (defender && defender.hp <= 0) m.losses++;
    if (captured && city) {
      m.history.push(g.turn + " / Conquered by " + n.name);
      m.protection = {};
      m.tribute = {};
      m.request = undefined;
      if (g.diplomacy.factions[enemy.factionId].stage < 2) {
        n.cities.splice(n.cities.indexOf(city), 1);
        m.history.push(g.turn + " / Camp destroyed");
        outcome = "Camp cleared / " + outcome;
      }
    }
  }
  if (!enemy.cities.length) deactivate(g, enemy.factionId, "eliminated");
  if (g.nations[0] === n || enemy === g.nations[0])
    g.log.push(
      say("result", {
        turn: g.turn,
        side: n.name,
        unit: b.by[u.id].name,
        target: p.name,
        damage,
        counter,
      }) +
        " " +
        outcome,
    );
  return true;
}
// Find the first accessible step toward a hostile settlement or visible army.
export function pursuit(w: World, g: Game, b: Book, n: Nation, u: Unit) {
  if (u.struck) return -1;
  if (fires(b.by[u.id])) {
    for (const j of getTilesInRadius(w, w.tiles[u.at], b.by[u.id].range || 1))
      if (preview(w, g, b, n, u, j)) return j;
  }
  const enemies = g.nations.filter(
    (o, i) => o.cities.length && n.war.includes(i),
  );
  const goals = new Set(
    enemies.flatMap((o) =>
      [
        ...o.cities.filter((x) => n.seen.includes(x.at)),
        ...o.units.filter(
          (x) =>
            n.seen.includes(x.at) &&
            (b.by[x.id].domain !== "Faith" ||
              (b.by[u.id].domain !== "Air" &&
                passable(w, n, b.by[u.id], x.at))),
        ),
      ].map((x) => x.at),
    ),
  );
  const d = b.by[u.id],
    seen = new Set([u.at]),
    queue = [{ at: u.at, first: -1 }];
  const visible = new Set(n.seen);
  for (let i = 0; i < queue.length && i < 256; i++) {
    const { at, first } = queue[i];
    const steps = getNeighbors(w, w.tiles[at]);
    if (branch(d.id))
      steps.sort(
        (a, b) => Number(difficult(w.tiles[a])) - Number(difficult(w.tiles[b])),
      );
    for (const j of steps) {
      if (goals.has(j)) {
        if (!fires(d) && restricted(d, w.tiles[j])) continue;
        return first < 0 ? j : first;
      }
      if (!visible.has(j) || seen.has(j) || !passable(w, n, d, j)) continue;
      seen.add(j);
      queue.push({ at: j, first: first < 0 ? j : first });
    }
  }
  return -1;
}
