import abilities from "../../public/rules/wonderAbilities.json";
import { useState } from "react";
import type { World } from "../engine/model";
import {
  era,
  price,
  income,
  type Game,
  type Nation,
  type City,
} from "./engine";
import { stats, type Def, type Book } from "./rules";
import { visitorsFrom, collection } from "./heritage";
import { wonderRequirement } from "./wonderSites";
import {
  mountainBenefits,
  mountainYields,
  mountainRate,
  wonderTourism,
  tourismBase,
  working,
} from "./wonderEffects";
import heritage from "../../public/rules/heritage.json";
import routes from "../../public/rules/caravans.json";

const signed = (x: number) => (x > 0 ? "+" : "") + Number(x.toFixed(2));
const conditions: Record<string, string> = {
  border: "foreign city within 6 hexes",
  Desert: "working Desert",
  coldWorked: "working Tundra or Snow",
  domestic: "active domestic caravan endpoint",
  space: "producing a spacecraft",
};
function special(d: Def, b: Book) {
  switch (d.id) {
    case "W2":
      return (
        "Empire / +" +
        abilities.charges +
        " charge for newly trained civilians with charges"
      );
    case "W6":
      return (
        "Empire / +" +
        routes.slots.W6 +
        " caravan slots and up to " +
        abilities.internationalRoutes +
        " international routes (shared with " +
        (b.by.B86?.name ?? "B86") +
        ")"
      );
    case "W7":
      return (
        "Empire / +" + abilities.navalMovement + " movement for naval units"
      );
    case "W13":
      return (
        "Once on completion / +" +
        abilities.population +
        " population in every existing city"
      );
    case "W17":
      return "Empire / +" + abilities.wildcards + " wildcard policy slot";
    case "W26":
      return "Empire / each point of Canal Logistics adds one caravan range";
    case "W14":
      return (
        "Empire / per adjacent mountain, " +
        Object.entries(mountainYields)
          .map(
            ([id, k]) => (b.by[id]?.name ?? id) + " +" + mountainRate + " " + k,
          )
          .join(", ")
      );
    default:
      return "";
  }
}
type Props = { w: World; g: Game; b: Book; n: Nation; d: Def };
// Compare the same turn without this Wonder. Keep all tile assignments and the real save intact.
export function contributions({ w, g, b, n, d }: Props, host: City) {
  const removed = { ...host, built: host.built.filter((id) => id !== d.id) };
  const other = {
    ...n,
    cities: n.cities.map((x) => (x === host ? removed : x)),
  };
  const copy = { ...g, nations: g.nations.map((x) => (x === n ? other : x)) };
  return n.cities.flatMap((c, i) => {
    const a = income(w, g, b, n, c),
      o = other.cities[i],
      z = income(w, copy, b, other, o);
    const changes = stats.flatMap((k) => {
      const v =
        k === "Production"
          ? a.economy.production - z.economy.production
          : a.y[k] - z.y[k];
      return Math.abs(v) > 0.0001 ? [signed(v) + " " + k] : [];
    });
    const visitors =
      visitorsFrom(g, b, n, c, a.land, a.y.Tourism) -
      visitorsFrom(copy, b, other, o, z.land, z.y.Tourism);
    if (visitors) changes.push(signed(visitors) + " visitors");
    const adjacency =
      d.id === "W14"
        ? mountainBenefits(w, g, b, n, c).map(
            (x) => b.by[x.id].name + " " + signed(x.value) + " " + x.key,
          )
        : [];
    return changes.length || adjacency.length
      ? [{ city: c.name, changes, adjacency }]
      : [];
  });
}
export function WonderReport(props: Props) {
  const { w, g, b, n, d } = props,
    [expanded, set] = useState(false);
  const host = n.cities.find((c) => c.built.includes(d.id)),
    active = host && working(g, b, n, host, d.id);
  const slot = heritage.slots[d.id as keyof typeof heritage.slots],
    ability = special(d, b);
  const rows = host && expanded ? contributions(props, host) : [];
  return (
    <details
      className="wonder-report"
      onToggle={(e) => set(e.currentTarget.open)}
    >
      <summary>
        {host
          ? d.name + " / " + (active ? "Active" : "Offline")
          : "Requirements & potential effects"}
      </summary>
      <small>
        {price(w, g, b, n, d)} Production /{" "}
        {d.requires.map((id) => b.by[id].name).join(", ") || "No prerequisite"}
      </small>
      <small>
        Unique worldwide. Free city tile without resources.{" "}
        {wonderRequirement(d.id)}
      </small>
      <strong>Potential</strong>
      {d.mods.map((m, i) => (
        <small key={i}>
          {m.scope === "empire" ? "All cities" : "Local"} /{" "}
          {m.op === "*" ? "x" + m.value : signed(m.value)}
          {m.op === "%" ? "%" : ""} {m.key}
          {m.condition
            ? " when " + (conditions[m.condition] || m.condition)
            : ""}
        </small>
      ))}
      <small>
        Local / +{tourismBase} Tourism, +1 per era past the Wonder's era (
        {signed(wonderTourism(era(b, n), d))} at your current era, plus listed
        bonuses)
      </small>
      <small>
        Great Works /{" "}
        {slot
          ? (host ? collection(g, host, d.id).length + "/" : "") +
            slot[1] +
            " " +
            slot[0]
          : "0 slots"}
      </small>
      {ability && <small>{ability}</small>}
      {host && expanded && (
        <>
          <strong>Current contribution / turn</strong>
          {active && ability && (
            <small>
              {d.id === "W13"
                ? "Population granted at completion only"
                : ability}
            </small>
          )}
          {rows.map((r, i) => (
            <div key={i}>
              <b>{r.city}</b>
              <small>{r.changes.join(", ") || "No net change"}</small>
              {!!r.adjacency.length && (
                <small>
                  Includes {r.adjacency.join(", ")} before modifiers
                </small>
              )}
            </div>
          ))}
          {!rows.length && <small>No yield change</small>}
          <small>Includes housed works, collections and city modifiers.</small>
        </>
      )}
    </details>
  );
}
