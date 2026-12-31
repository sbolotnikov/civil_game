import { useState } from "react";
import type { World } from "../engine/model";
import { canonical } from "../engine/commodities";
import { getHexDistance } from "../engine/hex";
import { jurisdiction, type Game } from "./engine";
import { known } from "./diplomacy";
import { discovered } from "./progression";
import type { Book } from "./rules";
import words from "../../public/locales/en/finder.json";

export function surveyDeposits(w: World, g: Game, b: Book) {
  const n = g.nations[0],
    owner = jurisdiction(w, g);
  const rows = new Map<
    string,
    { j: number; distance: number; holder: string }[]
  >();
  for (const j of new Set(n.seen)) {
    const t = w.tiles[j];
    if (!t?.resource || !discovered(b, n, t.resource)) continue;
    const name = canonical(t.resource),
      holder = owner(j)?.n;
    const distance = Math.min(
      ...n.cities.map((c) => getHexDistance(w, t, w.tiles[c.at])),
    );
    const deposits = rows.get(name) ?? [];
    deposits.push({
      j,
      distance,
      holder: !holder
        ? words.free
        : holder === n
          ? words.own
          : known(g, n.factionId, holder.factionId)
            ? holder.name
            : words.foreign,
    });
    rows.set(name, deposits);
  }
  for (const deposits of rows.values())
    deposits.sort((a, b) => a.distance - b.distance || a.j - b.j);
  return rows;
}
export function Finder({
  rows,
  resource,
  choose,
  jump,
  target,
}: {
  rows: ReturnType<typeof surveyDeposits>;
  resource: string;
  choose: (name: string) => void;
  jump: (j: number) => void;
  target: number;
}) {
  const [query, search] = useState("");
  const names = [...rows.keys()]
    .sort()
    .filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()));
  const list = rows.get(resource) ?? [],
    index = list.findIndex((x) => x.j === target);
  const move = (step: number) =>
    jump(list[index < 0 ? 0 : (index + step + list.length) % list.length].j);
  return (
    <details
      className="deposit-finder"
      open={!!resource || undefined}
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          choose("");
          search("");
        }
      }}
    >
      <summary>
        {words.title}
        {list.length ? " / " + resource + " (" + list.length + ")" : ""}
      </summary>
      <input
        type="search"
        aria-label={words.search}
        placeholder={words.search}
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <div className="deposit-options">
        {names.map((name) => (
          <button
            key={name}
            aria-pressed={name === resource}
            onClick={() => {
              choose(name);
              jump(rows.get(name)![0].j);
            }}
          >
            <img
              alt=""
              src={"/resources/" + encodeURIComponent(name) + ".svg"}
            />
            {name}
            <b>{rows.get(name)!.length}</b>
          </button>
        ))}
        {!names.length && <small>{words.none}</small>}
      </div>
      {!!list.length && (
        <>
          <div className="deposit-nav">
            <button aria-label={words.prev} onClick={() => move(-1)}>
              &#8592;
            </button>
            <strong>
              {index >= 0 ? index + 1 + " / " : ""}
              {list.length} {words.known}
            </strong>
            <button aria-label={words.next} onClick={() => move(1)}>
              &#8594;
            </button>
          </div>
          {index >= 0 ? (
            <button onClick={() => jump(target)}>
              #{target} / {list[index].holder}
              <small>
                {list[index].distance} {words.distance}
              </small>
            </button>
          ) : (
            <button onClick={() => move(1)}>{words.locate}</button>
          )}
        </>
      )}
    </details>
  );
}
