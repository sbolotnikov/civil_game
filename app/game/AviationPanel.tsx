import type { World } from "../engine/model";
import type { Game, Nation, Unit } from "./engine";
import type { Book } from "./rules";
import {
  bases,
  lifts,
  liftRange,
  wing,
  onStation,
  range,
  type Base,
  type liftOptions,
  type landings,
} from "./aviation";

function Hub({ g, x, b }: { g: Game; x: Base; b: Book }) {
  const radius = liftRange(x.owner);
  return (
    <small>
      <b>
        {x.name} / {x.online ? "Operational" : "Offline"}
      </b>
      <br />
      {x.units.length} / {x.slots} based,{" "}
      {x.online ? Math.max(0, x.slots - x.units.length) : 0} slots free
      {x.units.length > 0 && (
        <>
          <br />
          {x.units.map((v) => b.by[v.id].name).join(", ")}
        </>
      )}
      {x.city && (
        <>
          <br />
          {lifts(g, x)} airlifts left /{" "}
          {Number.isFinite(radius) ? radius + " hexes" : "Worldwide"}
        </>
      )}
    </small>
  );
}
export function AirportInfo({
  w,
  g,
  n,
  b,
  j,
}: {
  w: World;
  g: Game;
  n: Nation;
  b: Book;
  j: number;
}) {
  if (
    !n.cities.some(
      (c) => c.sites.D17 === j || (c.at === j && c.sites.D17 != null),
    ) &&
    g.tiles[j] !== "I26"
  )
    return null;
  const list = bases(w, g, n),
    x = list.find((v) => v.owner === n && (v.at === j || v.city?.at === j));
  if (!x) return null;
  return (
    <div className="lineup">
      <Hub {...{ x, b, g }} />
      {x.city && x.online && (
        <small>
          Destinations /{" "}
          {list
            .filter((v) => v.city && v.online && v !== x)
            .map((v) => v.name)
            .join(", ") || "No other Airport"}
          . Select a land unit here to check its range and airlift eligibility.
        </small>
      )}
    </div>
  );
}
export function AviationPanel({
  w,
  g,
  n,
  b,
  u,
  landing,
  lift,
  choose,
}: {
  w: World;
  g: Game;
  n: Nation;
  b: Book;
  u: Unit;
  landing: ReturnType<typeof landings>;
  lift: ReturnType<typeof liftOptions>;
  choose: (mode: string, j?: number) => void;
}) {
  const f = u.flight;
  if (!f)
    return lift ? (
      <div className="lineup">
        <Hub x={lift.x} b={b} g={g} />
        {lift.options.length ? (
          lift.options.map(({ y, reason }) => (
            <button
              key={y.at}
              disabled={!!reason}
              onClick={() => {
                if (
                  confirm(
                    "Airlift " +
                      b.by[u.id].name +
                      " to " +
                      y.name +
                      "? This spends all remaining movement.",
                  )
                )
                  choose("Airlift", y.at);
              }}
            >
              Airlift Unit / {y.name}
              {reason && <small>{reason}</small>}
            </button>
          ))
        ) : (
          <small>Another Airport is required.</small>
        )}
      </div>
    ) : null;
  const based = onStation(w, g, n, u);
  const base = bases(w, g, n).find((x) => x.at === f.base);
  return (
    <div className="lineup">
      <small>
        <b>
          {b.by[u.id].name} / {f.mission}
        </b>
        <br />
        Range {range(u.id)} hexes per turn / Endurance {f.left} of 2 turns
        <br />
        Base / {base?.name ?? "Unassigned"}
        {base && !base.online && " (offline)"}
      </small>
      {f.mission === "Reserve" ? (
        <strong>Grounded. Build or repair a base to deploy next turn.</strong>
      ) : (
        <>
          {f.left === 1 && !based && !landing.length && (
            <strong>
              Emergency / no runway within remaining movement. Ending the turn
              will lose this aircraft.
            </strong>
          )}
          {!based && (
            <strong>
              {f.left === 1
                ? "Land this turn. No reachable base at turn end means aircraft loss."
                : "Airborne. Ending the turn here uses one turn of endurance."}
            </strong>
          )}
          <small>
            {based
              ? "Landing restores endurance only."
              : "Land to use base missions."}{" "}
            {wing(u.id)
              ? "Select a hostile unit for an air attack within " +
                b.by[u.id].range +
                " hexes."
              : "Reconnaissance only."}
          </small>
          {(wing(u.id)
            ? ["Recon", "Intercept", "Ground support"]
            : ["Recon"]
          ).map((m) => (
            <button
              key={m}
              disabled={!based || !u.mp || u.struck}
              onClick={() => choose(m)}
            >
              {m}
              <small>
                {m === "Recon"
                  ? "Survey nearby geography"
                  : m === "Intercept"
                    ? "Defend a two-hex radius"
                    : "Support one ground attack"}
              </small>
            </button>
          ))}
          {!u.mp && <small>Movement spent. Await the next turn.</small>}
          <b>Return to Base</b>
          <small>
            Gold outlines mark open landing sites. Full, damaged and
            inaccessible bases cannot accept landings.
          </small>
          {landing.length ? (
            landing.map((x) => (
              <button key={x.at} onClick={() => choose("Land", x.at)}>
                {x.at === f.base ? "Return" : "Rebase"} / {x.name} /{" "}
                {x.path.length} MP
              </button>
            ))
          ) : (
            <small>No other open landing slot in reachable airspace.</small>
          )}
        </>
      )}
    </div>
  );
}
