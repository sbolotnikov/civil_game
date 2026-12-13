import ui from "../../public/locales/en/ui.json";
import notes from "../../public/locales/en/notes.json";
export function labelText(key: string) {
  return (ui as Record<string, string>)[key] ?? key;
}
export function translateNote(d: Def) {
  const entry = (notes as Record<string, { info: string; boost?: string }>)[
    d.id
  ];
  return entry ? { ...d, ...entry } : d;
}
import words from "../../public/locales/en/orders.json";
import type { Def } from "./rules";
export function say(
  key: keyof typeof words,
  vars: Record<string, string | number> = {},
) {
  return words[key].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}
export function guide(d: Def) {
  const special: Record<string, keyof typeof words> = {
    U1: "gather",
    U2: "worker",
    U3: "worker",
    U4: "city",
    U5: "trader",
    U6: "trader",
    U7: "worker",
    U8: "survey",
    U9: "digHint",
    U10: "envoyHint",
    U11: "parkHint",
    U12: "restoreHint",
    U13: "worker",
    U14: "spaceHint",
    U49: "fishHint",
    U51: "tradeShip",
    U57: "tradeShip",
    U67: "colony",
  };
  return say(
    special[d.id] ??
      (d.domain === "Faith" ? "faith" : d.str ? "war" : "supply"),
  );
}
