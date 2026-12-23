import type { City } from "./engine";
import type { Book } from "./rules";
export const assigned = (c: City) =>
  Object.values(c.staff).reduce((sum, v) => sum + v, 0);
export function job(c: City, b: Book, id: string) {
  if (id === "city")
    return {
      count: c.specialists - assigned(c),
      limit: c.pop,
      key: c.focus || "Science",
    };
  const d = b.by[id];
  if (d?.kind !== "District" || !c.built.includes(id) || c.sites[id] == null)
    return;
  const buildings = c.built.filter(
    (k) => b.by[k]?.kind === "Building" && b.by[k].district === d.name,
  ).length;
  return {
    count: c.staff[id] || 0,
    limit: Math.min(3, 1 + buildings),
    key: d.mods[0]?.key || "Production",
  };
}
export function trimStaff(c: City) {
  let remaining = c.specialists;
  for (const [id, count] of Object.entries(c.staff)) {
    const keep = Math.min(remaining, count);
    if (keep) c.staff[id] = keep;
    else delete c.staff[id];
    remaining -= keep;
  }
  c.manual = c.manual.slice(0, c.pop - c.specialists);
}
export function assign(c: City, b: Book, id: string, delta: 1 | -1) {
  const slot = job(c, b, id);
  if (
    !slot ||
    slot.count + delta < 0 ||
    slot.count + delta > slot.limit ||
    c.specialists + delta > c.pop
  )
    return false;
  if (id !== "city") {
    if (slot.count + delta) c.staff[id] = slot.count + delta;
    else delete c.staff[id];
  }
  c.specialists += delta;
  trimStaff(c);
  return true;
}
export function toggleWorker(c: City, j: number) {
  if (j === c.at) return;
  c.manual = c.manual.includes(j)
    ? c.manual.filter((i) => i !== j)
    : [j, ...c.manual].slice(0, c.pop - c.specialists);
}
export function automate(c: City) {
  c.manual = [];
  c.specialists = 0;
  c.staff = {};
}
