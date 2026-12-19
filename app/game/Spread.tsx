import { known } from "./diplomacy";
import type { City, Game } from "./engine";
import { territory } from "./engine";
import type { World } from "../engine/model";
import F from "../../public/locales/en/spread.json";

export const followers = (c: City) => c.followers[0] || 0;
export const reach = (c: City) =>
  followers(c) > c.pop / 2 ? "majority" : followers(c) ? "partial" : "none";
export const palette = {
  majority: "#42dcc0",
  partial: "#ffd065",
  none: "#8591ac",
};
const label = (c: City) =>
  followers(c) +
  "/" +
  c.pop +
  " (" +
  Math.round((100 * followers(c)) / c.pop) +
  "%)";
export function FaithShare({ g, c }: { g: Game; c: City }) {
  const n = g.nations[0],
    count = followers(c),
    unaffiliated =
      c.pop - Object.values(c.followers).reduce((a, b) => a + b, 0);
  return (
    <details className="faith-share">
      <summary>
        {n.symbol} {n.religion || F.name} &middot; {label(c)}{" "}
        <b style={{ color: palette[reach(c)] }}>{F[reach(c)]}</b>
      </summary>
      <div className="faith-bar">
        <i
          style={{
            width: (100 * count) / c.pop + "%",
            background: palette[reach(c)],
          }}
        />
      </div>
      {g.nations.map((o, i) =>
        i === 0 || (c.followers[i] && known(g, n.factionId, o.factionId)) ? (
          <small key={i}>
            {o.symbol} {o.religion || o.name} ({o.name}) &middot;{" "}
            {c.followers[i] || 0}
          </small>
        ) : null,
      )}
      {unaffiliated > 0 && (
        <small>
          {F.other} &middot; {unaffiliated}
        </small>
      )}
      {reach(c) !== "majority" && (
        <small>
          {F.more} &middot; {Math.floor(c.pop / 2) + 1 - count}
        </small>
      )}
    </details>
  );
}
export function Spread({
  w,
  g,
  visit,
  research,
}: {
  w: World;
  g: Game;
  visit: (c: City) => void;
  research: () => void;
}) {
  const n = g.nations[0],
    seen = new Set(n.seen),
    cities = g.nations.flatMap((o) =>
      o.cities.filter((c) => seen.has(c.at)).map((c) => ({ o, c })),
    ),
    majorities = cities.filter(({ c }) => reach(c) === "majority");
  const tiles = new Set(
    majorities.flatMap(({ c }) =>
      territory(w, g, c).filter((j) => seen.has(j)),
    ),
  );
  return (
    <div className="faith-report">
      <h2>
        {n.symbol} {n.religion || F.name}
      </h2>
      <small>
        {F.known} &middot; {cities.length}
      </small>
      <div className="faith-summary">
        {[
          [F.followers, cities.reduce((a, { c }) => a + followers(c), 0)],
          [F.reach, cities.filter(({ c }) => followers(c) > 0).length],
          [F.majority, majorities.length],
        ].map(([k, v]) => (
          <span key={k}>
            <b>{v}</b>
            {k}
          </span>
        ))}
      </div>
      <small>
        {F.territory} &middot; {tiles.size}
      </small>
      <div className="faith-key">
        {(["majority", "partial", "none"] as const).map((k) => (
          <span key={k} style={{ color: palette[k] }}>
            &#9679; {F[k]}
          </span>
        ))}
      </div>
      <small>{F.legend}</small>
      {!n.known.includes("R3") && (
        <button onClick={research}>{F.unlock}</button>
      )}
      {cities.map(({ c, o }) => (
        <button key={c.at} className="faith-place" onClick={() => visit(c)}>
          <span>
            {c.name}
            <small>{o.name}</small>
          </span>
          <span style={{ color: palette[reach(c)] }}>
            {label(c)}
            <small>{F[reach(c)]}</small>
          </span>
        </button>
      ))}
      <small>
        {F.how} {F.mission}
      </small>
      <small>{F.victory}</small>
      <button onClick={research}>{F.research}</button>
    </div>
  );
}
