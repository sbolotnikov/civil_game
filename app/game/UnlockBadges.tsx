import { GameIcon } from "./GameIcon";
import type { Def, Book } from "./rules";
import type { Nation, City } from "./engine";
import { extraNeeds, type Unlock } from "./researchRewards";
import { discovered, successor } from "./progression";
import { materials } from "./market";
import S from "../../public/locales/en/strategy.json";
import { icon } from "./Map";
import L from "../../public/locales/en/unlocks.json";
function fallback(e: React.SyntheticEvent<HTMLImageElement>) {
  if (!e.currentTarget.src.endsWith("/game/book.svg"))
    e.currentTarget.src = "/game/book.svg";
}
function src(x: Unlock) {
  return x.item ? icon(x.item) : x.image;
}
function title(x: Unlock) {
  return x.kind + " / " + x.name;
}
export function Badges({ items }: { items: Unlock[] }) {
  if (!items.length) return null;
  return (
    <span className="unlock-strip" aria-label={L.direct}>
      <span aria-hidden="true">&#10022;</span>
      {items.slice(0, 5).map((x) => (
        <GameIcon
          key={x.id}
          alt={x.name}
          title={title(x)}
          draggable={false}
          src={src(x)}
          onError={fallback}
        />
      ))}
      {items.length > 5 && (
        <span title={items.slice(5).map(title).join(", ")}>
          +{items.length - 5}
        </span>
      )}
    </span>
  );
}
export function Unlocks({
  retired,
  items,
  era,
  d,
  b,
  n,
  c,
}: {
  retired: (d: Def) => Def | undefined;
  items: Unlock[];
  era: Unlock[];
  d: Def;
  b: Book;
  n: Nation;
  c: City;
}) {
  function row(x: Unlock) {
    const newer = x.item && (successor(b, n, x.item.id) ?? retired(x.item));
    const needs = x.item ? extraNeeds(b, n, c, d, x.item) : [];
    return (
      <div className="unlock-row" key={x.id}>
        <GameIcon alt="" src={src(x)} onError={fallback} />
        <span>
          {x.name}{" "}
          {newer && (
            <small className="unlock-needs">
              Obsolete / replaced by {newer.name}
            </small>
          )}
          <small>
            {x.kind}
            {x.item?.cost ? " / " + x.item.cost : ""}
          </small>
          {x.item && materials(x.item).length > 0 && (
            <small>
              {S.supply} /{" "}
              {materials(x.item)
                .map((k) => (discovered(b, n, k) ? k : "?"))
                .join(" + ")}
            </small>
          )}
          {needs.length > 0 && (
            <small className="unlock-needs">
              {L.other} / {needs.join(", ")}
            </small>
          )}
        </span>
      </div>
    );
  }
  return (
    <div className="unlock-list">
      {items.length > 0 && (
        <>
          <h3>
            {L.direct} &middot; {items.length}
          </h3>
          {items.map(row)}
        </>
      )}
      {era.length > 0 && (
        <details>
          <summary>
            {L.era} / {b.balance.eras[d.era]} ({era.length})
          </summary>
          <small>{L.eraNote}</small>
          {era.map(row)}
        </details>
      )}
    </div>
  );
}
