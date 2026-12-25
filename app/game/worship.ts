import type { City, Game, Nation } from "./engine";
import type { Book } from "./rules";
import { online } from "./condition";
import rules from "../../public/rules/worship.json";
export const worshipRules = rules;
const traditions: Record<string, string[]> = rules.traditions;
const recruit: Record<string, number> = rules.recruit;
export const advanced = [...Object.values(traditions).flat(), ...rules.common];
export const institutions = ["B1", "B2", "B3", "B4", ...advanced];
export const dominant = (c: City) =>
  Number(
    Object.keys(c.followers).find((k) => c.followers[k] > c.pop / 2) ?? -1,
  );
export const fits = (name: string, id: string) =>
  rules.common.includes(id) ||
  !!Object.entries(traditions).find(
    ([key, ids]) =>
      key.toLowerCase() === name.trim().toLowerCase() && ids.includes(id),
  );
export const sizeOfDistrict = (c: City) =>
  c.built.some((id) => advanced.includes(id))
    ? "large"
    : c.built.includes("B3")
      ? "medium"
      : "small";
export type RecordOfWorship = { faith: number; turn: number; era: number };
export function remember(g: Game, b: Book, n: Nation, c: City, legacy = false) {
  if (c.sites.D5 != null) {
    for (const id of institutions) {
      if (!c.built.includes(id)) continue;
      const before = c.at + ":" + id,
        after = c.sites.D5 + ":" + id;
      if (g.damage[before] && before !== after) {
        if (!g.damage[after] || g.damage[before].hp < g.damage[after].hp)
          g.damage[after] = g.damage[before];
        delete g.damage[before];
        if (c.repair === before) c.repair = after;
      }
      for (const key of ["staff", "locks"] as const)
        if (c[key][id]) {
          c[key].D5 = (c[key].D5 || 0) + c[key][id];
          delete c[key][id];
        }
    }
  }
  const m = dominant(c),
    old = g.spirit.cities[c.at]?.shrine;
  for (const id of c.built) {
    if (!institutions.includes(id) || c.sanctuaries[id]) continue;
    const faith =
      legacy && advanced.includes(id)
        ? ([old, m, ...Object.keys(g.spirit.faiths).map(Number)].find(
            (k) => k !== undefined && fits(g.spirit.faiths[k]?.name || "", id),
          ) ?? -1)
        : g.spirit.faiths[m]
          ? m
          : -1;
    c.sanctuaries[id] = {
      faith,
      turn: legacy ? 0 : g.turn,
      era: legacy
        ? b.by[id].era
        : Math.max(0, ...n.known.map((k) => b.by[k].era)),
    };
  }
}
export function ministry(g: Game, b: Book, n: Nation, c: City) {
  const m = dominant(c),
    faith = g.spirit.faiths[m],
    off = n.ledger.off[c.at] || [],
    enabled = g.spirit.rules.mode !== "Disabled";
  const ready = (id: string) =>
    enabled &&
    c.built.includes(id) &&
    !b.by[id]?.disabled &&
    !off.includes(id) &&
    online(g, b, c, id);
  const district = ready("D5") && c.sites.D5 != null,
    shrine = district && ready("B2"),
    temple = shrine && ready("B3");
  const halls = c.built.filter((k) => advanced.includes(k));
  const active =
    temple && faith
      ? halls.find((k) => c.sanctuaries[k]?.faith === m && ready(k))
      : undefined;
  const stage = active ? 3 : temple ? 2 : shrine ? 1 : 0;
  const status = (id: string) => {
    if (!ready(id)) return "Offline";
    if (id === "D5") return district ? "Open" : "Offline";
    if (!district) return "District unavailable";
    if (id === "B3" && !shrine) return "Shrine unavailable";
    if ((id === "B4" || advanced.includes(id)) && !temple)
      return "Temple unavailable";
    if (!advanced.includes(id)) return "Open";
    if (id === active) return "Active";
    return c.sanctuaries[id]?.faith !== m &&
      c.followers[c.sanctuaries[id]?.faith] > 0
      ? "Minority"
      : "Heritage";
  };
  const full = (id: string) =>
    !institutions.includes(id) && id !== "D5"
      ? online(g, b, c, id)
      : ["Open", "Active"].includes(status(id));
  const slots = rules.slots[stage],
    priests = Math.min(c.staff.D5 || 0, slots);
  const pressure = faith
    ? rules.pressure[stage] + priests * rules.priestPressure
    : 0;
  const minority = halls.some((k) => status(k) === "Minority"),
    heritage = halls.some((k) => status(k) === "Heritage");
  return {
    district,
    shrine,
    temple,
    active,
    stage,
    halls,
    status,
    full,
    slots,
    priests,
    pressure,
    minority,
    heritage,
  };
}
export function worshipLock(g: Game, b: Book, n: Nation, c: City, id: string) {
  const required = recruit[id];
  if (!required && !institutions.includes(id)) return "";
  const x = ministry(g, b, n, c);
  if (!x.district) return "Requires an operating Religious District";
  if (required)
    return x.stage >= required
      ? ""
      : "Requires an operating " +
          ["", "Shrine", "Temple", "Worship Building"][required];
  if (id === "B1" || id === "B2") return "";
  if (!x.shrine) return "Requires an operating Shrine";
  if (id === "B3") return "";
  if (!x.temple) return "Requires an operating Temple";
  if (id === "B4") return "";
  const f = g.spirit.faiths[dominant(c)];
  if (!f) return "Requires a majority religion";
  if (!fits(f.name, id))
    return (
      "Requires " +
      Object.keys(traditions)
        .filter((k) => fits(k, id))
        .join(" or ")
    );
  if (x.halls.some((k) => c.sanctuaries[k]?.faith === dominant(c)))
    return "Worship building already established";
  if (x.halls.length >= rules.capacity)
    return "Historical building limit reached";
  return "";
}
export function watchReligion(g: Game, b: Book) {
  const before = new Map(
    g.nations.flatMap((n) =>
      n.cities.map(
        (c) =>
          [
            c.at,
            { followers: { ...c.followers }, pop: c.pop, m: dominant(c) },
          ] as const,
      ),
    ),
  );
  return (next: Game) => {
    for (const n of next.nations)
      for (const c of n.cities) {
        const prev = before.get(c.at),
          m = dominant(c);
        if (!prev || prev.m === m) continue;
        const name = (id: number) =>
          next.spirit.faiths[id]?.name || "No majority";
        const describe = (city: City) => {
          const x = ministry(next, b, n, city),
            f = next.spirit.faiths[dominant(city)];
          const base = city.built
            .filter((k) => advanced.includes(k) && x.full(k))
            .reduce(
              (s, k) =>
                s +
                b.by[k].mods
                  .filter((mod) => mod.key === "Faith")
                  .reduce((t, a) => t + a.value, 0),
              0,
            );
          const limited =
            x.minority &&
            (next.spirit.policies[next.nations.indexOf(n)] ?? "Tolerance") ===
              "Tolerance"
              ? rules.minorityFaith
              : 0;
          return (
            base +
            limited +
            " worship Faith / " +
            x.pressure +
            " pressure / " +
            x.halls.map((id) => b.by[id].name + " " + x.status(id)).join(", ") +
            (x.halls.length ? " / " : "") +
            (x.active
              ? "Reformer unlocked by building"
              : "No Reformer training") +
            (f
              ? " / Eligible designs: " +
                (advanced
                  .filter(
                    (k) =>
                      !city.built.includes(k) &&
                      !worshipLock(next, b, n, city, k),
                  )
                  .map((k) => b.by[k].name)
                  .join(", ") || "none")
              : "")
          );
        };
        const old = { ...c, followers: prev.followers, pop: prev.pop };
        c.conversion =
          "Turn " +
          next.turn +
          " / " +
          name(prev.m) +
          " (" +
          describe(old) +
          ") -> " +
          name(m) +
          " (" +
          describe(c) +
          ")";
        c.history.push(c.conversion);
        if (n === next.nations[0]) next.log.push(c.name + " / " + c.conversion);
      }
  };
}
