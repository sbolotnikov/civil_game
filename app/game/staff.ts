import { ministry, institutions } from "./worship";
import type { City, Game } from "./engine";
import type { Book } from "./rules";
import { online } from "./condition";
import cfg from "../../public/rules/workforce.json";
export const assigned = (c: City) =>
  Object.values(c.staff).reduce((s, v) => s + v, 0);
const sites: Record<string, string> = cfg.sites,
  extra: Record<string, number> = cfg.extra;
export const priorities = [
  "",
  "Growth",
  "Production",
  "Gold",
  "Science",
  "Culture",
  "Faith",
  "Happiness",
  "Stability",
  "Recovery",
  "Military",
  "Food",
];
export function job(c: City, b: Book, id: string, g?: Game) {
  const n = g?.nations.find((o) => o.cities.some((x) => x.at === c.at));
  const on = (k: string) =>
    !b.by[k]?.disabled &&
    (!g || (online(g, b, c, k) && !n?.ledger.off[c.at]?.includes(k)));
  if (id === "city") {
    const key = [
      "Food",
      "Production",
      "Science",
      "Culture",
      "Faith",
      "Gold",
    ].includes(c.focus)
      ? c.focus
      : "Science";
    return {
      count: Math.max(0, c.specialists - assigned(c)),
      limit: cfg.centerSlots,
      key,
      role: "Apprentice",
      amount: cfg.centerYield,
      points: 0,
      person: "",
      providers: ["Center"],
    };
  }
  const d = b.by[id];
  if (!d || !c.built.includes(id)) return;
  const district = d.kind === "District",
    parent = d.district
      ? Object.keys(c.sites).find((k) => b.by[k]?.name === d.district)
      : undefined;
  if ((district && c.sites[id] == null) || parent) return;
  const role =
    sites[id] ||
    (!district && d.district
      ? sites[
          b.items.find((x) => x.kind === "District" && x.name === d.district)
            ?.id || ""
        ]
      : "");
  if (!role) return;
  const [key, amount, person, points] =
    cfg.roles[role as keyof typeof cfg.roles];
  const providers = [
    id,
    ...(district
      ? c.built.filter(
          (k) => b.by[k]?.kind === "Building" && b.by[k].district === d.name,
        )
      : []),
  ];
  const office = g && n && id === "D5" ? ministry(g, b, n, c) : undefined;
  const usable =
    on(id) && (role !== "Medic" || !n || n.known.includes(cfg.medicalTech))
      ? providers.filter((k) => on(k) && (!office || office.full(k)))
      : [];
  return {
    role,
    count: c.staff[id] || 0,
    key: String(key),
    amount: Number(amount),
    person: String(person),
    points: Number(points),
    providers: usable,
    limit: office
      ? office.slots
      : g && institutions.includes(id)
        ? 0
        : Math.min(
            cfg.maxSlots,
            usable.reduce(
              (v, k) =>
                v +
                (k === id && district ? cfg.districtSlots : cfg.buildingSlots) +
                (extra[k] || 0),
              0,
            ),
          ),
  };
}
export function workforce(c: City, b: Book, g: Game) {
  const jobs = ["city", ...Object.keys(c.staff)].flatMap((id) => {
    const row = job(c, b, id, g);
    return row && row.count
      ? [{ id, ...row, count: Math.min(row.count, row.limit) }]
      : [];
  });
  return { jobs, count: jobs.reduce((s, x) => s + x.count, 0) };
}
export function trimStaff(c: City) {
  let remaining = Math.min(c.pop, c.specialists),
    center = Math.max(0, c.specialists - assigned(c));
  const keep: Record<string, number> = {};
  const entries = [...Object.entries(c.staff), ["city", center] as const];
  const preferred = (id: string) => {
    const role = sites[id] as keyof typeof cfg.roles;
    const key = cfg.roles[role]?.[0];
    return Number(
      key === c.focus ||
        (c.focus === "Growth" && key === "Food") ||
        (c.focus === "Military" && key === "Production"),
    );
  };
  entries.sort(([a], [b]) => preferred(b) - preferred(a));
  const reserved = entries.reduce(
    (s, [id, count]) => s + Math.min(count, c.locks[id] || 0),
    0,
  );
  remaining = Math.min(remaining, Math.max(reserved, c.pop - c.pins.length));
  for (const locked of [true, false])
    for (const [id, count] of entries) {
      const taken = keep[id] || 0,
        v = Math.min(
          remaining,
          (locked ? Math.min(c.locks[id] || 0, count) : count) - taken,
        );
      if (v > 0) keep[id] = taken + v;
      remaining -= Math.max(0, v);
    }
  const total = Object.values(keep).reduce((a, x) => a + x, 0);
  for (const id of Object.keys(c.locks)) {
    const v = Math.min(keep[id] || 0, c.locks[id]);
    if (v) c.locks[id] = v;
    else delete c.locks[id];
  }
  delete keep.city;
  c.staff = keep;
  c.specialists = total;
  c.manual = [...new Set([...c.pins, ...c.manual])]
    .filter((j) => j !== c.at)
    .slice(0, c.pop - total);
  c.pins = c.pins.filter((j) => c.manual.includes(j));
}
export function reconcileWorkers(c: City, b: Book, g: Game, land: number[]) {
  const { jobs, count } = workforce(c, b, g);
  c.specialists = count;
  c.staff = Object.fromEntries(
    jobs.filter((j) => j.id !== "city" && j.count).map((j) => [j.id, j.count]),
  );
  c.pins = [...new Set(c.pins)].filter((j) => land.includes(j) && j !== c.at);
  c.manual = c.manual.filter((j) => land.includes(j));
  const locked = jobs.reduce(
    (s, x) => s + Math.min(x.count, c.locks[x.id] || 0),
    0,
  );
  c.specialists = Math.min(
    c.specialists,
    Math.max(locked, c.pop - c.pins.length),
  );
  trimStaff(c);
}
export function assign(c: City, b: Book, id: string, delta: 1 | -1, g?: Game) {
  if (delta === 1 && !g && (id === "D5" || institutions.includes(id)))
    return false;
  const slot = job(c, b, id, g);
  if (
    !slot ||
    slot.count + delta < 0 ||
    (delta > 0 &&
      (slot.count >= slot.limit || c.specialists + c.pins.length >= c.pop)) ||
    (delta < 0 && slot.count <= (c.locks[id] || 0))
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
  if (j === c.at || c.pins.includes(j)) return;
  c.manual = c.manual.includes(j)
    ? c.manual.filter((i) => i !== j)
    : [...c.pins, j, ...c.manual.filter((x) => !c.pins.includes(x))].slice(
        0,
        c.pop - c.specialists,
      );
}
export function automate(c: City) {
  c.manual = [...c.pins];
  c.staff = { ...c.locks };
  delete c.staff.city;
  c.specialists = assigned(c) + (c.locks.city || 0);
}
