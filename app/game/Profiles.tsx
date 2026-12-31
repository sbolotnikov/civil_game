import { ReligionSettings } from "./ReligionPanel";
import { CultureSettings } from "./HeritagePanel";
import { TradeSettings } from "./Exchange";
import { tradeRules } from "../engine/commerce";
import { PolicyForm } from "./Council";
import { policies } from "../engine/politics";
import { FrontierSettings } from "./Frontier";
import { useState } from "react";
import {
  bonus,
  focuses,
  levels,
  pair,
  type Identity,
  type Difficulty,
  type Focus,
} from "./profile";
import { military } from "./battle";
import { campaignStart as start } from "./communities";
import { frontier } from "../engine/frontier";
import { income, era, type Game } from "./engine";
import { contacts, known, relation } from "./diplomacy";
import type { Book } from "./rules";
import type { World } from "../engine/model";
import { icon } from "./Map";
import L from "../../public/locales/en/strategyProfiles.json";
import cfg from "../../public/rules/strategy.json";
import { labelText as t } from "./text";
const presets: Identity[] = [
  {
    name: "Rome",
    leader: "Augustus",
    color: "#fa927b",
    flag: "SPQR",
    primary: "industry",
    secondary: "military",
    style: "Balanced",
  },
  {
    name: "Egypt",
    leader: "Hatshepsut",
    color: "#e9cd75",
    flag: "Ra",
    primary: "culture",
    secondary: "religion",
    style: "Balanced",
  },
  {
    name: "Mali",
    leader: "Mansa Musa",
    color: "#75de9c",
    flag: "M",
    primary: "commerce",
    secondary: "diplomacy",
    style: "Balanced",
  },
  {
    name: "Korea",
    leader: "Sejong",
    color: "#86cafa",
    flag: "K",
    primary: "science",
    secondary: "expansion",
    style: "Balanced",
  },
  {
    name: "Inca",
    leader: "Pachacuti",
    color: "#f4b643",
    flag: "Inti",
    primary: "expansion",
    secondary: "industry",
    style: "Balanced",
    ability: "Andean",
  },
];
export function Setup({
  fresh = false,
  replace = true,
  w,
  g,
  b,
  speed,
  reset,
}: {
  w: World;
  g: Game;
  b: Book;
  speed: string;
  fresh?: boolean;
  replace?: boolean;
  reset: (g: Game) => void;
}) {
  const [religion, setReligion] = useState(g.spirit.rules);
  const [culture, setCulture] = useState(g.heritage.rules);
  const [problem, fail] = useState("");
  const [economics, tune] = useState(() => ({
    deposit: fresh ? 1 : g.economy.deposit,
    depletion: fresh ? true : g.economy.depletion,
    difficulty: fresh ? 1 : g.economy.difficulty,
    recovery: fresh ? 0.4 : g.economy.recovery,
  }));
  const [trade, changeTrade] = useState(() =>
    tradeRules.parse(fresh ? {} : g.commerce.rules),
  );
  const [rules, changeRules] = useState(() =>
    policies.parse(fresh ? {} : g.diplomacy.office.settings),
  );
  const [settings, adjust] = useState(() =>
    frontier.parse(fresh ? {} : g.frontier),
  );
  const [roster, set] = useState<Identity[]>(() =>
    g.nations
      .filter((n) => !n.minor)
      .map((n, i) => {
        const f = g.diplomacy.factions[n.factionId];
        return {
          ability: i ? undefined : n.profile.ability,
          name: i ? "Rival " + i : n.name,
          leader: i ? "" : (f.leader ?? ""),
          color: i ? presets[i].color : f.color,
          flag: i ? String(i) : n.symbol,
          ...(i
            ? pair(w.seed, i)
            : { primary: n.profile.primary, secondary: n.profile.secondary }),
          style: i ? "Balanced" : n.profile.style,
        };
      }),
  );
  const [mode, switchMode] = useState("Automatic"),
    [index, select] = useState(0),
    [level, difficulty] = useState<Difficulty>(g.difficulty),
    [roll, reroll] = useState(0);
  const x = roster[index];
  function patch(v: Partial<Identity>) {
    set(roster.map((item, i) => (i === index ? { ...item, ...v } : item)));
  }
  const ready = roster.every(
    (x, i) =>
      (i && mode !== "Manual") ||
      (x.name.trim() && x.flag.trim() && x.primary !== x.secondary),
  );
  return (
    <section className="civSetup">
      <div className="lineup">
        <label>
          AI planning{" "}
          <select
            value={level}
            onChange={(e) => difficulty(e.target.value as Difficulty)}
          >
            {levels.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Opponents{" "}
          <select
            value={mode}
            onChange={(e) => {
              switchMode(e.target.value);
              select(0);
              if (e.target.value === "Historical")
                set(roster.map((x, i) => (i ? presets[i] : x)));
            }}
          >
            {["Automatic", "Historical", "Manual"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <small>
        Review every {cfg.difficulty[level][0]} turns. Equal economic rules.
        Automatic opponents use the map seed.
      </small>
      {mode === "Manual" && (
        <div className="lineup">
          {roster.map((x, i) => (
            <button
              key={i}
              className={index === i ? "sel" : ""}
              onClick={() => select(i)}
            >
              {i ? "AI " + i : "You"}
            </button>
          ))}
        </div>
      )}
      <h3 style={{ color: x.color }}>
        {x.flag} {x.name}
      </h3>
      <div className="lineup">
        <select
          aria-label="Civilization preset"
          value=""
          onChange={(e) =>
            patch({ ability: undefined, ...presets[Number(e.target.value)] })
          }
        >
          <option disabled value="">
            Choose a preset
          </option>
          {presets.map((v, i) => (
            <option key={i} value={i}>
              {v.name}
            </option>
          ))}
        </select>
        {x.ability === "Andean" && (
          <small>
            Andean farming / Terrace Farms on hills and mountain slopes after
            Advanced Agriculture.
          </small>
        )}
        {(["name", "leader", "flag", "color"] as const).map((k) => (
          <label key={k}>
            {k}{" "}
            <input
              type={k === "color" ? "color" : "text"}
              maxLength={k === "flag" ? 5 : 36}
              value={x[k]}
              onChange={(e) => patch({ [k]: e.target.value })}
            />
          </label>
        ))}
        {index > 0 && (
          <label>
            Personality{" "}
            <select
              value={x.style}
              onChange={(e) =>
                patch({ style: e.target.value as Identity["style"] })
              }
            >
              {["Balanced", "Cautious", "Bold", "Cooperative"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="lineup">
        {(["primary", "secondary"] as const).map((k) => (
          <label key={k}>
            {k} +{cfg[k]}%{" "}
            <select
              value={x[k]}
              onChange={(e) => patch({ [k]: e.target.value })}
            >
              {focuses.map((v) => (
                <option
                  key={v}
                  value={v}
                  disabled={v === x[k === "primary" ? "secondary" : "primary"]}
                >
                  {L[v][0]}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button
          onClick={() => patch({ primary: x.secondary, secondary: x.primary })}
        >
          Swap
        </button>
        <button
          onClick={() => {
            reroll(roll + 1);
            patch(pair(w.seed + "roll" + roll, index));
          }}
        >
          Randomize
        </button>
      </div>
      <div className="focusGrid">
        {focuses.map((k) => {
          const [, district, tech] = cfg.traits[k],
            rank =
              k === x.primary
                ? "primary"
                : k === x.secondary
                  ? "secondary"
                  : undefined;
          return (
            <button
              key={k}
              aria-pressed={!!rank}
              onClick={() =>
                k === x.secondary
                  ? patch({ primary: x.secondary, secondary: x.primary })
                  : patch({ primary: k })
              }
            >
              {b.by[district] && <img src={icon(b.by[district])} alt="" />}
              <b>{L[k][0]}</b>
              <small>
                {rank ? rank + " +" + cfg[rank] + "% " : ""}
                {L[k][2]}
              </small>
              <span>{L[k][1]}</span>
              <small>
                {b.by[district]?.name} / {b.by[tech]?.name} / {L[k][3]}
              </small>
            </button>
          );
        })}
      </div>
      <p>
        +{cfg.primary}% {L[x.primary][2]} / +{cfg.secondary}%{" "}
        {L[x.secondary][2]}
      </p>
      {problem && <p role="alert">{problem}</p>}
      <FrontierSettings value={settings} onChange={adjust} />
      <details>
        <summary>Resources and consumption</summary>
        <div className="lineup">
          <label>
            Deposit abundance
            <select
              value={economics.deposit}
              onChange={(e) => tune({ ...economics, deposit: +e.target.value })}
            >
              <option value={0.5}>Scarce</option>
              <option value={1}>Balanced</option>
              <option value={2}>Abundant</option>
            </select>
          </label>
          <label>
            Economic difficulty
            <select
              value={economics.difficulty}
              onChange={(e) =>
                tune({ ...economics, difficulty: +e.target.value })
              }
            >
              <option value={0.75}>Simplified</option>
              <option value={1}>Standard</option>
              <option value={1.3}>Advanced</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={economics.depletion}
              onChange={() =>
                tune({ ...economics, depletion: !economics.depletion })
              }
            />{" "}
            Finite deposits
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!economics.recovery}
              onChange={() =>
                tune({ ...economics, recovery: economics.recovery ? 0 : 0.4 })
              }
            />{" "}
            Recycling
          </label>
        </div>
      </details>
      <ReligionSettings rules={religion} set={setReligion} />
      <CultureSettings rules={culture} set={setCulture} />
      <TradeSettings rules={trade} set={changeTrade} />
      <PolicyForm s={rules} set={changeRules} />
      <button
        disabled={!ready}
        className="primary"
        onClick={() => {
          if (replace && !confirm(t("Replace the autosave for this map?")))
            return;
          try {
            const next = start(
              w,
              b,
              speed,
              -1,
              mode === "Automatic" ? [roster[0]] : roster,
              level,
              settings,
              rules,
              trade,
            );
            Object.assign(next.economy, economics);
            next.spirit.rules = { ...religion };
            next.heritage.rules = { ...culture };
            reset(next);
          } catch (e) {
            fail(String(e));
          }
        }}
      >
        {fresh ? "Start campaign" : t("Restart")}
      </button>
    </section>
  );
}
export function Overview({ w, g, b }: { w: World; g: Game; b: Book }) {
  const human = g.nations[0],
    reports = human.cities.map((c) => income(w, g, b, human, c).y);
  const seen = new Set(human.seen);
  return (
    <section className="civSetup">
      <h2>Civilizations</h2>
      <div className="lineup">
        {["Gold", "Science", "Culture", "Faith", "Influence"].map((k) => (
          <span key={k}>
            {k}{" "}
            <b>{Number(reports.reduce((s, y) => s + y[k], 0).toFixed(1))}</b> /
            turn
          </span>
        ))}
      </div>
      <div className="focusGrid">
        {g.nations.map((n, i) => {
          if (n.minor || !known(g, g.nations[0].factionId, n.factionId))
            return null;
          const f = g.diplomacy.factions[n.factionId],
            p = n.profile,
            age = era(b, n);
          return (
            <article key={f.id}>
              <b style={{ color: f.color }}>
                {f.flag} {n.name}
              </b>{" "}
              {f.leader}
              {[p.primary, p.secondary].map((k: Focus) => (
                <p key={k}>
                  {L[k][0]} +{bonus(n, k, age)}% {L[k][2]}
                </p>
              ))}
              <small>
                {
                  n.units.filter(
                    (u) => military(b.by[u.id]) && (!i || seen.has(u.at)),
                  ).length
                }{" "}
                visible military / {b.balance.eras[age]} /{" "}
                {i ? p.style : g.difficulty + " AI"}
              </small>
            </article>
          );
        })}
      </div>
      <small>
        Each focus gains +{cfg.step} percentage point in{" "}
        {cfg.milestones
          .map((i) => b.balance.eras[i])
          .filter(Boolean)
          .join(", ")}
        .
      </small>
      {process.env.NODE_ENV === "development" && (
        <details>
          <summary>AI inspector</summary>
          {g.nations
            .slice(1)
            .filter((n) => !n.minor)
            .map((n) => (
              <details key={n.factionId}>
                <summary>
                  {n.name} / {n.profile.objective}
                </summary>
                <pre>
                  {JSON.stringify(
                    {
                      id: n.factionId,
                      preferences:
                        g.diplomacy.factions[n.factionId].personality,
                      ...n.profile,
                      stock: n.stock,
                      ledger: n.ledger,
                      assignments: n.units.map((u) => [
                        u.id,
                        u.at,
                        u.hp,
                        u.assignment,
                      ]),
                      partners: contacts(g, n.factionId).map((f) => ({
                        id: f.id,
                        view: relation(g, n.factionId, f.id)?.views[
                          n.factionId
                        ],
                      })),
                      queue: n.queue,
                      cities: n.cities.map((c) => [
                        c.name,
                        c.pop,
                        c.queue,
                        c.work,
                      ]),
                      intentions: g.diplomacy.intentions.filter(
                        (x) => x.actor === n.factionId,
                      ),
                    },
                    null,
                    2,
                  )}
                </pre>
              </details>
            ))}
        </details>
      )}
    </section>
  );
}
