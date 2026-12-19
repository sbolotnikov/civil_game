import { discovered } from "./progression";
import { missing } from "./market";
import S from "../../public/locales/en/strategy.json";
import { tracks, type Book, type Def } from "./rules";
import type { City, Nation } from "./engine";
import config from "../../public/rules/cities.json";
import L from "../../public/locales/en/unlocks.json";
export type Unlock = {
  id: string;
  name: string;
  kind: string;
  item?: Def;
  image?: string;
};
export function unlockIndex(b: Book) {
  const direct = new Map<string, Unlock[]>(),
    byEra = Array.from({ length: 10 }, () => [] as Unlock[]);
  function add(key: string, item: Unlock) {
    const group = direct.get(key) ?? [];
    if (!group.some((x) => x.id === item.id)) group.push(item);
    direct.set(key, group);
  }
  for (const item of b.items) {
    if (item.disabled || tracks.includes(item.kind)) continue;
    const entry = {
      id: item.id,
      name: item.name,
      kind: (L as Record<string, string>)[item.kind] || item.kind,
      item,
    };
    for (const id of item.requires)
      if (tracks.includes(b.by[id]?.kind)) add(id, entry);
    if (
      !item.requires.length &&
      item.cost &&
      ["Unit", "Building", "District", "Wonder"].includes(item.kind)
    )
      byEra[item.era].push(entry);
  }
  for (const [key, name, image] of [
    ["T13", L.T13, "ship"],
    ["T45", L.T45, "unit"],
    ["T112", L.T112, "rocket"],
    ["T114", L.T114, "leaf"],
    ["T118", S.end, "rocket"],
    ["C9", L.C9, "gold"],
    [config.tech, L.contract, "gear"],
    ["R3", L.R3, "faith"],
  ]) {
    add(key, {
      id: "action-" + image,
      name,
      kind: L.ability,
      image: "/game/" + image + ".svg",
    });
  }
  for (const d of b.items) {
    if (!["Tech", "Civic"].includes(d.kind) || d.disabled) continue;
    for (const [i, m] of d.mods.entries()) {
      if (
        m.key === (d.kind === "Tech" ? "Science" : "Culture") &&
        m.op === "+" &&
        !m.condition
      )
        continue;
      const cond = m.condition,
        place = cond
          ? b.by[cond]?.name || (S as Record<string, string>)[cond] || cond
          : "";
      const name =
        (m.value > 0 ? "+" : "") +
        m.value +
        (m.op === "%" ? "%" : "") +
        " " +
        m.key +
        (place ? " / " + place : "");
      const symbol =
        (
          {
            Production: "gear",
            Science: "flask",
            Health: "health",
            Gold: "gold",
            Stability: "shield",
            Pollution: "leaf",
            Housing: "city",
            Tourism: "gem",
            Food: "pot",
            Influence: "temple",
          } as Record<string, string>
        )[m.key] || "book";
      add(d.id, {
        id: "bonus-" + i,
        kind: S.bonus,
        name,
        image: "/game/" + symbol + ".svg",
      });
    }
  }
  return { direct, byEra };
}
export function extraNeeds(
  b: Book,
  n: Nation,
  c: City,
  advance: Def,
  item: Def,
) {
  const known = new Set([...n.known, ...c.built, advance.id]);
  const needs = item.requires
    .filter((x) => !known.has(x))
    .map((i) => b.by[i].name);
  if (item.district && !c.built.some((k) => b.by[k].name === item.district))
    needs.push(item.district);
  needs.push(...missing(n, item).map((k) => (discovered(b, n, k) ? k : "?")));
  if (item.terrain) needs.push(item.terrain);
  if (
    ["Unit", "Building", "District", "Wonder"].includes(item.kind) &&
    item.era > Math.max(advance.era, ...n.known.map((k) => b.by[k].era))
  )
    needs.push(b.balance.eras[item.era]);
  return [...new Set(needs)];
}
