import { era } from "./engine";
import { period, entries } from "./architecture";
import type { World } from "../engine/model";
import { income, price, reason, type Game, type City } from "./engine";
import type { Book } from "./rules";
import {
  ministry,
  dominant,
  institutions,
  sizeOfDistrict,
  worshipRules,
  advanced,
} from "./worship";
import { alignment } from "./spirit";
import { icon } from "./Map";
import { GameIcon } from "./GameIcon";
import { location } from "./condition";
import styles from "./worship.module.css";
export function WorshipPanel({
  w,
  g,
  b,
  c,
  tile = false,
}: {
  w: World;
  g: Game;
  b: Book;
  c: City;
  tile?: boolean;
}) {
  if (!c || g.spirit.rules.mode === "Disabled") return null;
  const n = g.nations[0],
    x = ministry(g, b, n, c),
    m = dominant(c),
    s = g.spirit,
    a = s.cities[c.at],
    f = s.faiths[m],
    name = (id?: number) =>
      id === undefined ? "None" : s.faiths[id]?.name || "None";
  const visual = period(era(b, n)),
    account = income(w, g, b, n, c),
    built = c.built.includes("D5"),
    size = sizeOfDistrict(c);
  const rows = (ids: string[]) =>
    ids.map((id) => {
      const d = b.by[id];
      if (!d) return null;
      const record = c.sanctuaries[id],
        has = c.built.includes(id),
        damage = g.damage[location(b, c, id) + ":" + id],
        why = has ? "" : reason(w, g, b, n, c, d);
      const stage =
        id === "B2" ? 1 : id === "B3" ? 2 : advanced.includes(id) ? 3 : 0;
      return (
        <div key={id} className={styles.row}>
          <GameIcon
            src={entries["building_" + id.toLowerCase()] || icon(d)}
            alt=""
            width={36}
            height={36}
            accent={g.diplomacy.factions[n.factionId]?.color}
          />
          <div>
            <strong>{d.name}</strong> &middot;{" "}
            {has
              ? damage
                ? damage.mode + " " + damage.hp + "%"
                : x.status(id)
              : why || "Available"}
            {record && (
              <small>
                {record.turn ? "Turn " + record.turn : "Legacy"} /{" "}
                {b.balance.eras[record.era]} / {name(record.faith)}
              </small>
            )}
            {!has && (
              <small>
                {price(w, g, b, n, d)}{" "}
                {d.domain === "Faith" ? "Faith" : "Production"} /{" "}
                {d.requires.map((k) => b.by[k]?.name).join(", ")}{" "}
                {stage > 0 &&
                  " / " +
                    ["", "Small", "Medium", "Large"][stage] +
                    " / " +
                    worshipRules.slots[stage] +
                    " priest slots"}
              </small>
            )}
            {(!has || x.full(id)) && d.mods.length > 0 && (
              <small>
                {d.mods
                  .map((mod) => mod.op + mod.value + " " + mod.key)
                  .join(" / ")}
              </small>
            )}
          </div>
        </div>
      );
    });
  return (
    <details className={styles.panel} open={tile || undefined}>
      <summary>
        Religious District &middot; {built ? size : "Unbuilt"} &middot;{" "}
        {f?.name || "No majority"}
      </summary>
      <div className={styles.row}>
        <GameIcon
          width={74}
          height={74}
          alt=""
          accent={g.diplomacy.factions[n.factionId]?.color}
          src={entries["religion_" + visual + "_" + size]}
        />
        <div>
          <strong>
            {visual} &middot; {size} {built ? "district" : "preview"}
          </strong>
          <small>
            Operating stage {x.stage}/3 &middot;{" "}
            {x.district ? "Open" : built ? "Offline" : "Requires construction"}
          </small>
          <small>
            Last turn &middot; {(a?.outgoing || 0).toFixed(1)} outgoing pressure
          </small>
        </div>
      </div>
      <div className={styles.metrics}>
        <b>{(account.y.Faith || 0).toFixed(1)} city Faith</b>
        <b>
          {x.priests}/{x.slots} priests
        </b>
        <b>+{x.pressure} pressure</b>
      </div>
      <p>
        {c.name} / {c.pop} residents /{" "}
        {Object.entries(c.followers)
          .filter(([, v]) => v)
          .map(([k, v]) => name(+k) + " " + v)
          .join(", ") || "No organized followers"}
      </p>
      <small>
        Founded {name(0)} / State {name(s.state[0])} / Recruits{" "}
        {name(alignment(g, n, c))}
      </small>
      <p>
        {x.active
          ? b.by[x.active].name + " / " + f?.worship
          : "No active worship building"}{" "}
        &middot; {x.halls.length}/{worshipRules.capacity} historical sites
        &middot; {a?.pilgrims || 0} pilgrims
      </p>
      <details>
        <summary>Services &amp; yields</summary>
        {account.sources
          .filter(
            ({ name }) =>
              name.startsWith(b.by.D5.name) ||
              institutions.some((id) => b.by[id]?.name === name) ||
              [
                "Temple services",
                "Clergy services",
                "Sacred heritage",
                "Sacred surroundings",
                "Religious festival",
                "Minority worship",
                "Pilgrims",
                f?.worship,
              ].includes(name),
          )
          .map(({ name, m }, i) => (
            <small key={i}>
              {name} &middot; {m.op}
              {m.value} {m.key}
            </small>
          ))}
      </details>
      {c.conversion && <p>{c.conversion}</p>}
      <div className={styles.grid}>
        {rows(["D5", ...institutions].filter((k) => c.built.includes(k)))}
      </div>
      {x.minority && (
        <small>
          Minority worship grants +{worshipRules.minorityFaith} Faith under
          Tolerance.
        </small>
      )}
      {x.heritage && (
        <small>
          Heritage grants +{worshipRules.heritageCulture} Culture and +
          {worshipRules.heritageTourism} Tourism.
        </small>
      )}
      <details>
        <summary>Construction &amp; requirements</summary>
        <p>
          Shrine &rarr; Temple &rarr; one worship building per religion. Staff
          the Temple for community happiness. Repair damage in Cities.
        </p>
        <div className={styles.grid}>
          {rows(
            ["D5", "B2", "B3", ...advanced, "B1", "B4"].filter(
              (k) => !c.built.includes(k),
            ),
          )}
        </div>
      </details>
      <details>
        <summary>Religious recruits</summary>
        <div className={styles.grid}>
          {rows(["U15", ...Object.keys(worshipRules.recruit)])}
        </div>
      </details>
    </details>
  );
}
