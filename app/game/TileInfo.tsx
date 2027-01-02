import { AirportInfo } from "./AviationPanel";
import { mountainEngineer, climbCost } from "./mountainAccess";
import { control, flag } from "./mapIntel";
import { local } from "./damage";
import { movement, baseEntry } from "./tactics";
import { stepRules } from "./battle";
import { terraceFood, type Unit } from "./engine";
import { WonderReport } from "./WonderReport";
import { geography } from "./voyages";
import { sight } from "./architecture";
import { discoveryText } from "./exploration";
import { personName } from "./heritage";
import { WorshipPanel } from "./WorshipPanel";
import { TileDamage } from "./RecoveryPanel";
import { broken } from "./condition";
import WS from "../../public/locales/en/wonderSites.json";
import { GameIcon } from "./GameIcon";
import { CommunityCard } from "./Frontier";
import { allowance } from "./tactics";
import { weapons } from "./tactical";
import { keep, classGuide } from "./classes";
import { rim } from "./Colors";
import { roleNote, faithRank, strength } from "./faith";
import R from "../../public/locales/en/faithUnits.json";
import { FaithShare } from "./Spread";
import { output } from "./Layers";

import { Seal } from "../illustrations/Seal";
import { lookupDefinition } from "../engine/catalog";
import { canonical, commodity, improvement } from "../engine/commodities";
import E from "../../public/locales/en/economy.json";
import { reserves, outputRate, extractionAccess } from "./economy";
import { edgeAt, World, getTileYields, water, peak } from "../engine/model";
import { link } from "./routes";
import { getNeighbors, getHexDistance } from "../engine/hex";
import cfg from "../../public/rules/cities.json";
import L from "../../public/locales/en/city.json";
import {
  projects,
  Game,
  influence,
  influenceSteps,
  supplyLine,
  income,
  price,
  reason,
} from "./engine";
import { Book, Def } from "./rules";
import { icon } from "./Map";
import { guide, say as tr } from "./text";
import { walls, rank, describe, terrain } from "./tactics";
import {
  attackStrength,
  defenseStrength,
  firstDefender,
  military,
} from "./battle";

export function tileSite(g: Game, j: number) {
  for (const owner of g.nations)
    for (const city of owner.cities) {
      const district = Object.keys(city.sites).find(
        (id) => city.sites[id] === j,
      );
      if (district || city.at === j) return { owner, city, district };
    }
}

function entry(d: Def) {
  return (
    <div key={d.id} className="tile-row">
      <GameIcon src={icon(d)} alt="" />
      <div>
        {d.name}
        <small>
          {d.info}
          {d.maintenance ? " · " + tr("upkeep") + " " + d.maintenance : ""}
        </small>
      </div>
    </div>
  );
}
export function TileInfo({
  active,
  approach,
  play,
  w,
  g,
  b,
  j,
  action,
  improve,
  close,
  choose,
  visit,
  build,
}: {
  w: World;
  g: Game;
  b: Book;
  j: number;
  play: (fn: (v: Game) => void) => void;
  action?: React.ReactNode;
  active?: Unit;
  approach?: number;
  improve: (id: string) => void;
  close: () => void;
  choose: (i: number) => void;
  visit: (j: number) => void;
  build: (city: number, d: Def) => void;
}) {
  const n = g.nations[0],
    t = w.tiles[j],
    visible = n.seen.includes(j);
  const exit = (
    <button className="tile-close" aria-label={tr("close")} onClick={close}>
      ×
    </button>
  );
  const chart = !visible && geography(w, g, n, j);
  if (chart)
    return (
      <section className="tile-info">
        {exit}
        <strong>Orbital chart / #{j}</strong>
        <p>
          {chart.terrain} / {chart.relief} / {chart.biome}
        </p>
        <small>Terrain only. Explore locally to survey this hex.</small>
      </section>
    );
  if (!visible)
    return (
      <section className="tile-info">
        {exit}
        {action}
        <strong>{tr("unknown")}</strong>
        <p>{tr("exploreHint")}</p>
      </section>
    );
  const vision = sight(w, g, b),
    { status, row: holder } = control(w, g, j, vision);
  if (status === "Last surveyed") {
    const memory = g.observed[j];
    return (
      <section className="tile-info">
        {exit}
        <strong>
          {t.terrain} / {t.relief}
        </strong>
        <small>Last surveyed / #{j}</small>
        {memory && (
          <div className="tile-claim" style={{ borderColor: memory.flag }}>
            Turn {memory.turn} / {memory.name} /{" "}
            {b.by[memory.type]?.name ?? memory.type}
          </div>
        )}
        {t.resource && <small>Known resource / {t.resource}</small>}
        {t.wonder && <small>{t.wonder}</small>}
        <small>
          Move closer to check ownership, damage and current activity.
        </small>
        {action}
      </section>
    );
  }
  const site = tileSite(g, j),
    district = site?.district ? b.by[site.district] : undefined;

  const remote =
    holder && getHexDistance(w, t, w.tiles[holder.c.at]) > holder.work;
  const city = site?.city ?? (remote ? undefined : holder?.c);
  const post = holder?.c.outposts.includes(j);
  const expansion = influenceSteps.find((k) => k > (site?.city?.border ?? 0));

  const owner =
    holder?.n ?? (city && g.nations.find((o) => o.cities.includes(city)));
  const own = city && n.cities.includes(city);
  const inside = (d: Def) =>
    d.kind === "Building"
      ? (d.district || "") === (district?.name || "")
      : d.kind === "Wonder" &&
        (district
          ? district.id === d.id
          : site?.city.sites[d.id] == null && site?.city.plans[d.id] == null);
  const contents = site?.city.built.map((id) => b.by[id]).filter(inside) ?? [];
  const present = vision.has(j);
  const units = g.nations.flatMap((o) =>
    o !== n && !present
      ? []
      : o.units.flatMap((u, i) => (u.at === j ? [{ o, u, i }] : [])),
  );
  const siteOwner = site && g.nations.find((o) => o.cities.includes(site.city));
  const siteAccent =
    siteOwner && g.diplomacy.factions[siteOwner.factionId]?.color;
  const center = site && !district ? site.city : undefined,
    rounded = (x: number) => Number(x.toFixed(1));
  const wonder = t.wonder && lookupDefinition(w, t.wonder),
    resource = t.resource && lookupDefinition(w, t.resource);
  const wonders = contents.filter((d) => d.kind === "Wonder"),
    structures = contents.filter((d) => d.kind !== "Wonder");
  const rivers = tr("sideNames")
    .split(",")
    .flatMap((side, i) => {
      const e = edgeAt(w, t, i);
      return e?.flow
        ? [side + " " + [e.name, e.kind].filter(Boolean).join(" ")]
        : [];
    });
  const supply = b.items.find(
    (d) => d.kind === "Supply" && d.name === canonical(t.resource),
  );
  const need = supply?.requires.find((id) => !n.known.includes(id));
  const buildings =
    own && site && city
      ? b.items
          .filter(
            (d) =>
              d.kind === "Building" &&
              inside(d) &&
              d.requires.every(
                (i) => n.known.includes(i) || city.built.includes(i),
              ) &&
              !d.disabled &&
              d.cost &&
              !city.built.includes(d.id) &&
              !city.queue.includes(d.id),
          )
          .map((d) => ({
            d,
            lock: reason(w, g, b, n, city, d),
            cost: price(w, g, b, n, d),
          }))
          .sort(
            (a, b) => Number(!!a.lock) - Number(!!b.lock) || a.cost - b.cost,
          )
      : [];
  const next = buildings[0];
  const works = own && !site && !g.tiles[j] ? projects(w, g, b, j) : [];
  const reserved =
    own && city && Object.keys(city.plans).find((key) => city.plans[key] === j);
  const advice = next
    ? next.lock
      ? tr("needs", { name: next.d.name, requirement: next.lock })
      : tr("project", { name: next.d.name, cost: next.cost })
    : need
      ? tr("supplyHint", { name: b.by[need].name })
      : t.resource
        ? tr("resourceHint", { name: t.resource })
        : own && !site && !g.tiles[j] && !water(t)
          ? n.known.includes(cfg.tech)
            ? ""
            : tr("workerTip")
          : !holder &&
              !water(t) &&
              !peak(t) &&
              g.nations.every((o) =>
                o.cities.every((c) => getHexDistance(w, w.tiles[c.at], t) >= 3),
              )
            ? tr("settleHint")
            : "";
  const from = approach ?? active?.at;
  const adjacent = from != null && getNeighbors(w, t).includes(from);
  const mover = active ? b.by[active.id] : b.by.U23;
  const entryCost =
    active && adjacent
      ? movement(w, g, b, { ...active, at: from }, j).cost
      : peak(t) &&
          mountainEngineer(mover.id) &&
          (g.roads[j] !== "A5" || broken(g, j, "A5"))
        ? climbCost
        : baseEntry(t, mover);
  const blocked = present
    ? stepRules(
        w,
        g,
        b,
        n,
        mover,
      )(adjacent ? from : (active?.at ?? n.cities[0].at), j)
    : "";
  const costs = output(t, g, b);
  if (g.tiles[j] === "I11" && !broken(g, j, "I11"))
    costs.food += terraceFood(w, j);
  const damaged =
    local(w, g, b, j)?.items.some((x) => x.hp < 100) ||
    broken(g, j, g.tiles[j]) ||
    broken(g, j, g.roads[j]) ||
    (center && center.hp < 100);
  const restriction =
    t.wonder || g.heritage.parks.includes(j)
      ? "Protected site"
      : reserved
        ? "Reserved construction site"
        : site
          ? "Site occupied"
          : owner && owner !== n
            ? "Outside your control"
            : peak(t)
              ? "Special mountain projects only"
              : t.resource
                ? "Resource-compatible improvements only"
                : g.tiles[j]
                  ? "Improvement in place"
                  : "";
  return (
    <section className="tile-info" aria-label={tr("tile", { id: j })}>
      {exit}
      {action}
      <div
        className="tile-claim"
        style={{ borderColor: owner ? flag(g, owner) : "#7995a6" }}
      >
        <b>
          {status}
          {owner ? " / " + owner.name : ""}
        </b>
        <small>
          {tr("tile", { id: j })} /{" "}
          {holder && n.seen.includes(holder.c.at)
            ? holder.c.name
            : owner
              ? "City not surveyed"
              : "No city"}
        </small>
        <small>
          {t.terrain} / {t.relief} / {t.resource || "No known resource"}
        </small>
        <small>
          {b.by[g.tiles[j]]?.name ?? "No improvement"}
          {g.roads[j] ? " / " + b.by[g.roads[j]].name : ""} /{" "}
          {damaged ? "Damaged" : "No damage"}
        </small>
        <small>
          {costs.food} Food / {costs.production} Production / {costs.gold} Gold
        </small>
        <small>
          {active ? mover.name : "Land unit"} /{" "}
          {blocked ||
            (active && adjacent ? "Entry " : "Base entry ") + entryCost + " MP"}
        </small>
        {restriction && <small>{restriction}</small>}
      </div>
      <strong>{district?.name ?? (site ? tr("center") : t.terrain)}</strong>
      {site && (
        <small>
          {site.city.name} · ♥ {site.city.hp ?? 100} · {site.city.pop} ♟
        </small>
      )}

      {city && n.seen.includes(city.at) && <FaithShare g={g} c={city} />}
      {center && own && !n.minor && (
        <small>
          Border radius {influence(center)} / {Math.floor(center.border)} local
          Culture{" "}
          {expansion ? " / Next ring at " + expansion : " / Maximum reach"}
        </small>
      )}
      {remote && !post && <small>Outer border / Beyond citizen range</small>}
      {post && holder && (
        <small>
          Outpost{" "}
          {owner === n && (
            <>
              {" "}
              / {holder.c.name} /{" "}
              {broken(g, j, g.tiles[j])
                ? "Repair improvement"
                : supplyLine(w, g, n).has(j)
                  ? "Connected"
                  : "Supply cut. Check roads, foreign borders and enemy units."}
            </>
          )}
        </small>
      )}
      {(!holder || (remote && owner === n)) &&
        !water(t) &&
        !peak(t) &&
        !t.wonder &&
        !g.tiles[j] && (
          <small>
            Send a Worker or Builder to claim{" "}
            {t.resource && improvement(t.resource)
              ? b.by[improvement(t.resource)]?.name
              : "a Trading Post or hill Mine"}
            . Connect to city land with trails or roads.
          </small>
        )}
      {owner?.minor && (
        <CommunityCard o={owner} w={w} g={g} b={b} play={play} />
      )}
      {site && !district && walls(site.city.built) > 0 && (
        <small>
          {tr("walls")} +{walls(site.city.built)} {tr("wallNote")}
        </small>
      )}
      {site && site.city.unrest > 0 && (
        <strong>
          {L.unrest} {site.city.unrest}%
        </strong>
      )}
      {reserved && (
        <strong>
          {L.planned}: {b.by[reserved].name}
        </strong>
      )}

      {discoveryText(g, t, center ? siteOwner?.factionId : undefined) && (
        <p className="project">
          {discoveryText(g, t, center ? siteOwner?.factionId : undefined)}
        </p>
      )}
      {t.name && <h3>{t.name}</h3>}
      {t.notes && <p>{t.notes}</p>}
      {t.wonder && (
        <div className="hex-landmark">
          <Seal name={t.wonder} kind="Wonder" scene />
          <div>
            <small>{tr("natural")}</small>
            <strong>{t.wonder}</strong>
            {wonder && (
              <small>
                {wonder.category} / {tr("footprint")} {wonder.footprint.length}{" "}
                {tr("hexes")}
              </small>
            )}
          </div>
          {wonder && wonder.description && <small>{wonder.description}</small>}
          <small>
            {Object.entries(getTileYields(t))
              .filter(([k]) => ["science", "culture", "faith"].includes(k))
              .map(([k, v]) => k + " +" + v)
              .join(" / ")}
          </small>
        </div>
      )}
      {wonders.length > 0 && (
        <div className="hex-landmark">
          <h3>{tr("builtWonder")}</h3>
          {wonders.map((d) =>
            own ? (
              <WonderReport key={d.id} w={w} g={g} b={b} n={n} d={d} />
            ) : (
              entry(d)
            ),
          )}
        </div>
      )}
      {center && (
        <small>
          {tr("centerStrength")}{" "}
          <b>
            {rounded(defenseStrength(w, b, j, undefined, center).resistance)}
          </b>
        </small>
      )}
      {t.resource && (
        <div className="tile-row">
          <Seal name={t.resource} kind="Resource" />
          <div>
            <b>{t.resource}</b> / {resource && resource.category}{" "}
            {tr("resourceLabel")}
            <small>
              {tr("stock")} {n.stock[canonical(t.resource)] || 0}
              {(() => {
                const project = b.by[improvement(t.resource, water(t))];
                if (!project) return null;
                return (
                  <small>
                    {project.name} /{" "}
                    {project.requires.map((k) => b.by[k]?.name).join(", ")} /
                    Worker, Builder, Engineer or Automated Builder / Instant. Up
                    to {outputRate(g, b, n, t.resource)} per turn before reserve
                    and storage limits.{" "}
                    {extractionAccess(w, g, n, j)
                      ? "Assign a citizen or supply the outpost."
                      : "Requires territory or a connected outpost."}
                  </small>
                );
              })()}
              {commodity(t.resource) &&
                " / " +
                  b.by[improvement(t.resource, water(t))]?.name +
                  " / " +
                  (g.economy.depletion || commodity(t.resource)?.renewable
                    ? reserves(w, g, b, j).left
                    : E.unlimited)}
            </small>
          </div>
        </div>
      )}
      {units.length > 0 && (
        <>
          <h3>
            {tr("tileUnits")} · {units.length}
          </h3>
          {units.map(({ u, o, i }) => {
            const d = b.by[u.id];
            const armed = military(d),
              field = attackStrength(w, d, u, "field", undefined, {
                keep: keep(o, j),
              }),
              assault = attackStrength(w, d, u, "assault", undefined, {
                keep: keep(o, j),
              }),
              def = defenseStrength(
                w,
                b,
                j,
                u,
                site?.owner === o ? center : undefined,
              );
            const lead =
              firstDefender(
                b,
                o.units.filter((x) => x.at === j),
              ) === u;
            const row = (
              <>
                <GameIcon
                  style={rim(
                    g.nations.indexOf(o),
                    g.diplomacy.factions[o.factionId]?.color,
                  )}
                  src={icon(d, u.person)}
                  alt=""
                />
                <span>
                  {personName(b, u)} &middot; {o.name}
                  <small>
                    {o === n
                      ? tr("friendly")
                      : n.war.includes(g.nations.indexOf(o))
                        ? tr("enemy")
                        : tr("neutral")}{" "}
                    {armed && " / " + rank(u)}{" "}
                    {u.stance !== "ready" && tr(u.stance)}
                  </small>
                  <small>
                    HP {u.hp}/100 &middot; {tr("movement")} {u.mp}/
                    {allowance(d, o)} {armed && " / XP " + u.xp}
                  </small>
                  {(!!d.charges || !!u.person) && (
                    <small>
                      {tr("charges")} {u.charges}
                    </small>
                  )}
                </span>
              </>
            );
            return (
              <div className="hex-unit" key={g.nations.indexOf(o) + "-" + i}>
                {o === n ? (
                  <button
                    className="tile-row"
                    title={guide(d)}
                    onClick={() => choose(i)}
                  >
                    {row}
                  </button>
                ) : (
                  <div className="tile-row">{row}</div>
                )}
                <div className="hex-health">
                  <i
                    style={{
                      width: u.hp + "%",
                      background: u.hp < 40 ? "#ff8272" : "#62d6aa",
                    }}
                  />
                </div>
                {armed ? (
                  <>
                    {lead && (
                      <small className="hex-lead">{tr("garrisonLead")}</small>
                    )}
                    <div className="hex-stats">
                      {[
                        [tr("fieldValue"), rounded(field.power)],
                        [tr("siegeValue"), rounded(assault.power)],
                        [tr("hereDefense"), rounded(def.resistance)],
                        [tr("range"), d.range || 1],
                      ].map(([key, v]) => (
                        <span key={key}>
                          <b>{v}</b>
                          {key}
                        </span>
                      ))}
                    </div>
                    <details>
                      <summary>{tr("unitStats")}</summary>
                      <small>
                        {weapons(d)?.name} / {classGuide(d)}
                      </small>
                      <small>
                        Local estimates. Select an attack for command, weapon
                        and support modifiers.
                      </small>
                      <small>
                        {tr("basePower")} {field.base} / {tr("healthEffect")}{" "}
                        {rounded(field.health * 100)}%
                      </small>
                      {field.attackMods.length > 0 && (
                        <small>
                          {tr("fieldValue")} / {describe(field.attackMods)}
                        </small>
                      )}
                      {assault.attackMods.length > 0 && (
                        <small>
                          {tr("siegeValue")} / {describe(assault.attackMods)}
                        </small>
                      )}
                      <small>
                        {tr("baseDefense")} {def.base}{" "}
                        {def.fort > 0 && " / " + tr("walls") + " +" + def.fort}{" "}
                        / {describe(def.defenseMods)}
                      </small>
                      <small>{tr("situational")}</small>
                    </details>
                  </>
                ) : (
                  <small>
                    {d.domain === "Faith" ? (
                      <>
                        {u.alignment === undefined
                          ? "Local tradition"
                          : g.spirit.faiths[u.alignment]?.name ||
                            o.religion}{" "}
                        / {faithRank(u)} / {R.conviction} {u.resolve}/100 /{" "}
                        {R.power} {strength(w, g, b, o, u)}
                        <br />
                        {roleNote(u.id)}
                      </>
                    ) : (
                      <>
                        {tr("unitRole")} / {guide(d)}
                      </>
                    )}
                  </small>
                )}
              </div>
            );
          })}
        </>
      )}
      {site && site.owner === n && district?.id === "D5" && (
        <WorshipPanel w={w} g={g} b={b} c={site.city} tile />
      )}
      {site && district?.kind !== "Wonder" && (
        <>
          {district && (
            <div className="tile-row">
              <GameIcon accent={siteAccent} src={icon(district)} alt="" />
              {district.mods
                .map(
                  (m) =>
                    m.key +
                    " " +
                    (m.value > 0 ? "+" : "") +
                    m.value +
                    (m.op === "%" ? "%" : ""),
                )
                .join(" · ") || district.info}
            </div>
          )}
          <h3>
            {tr("structures")} · {structures.length}
          </h3>
          {structures.length ? (
            structures.map(entry)
          ) : (
            <small>{tr("emptyDistrict")}</small>
          )}
          {own &&
            site.city.queue
              .map((id) => b.by[id])
              .filter(inside)
              .map((d) => (
                <small key={d.id}>
                  {tr("turns")} · {d.name}
                </small>
              ))}
          {!district && Object.keys(site.city.sites).length > 0 && (
            <>
              <h3>{WS.sites}</h3>
              {Object.entries(site.city.sites)
                .filter(([, at]) => n.seen.includes(at))
                .map(([id, at]) => (
                  <button key={id} onClick={() => visit(at)}>
                    <GameIcon accent={siteAccent} alt="" src={icon(b.by[id])} />
                    {b.by[id].name} ›
                  </button>
                ))}
            </>
          )}
        </>
      )}
      <h3>
        {t.terrain} · {t.relief}
      </h3>
      {!water(t) && !peak(t) && (
        <small>
          {tr("defense")} / {describe(terrain(t))}
        </small>
      )}
      <small>{[t.biome, ...t.features].filter(Boolean).join(" · ")}</small>
      {t.start && (
        <small>
          {tr("startTile")} / {t.start}
        </small>
      )}
      {rivers.length > 0 && (
        <small>
          {tr("riverEdges")} / {rivers.join(" / ")}
        </small>
      )}
      {present && <AirportInfo {...{ w, g, n, b, j }} />}
      <TileDamage w={w} g={g} b={b} j={j} />
      {peak(t) && (
        <small>
          {g.tiles[j] === "I19"
            ? "Resort benefits apply automatically. No land passage."
            : g.tiles[j] === "I11"
              ? "Assign a citizen to work these terraces. No land passage."
              : g.roads[j] === "A5"
                ? broken(g, j, "A5")
                  ? "Tunnel damaged. Move an Engineer onto this peak to repair it. Occupants can leave."
                  : "Mountain Tunnel operational (1/1). Open to land units, freight and trade."
                : "Engineers and Automated Builders can climb here for " +
                  climbCost +
                  " MP. Research Railroads and build on this peak to open a land crossing."}
        </small>
      )}
      {g.tiles[j] === "I26" && (
        <small>
          {broken(g, j, "I26")
            ? "Airstrip offline. Send an Engineer or Automated Builder to repair it."
            : "Airstrip / Landing restores endurance, preserving spent movement."}
        </small>
      )}
      {g.roads[j] && !broken(g, j, g.roads[j]) && (
        <small>
          {tr("routeCost")} {b.by[g.roads[j]].move} /{" "}
          {getNeighbors(w, w.tiles[j]).some(
            (i) => n.seen.includes(i) && link(g, j, i),
          )
            ? tr("routeHint")
            : tr("routeIsolated")}
        </small>
      )}
      {[g.tiles[j], g.roads[j]].filter(Boolean).map((id) => entry(b.by[id]))}
      <small>
        {tr("baseTile")} ·{" "}
        {Object.entries(getTileYields(t))
          .filter(([, v]) => v)
          .map(([k, v]) => k + " +" + v)
          .join(" · ") || "—"}
      </small>

      {own && city && (
        <small>
          {tr(
            income(w, g, b, n, city).worked.includes(j)
              ? "working"
              : "unworked",
            { city: city.name },
          )}
        </small>
      )}
      {own && !t.wonder && !reserved && !site && !g.tiles[j] && (
        <div className="unit-guide">
          <b>{L.works}</b>
          {!n.known.includes(cfg.tech) ? (
            <small>
              {L.unlock}: {b.by[cfg.tech].name}
            </small>
          ) : works.length ? (
            <>
              <small>{L.cost}</small>
              {works.map((d) => (
                <button
                  key={d.id}
                  title={d.info}
                  disabled={n.gold < cfg.contract + d.cost}
                  onClick={() => improve(d.id)}
                >
                  <GameIcon width="22" alt="" src={icon(d)} />
                  {d.name} {cfg.contract + d.cost} &#9673;{" "}
                  <small>{d.info}</small>
                </button>
              ))}
            </>
          ) : (
            <small>{L.blocked}</small>
          )}
        </div>
      )}
      {advice && !t.wonder && !reserved && (
        <div className="tile-tip">
          <b>{tr("suggest")}</b>
          <p>{advice}</p>
          {next && city && (
            <button onClick={() => build(n.cities.indexOf(city), next.d)}>
              {tr("review")} ›
            </button>
          )}
        </div>
      )}
    </section>
  );
}
