import { World, getTileYields, water, peak } from "../engine/model";
import { getHexDistance } from "../engine/hex";
import { Game, territory, income, price, reason } from "./engine";
import { Book, Def } from "./rules";
import { icon } from "./Map";
import { guide, say as tr } from "./text";
import { military } from "./battle";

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
      <img src={icon(d)} alt="" />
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
  w,
  g,
  b,
  j,
  close,
  choose,
  visit,
  build,
}: {
  w: World;
  g: Game;
  b: Book;
  j: number;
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
  if (!visible)
    return (
      <section className="tile-info">
        {exit}
        <strong>{tr("unknown")}</strong>
        <p>{tr("exploreHint")}</p>
      </section>
    );
  const site = tileSite(g, j),
    district = site?.district ? b.by[site.district] : undefined;
  const city =
    site?.city ??
    g.nations
      .flatMap((o) => o.cities)
      .find((c) => territory(w, g, c).includes(j));
  const owner = city && g.nations.find((o) => o.cities.includes(city));
  const own = city && n.cities.includes(city);
  const inside = (d: Def) =>
    d.kind === "Building"
      ? (d.district || "") === (district?.name || "")
      : !district && d.kind === "Wonder";
  const contents = site?.city.built.map((id) => b.by[id]).filter(inside) ?? [];
  const units = g.nations.flatMap((o) =>
    o.units.flatMap((u, i) => (u.at === j ? [{ o, u, i }] : [])),
  );
  const supply = b.items.find(
    (d) => d.kind === "Supply" && d.name === t.resource,
  );
  const need = supply?.requires.find((id) => !n.known.includes(id));
  const projects =
    own && site && city
      ? b.items
          .filter(
            (d) =>
              d.kind === "Building" &&
              inside(d) &&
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
  const next = projects[0];
  const advice = next
    ? next.lock
      ? tr("needs", { name: next.d.name, requirement: next.lock })
      : tr("project", { name: next.d.name, cost: next.cost })
    : need
      ? tr("supplyHint", { name: b.by[need].name })
      : t.resource
        ? tr("resourceHint", { name: t.resource })
        : own && !site && !g.tiles[j] && !water(t)
          ? tr("workerTip")
          : !city &&
              !water(t) &&
              !peak(t) &&
              g.nations.every((o) =>
                o.cities.every((c) => getHexDistance(w, w.tiles[c.at], t) >= 3),
              )
            ? tr("settleHint")
            : "";
  return (
    <section className="tile-info" aria-label={tr("tile", { id: j })}>
      {exit}
      <small>
        {tr("tile", { id: j })}
        {owner && " · " + owner.name}{" "}
        {city && n.seen.includes(city.at) && city.name}
      </small>
      <strong>{district?.name ?? (site ? tr("center") : t.terrain)}</strong>
      {site && (
        <small>
          {site.city.name} · ♥ {site.city.hp ?? 100} · {site.city.pop} ♟
        </small>
      )}
      {units.length > 0 && (
        <>
          <h3>
            {tr("tileUnits")} · {units.length}
          </h3>
          {units.map(({ u, o, i }) => {
            const d = b.by[u.id];
            const row = (
              <>
                <img src={icon(d)} alt="" />
                <span>
                  {d.name} · {o.name}
                  <small>
                    ♥ {u.hp} · {tr("movement")} {u.mp} · XP {u.xp}
                  </small>
                  {military(d) && (
                    <small>
                      {tr("power")} {d.ranged || d.str} · {tr("range")}{" "}
                      {d.range || 1}
                    </small>
                  )}
                  {!!d.charges && (
                    <small>
                      {tr("charges")} {u.charges}
                    </small>
                  )}
                </span>
              </>
            );
            return o === n ? (
              <button
                className="tile-row"
                title={guide(d)}
                key={i}
                onClick={() => choose(i)}
              >
                {row}
              </button>
            ) : (
              <div key={o.name + i} className="tile-row">
                {row}
              </div>
            );
          })}
        </>
      )}
      {site && (
        <>
          {district && (
            <div className="tile-row">
              <img src={icon(district)} alt="" />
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
            {tr("structures")} · {contents.length}
          </h3>
          {contents.length ? (
            contents.map(entry)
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
              <h3>{tr("districts")}</h3>
              {Object.entries(site.city.sites)
                .filter(([, at]) => n.seen.includes(at))
                .map(([id, at]) => (
                  <button key={id} onClick={() => visit(at)}>
                    <img alt="" src={icon(b.by[id])} />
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
      <small>{[t.biome, ...t.features].filter(Boolean).join(" · ")}</small>
      {t.resource && (
        <div className="tile-row">
          <img
            src={"/resources/" + encodeURIComponent(t.resource) + ".svg"}
            alt=""
          />
          {t.resource} · {tr("stock")} {n.stock[t.resource] || 0}
        </div>
      )}
      {t.wonder && (
        <div className="tile-row">
          <img
            alt=""
            src={"/wonders/" + encodeURIComponent(t.wonder) + ".svg"}
          />
          {t.wonder}
        </div>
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
      {advice && (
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
