import data from "../../public/rules/commodities.json";
import aliases from "../../public/rules/mergers.json";
import improvements from "../../public/rules/Improvement.json";
import supplies from "../../public/rules/Supply.json";
import cities from "../../public/rules/cities.json";
export const categories = [
  "Strategic",
  "Industrial",
  "Energy",
  "Bonus",
  "Luxury",
] as const;
export type Category = (typeof categories)[number];
export type Commodity = typeof data.Iron & {
  category: Category;
  name: string;
  icon: string;
  description: string;
  discovery: string[];
  extraction: string[];
  tradeable: boolean;
  stockable: boolean;
};
export const commodities = new Map<string, Commodity>();
for (const [name, d] of Object.entries(data)) {
  const imp = improvements.find((x) => x.id === d.improvement)!;
  if (!categories.some((x) => x === d.category)) throw Error(name);
  commodities.set(name, {
    ...d,
    name,
    category: d.category as Category,
    icon: "/resources/" + encodeURIComponent(name) + ".svg",
    description: d.tags.join(", "),
    discovery: supplies.find((x) => x.id === d.id)!.requires,
    extraction: imp.requires,
    tradeable: true,
    stockable: true,
  });
}
export const canonical = (key: string) =>
  Object.hasOwn(aliases, key) ? aliases[key as keyof typeof aliases] : key;
export const commodity = (key: string) => commodities.get(canonical(key));
export function improvement(key: string, wet = false) {
  const d = commodity(key);
  if (!d) return "";
  if (key !== d.name) {
    const legacy = Object.entries(cities.resources).find(([, values]) =>
      values.split(" ").includes(key.replaceAll(" ", "_")),
    );
    if (legacy) return legacy[0];
  }
  return wet && d.improvement === "I14" ? "I15" : d.improvement;
}
export function compatible(key: string, id: string, wet = false) {
  const imp = improvement(key, wet);
  return (
    !!imp &&
    (imp === id ||
      (imp === "I1" && ["I16", "I11"].includes(id)) ||
      (imp === "I7" && id === "I25"))
  );
}
