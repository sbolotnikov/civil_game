import type { preview } from "./battle";
import type { Book } from "./rules";
import type { Unit } from "./engine";
import { percent, rank } from "./tactics";
import { weapons } from "./tactical";
import combat from "../../public/rules/combat.json";
import { say } from "./text";
type Result = NonNullable<ReturnType<typeof preview>>;
const fmt = (v: number) => String(+v.toFixed(1));

export function forecast(p: Result, u: Unit) {
  const fallen = p.counter >= u.hp,
    defeated = p.damage >= p.hp;
  const headline =
    fallen && defeated
      ? "Both units fall"
      : fallen
        ? "Attacker falls"
        : defeated
          ? p.defender
            ? "Defender falls"
            : "City captured"
          : !p.damage
            ? "City held at 1 HP"
            : p.damage === p.counter
              ? "Equal losses"
              : p.damage > p.counter
                ? "Attacker deals more damage"
                : "Defender deals more damage";
  const factors = [
    { name: "Base strength", delta: p.base - p.defBase },
    { name: "Attacker wounds", delta: p.base * (p.health - 1) },
    { name: "City walls", delta: -p.fort },
    ...p.attackMods.map((m) => ({
      name: m.name + " on attack",
      delta: (p.base * p.health * m.value) / 100,
    })),
    ...p.defenseMods.map((m) => ({
      name: m.name + " on defense",
      delta: (-(p.defBase + p.fort) * m.value) / 100,
    })),
  ];
  const lead = p.power - p.resistance;
  const main = factors
    .filter((f) => f.delta * lead > 0)
    .sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta))[0];
  const edge = main
    ? main.name +
      " gives the " +
      (lead > 0 ? "attacker" : "defender") +
      " the largest advantage (" +
      fmt(Math.abs(main.delta)) +
      " strength)."
    : "Both sides have equal effective strength.";
  const exchange =
    !p.defender && !p.capture
      ? "Only a surviving adjacent melee unit can take the city."
      : !p.counter
        ? "The defender cannot return fire."
        : fallen && defeated
          ? "Both hits are lethal."
          : fallen
            ? "The counterattack takes all " + u.hp + " remaining HP."
            : defeated
              ? "The attack takes all " + p.hp + " remaining HP."
              : "Both survive. Direct hits start at " +
                combat.hit +
                " damage and counters at " +
                combat.counter +
                " before strength adjustments.";
  return { headline, edge, exchange };
}

export function CombatReport({ p, u, b }: { p: Result; u: Unit; b: Book }) {
  const { headline, edge, exchange } = forecast(p, u);
  const names = new Set([...p.attackMods, ...p.defenseMods].map((m) => m.name));
  const labels = new Map([
    [say("woodland"), "Terrain / " + say("woodland")],
    [say("hills"), "Terrain / " + say("hills")],
    [say("marsh"), "Terrain / " + say("marsh")],
    [say("crossing"), "Terrain / " + say("crossing")],
    [say("downhill"), "Terrain / " + say("downhill")],
    ["Supporting fire", "Artillery / ranged support"],
    ["Weapon advantage", "Weapon generation"],
    ["Coordinated flank", "Flanking"],
    [say("training"), "Experience"],
    [say("guard"), "Guard promotion"],
    [say("assault"), "Assault promotion"],
    [say("field"), "Field promotion"],
  ]);
  const amount = (list: Result["attackMods"], name: string) =>
    list.filter((m) => m.name === name).reduce((s, m) => s + m.value, 0);
  const cell = (v: number) => (
    <td className={v > 0 ? "gain" : v < 0 ? "penalty" : "inactive"}>
      {v ? percent(+v.toFixed(1)) : "-"}
    </td>
  );
  const inactive = [
    "Great General",
    "Coordinated flank",
    "Supporting fire",
    "Defensive support",
    "Weapon advantage",
    say("fortified"),
  ].filter((k) => !names.has(k));
  return (
    <div className="combat-report">
      <strong>{headline}</strong>
      <p>
        {edge} {exchange}
      </p>
      <table aria-label="Combat strength breakdown">
        <thead>
          <tr>
            <th>Strength</th>
            <th>Attack</th>
            <th>Defense</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Base</th>
            <td>{p.base}</td>
            <td>{p.defBase}</td>
          </tr>
          <tr>
            <th>City walls</th>
            <td>-</td>
            <td>{p.fort ? "+" + p.fort : "-"}</td>
          </tr>
          {p.health !== 1 && (
            <tr>
              <th>Wounds</th>
              <td className="penalty">&times;{+p.health.toFixed(3)}</td>
              <td>-</td>
            </tr>
          )}
          {[...names].map((name) => (
            <tr key={name}>
              <th>{labels.get(name) ?? name}</th>
              {cell(amount(p.attackMods, name))}
              {cell(amount(p.defenseMods, name))}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Effective</th>
            <td>{fmt(p.power)}</td>
            <td>{fmt(p.resistance)}</td>
          </tr>
        </tfoot>
      </table>
      {p.defender && (
        <small>
          {rank(u)} / {weapons(b.by[u.id])?.name} vs {rank(p.defender)} /{" "}
          {weapons(b.by[p.defender.id])?.name}
        </small>
      )}
      {p.support.length > 0 && (
        <small>
          Supporting fire from{" "}
          {p.support
            .map(
              (v, i) =>
                b.by[v.id].name +
                " #" +
                v.at +
                " (" +
                percent(p.fireContributions[i]) +
                ")",
            )
            .join(", ")}
          . A damaging attack spends their assist.
        </small>
      )}
      <details>
        <summary>How strength is calculated</summary>
        <p>
          Walls add to base defense. Wounds reduce base attack. Terrain,
          training, promotions and tactical percentages add together on each
          side, with a minimum multiplier of 0.1.
        </p>
        {inactive.length > 0 && (
          <p>
            No bonus from {inactive.map((k) => labels.get(k) ?? k).join(", ")}.
          </p>
        )}
      </details>
    </div>
  );
}
