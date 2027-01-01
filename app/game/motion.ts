import rules from "../../public/rules/animation.json";
import type { Game, Unit } from "./engine";
export const presets = [
  "Auto",
  "Ultra",
  "High",
  "Medium",
  "Low",
  "Battery Saver",
] as const;
export type Preset = (typeof presets)[number];
const levels = ["Low", "Medium", "High", "Ultra"] as const;
export const storage = "empires.graphics.v1";
export function preference(): Preset {
  try {
    const p = localStorage.getItem(storage) as Preset;
    if (presets.includes(p)) return p;
  } catch {}
  return "Auto";
}
export class Adaptive {
  slow = 0;
  fast = 0;
  constructor(
    public level: number,
    readonly ceiling: number,
  ) {}
  sample(ms: number) {
    this.slow = ms > rules.downMs ? this.slow + 1 : 0;
    this.fast = ms < rules.upMs ? this.fast + 1 : 0;
    const old = this.level;
    if (this.slow >= rules.slowSamples) {
      this.level = Math.max(0, this.level - 1);
      this.slow = 0;
    }
    if (this.fast >= rules.fastSamples) {
      this.level = Math.min(this.ceiling, this.level + 1);
      this.fast = 0;
    }
    return old !== this.level;
  }
}
export function policy(p: Preset, auto: number, hex: number, paused: boolean) {
  const quality = p === "Auto" ? levels[auto] : p;
  const detail =
    paused || quality === "Battery Saver" || hex < rules.mediumHex
      ? 0
      : hex >= rules.closeHex && (quality === "High" || quality === "Ultra")
        ? 2
        : 1;
  const budget = detail
    ? Math.floor(rules.budgets[quality] * (hex < rules.closeHex ? 0.6 : 1))
    : 0;
  return { quality, detail, budget };
}
export type Candidate = {
  key: string;
  kind: string;
  priority: number;
  x: number;
  y: number;
  size: number;
  image?: string;
  until?: number;
  color?: string;
  dx?: number;
  dy?: number;
  sheet?: { url: string; frames: number; ms: number };
};
export function choose(
  items: Candidate[],
  p: ReturnType<typeof policy>,
  width: number,
  height: number,
) {
  let sites = 0;
  if (!p.budget) return [];
  const distance = (a: Candidate) =>
    (a.x - width / 2) ** 2 + (a.y - height / 2) ** 2;
  return items
    .filter((a) => {
      const d = rules.buffer + a.size / 2;
      return (
        a.x >= -d &&
        a.x <= width + d &&
        a.y >= -d &&
        a.y <= height + d &&
        (p.quality !== "Low" || a.priority <= 2) &&
        (p.detail === 2 || a.priority < 6 || a.kind !== "dust")
      );
    })
    .sort((a, b) => a.priority - b.priority || distance(a) - distance(b))
    .slice(0, p.budget)
    .map((a) =>
      a.kind === "site" && ++sites > rules.nativeSites[p.quality]
        ? { ...a, kind: "shine", image: undefined }
        : a,
    );
}
export const ambient = rules.ambient as Record<string, string>;
export const sheets = rules.sheets as Record<
  string,
  NonNullable<Candidate["sheet"]>
>;
const changes = new WeakMap<
  Unit,
  { from: number; hit: boolean; attack: boolean; until: number }
>();
// The cloned units keep their identity during the transaction even if casualties change indices.
export function observeOrders(g: Game) {
  const previous = g.nations.flatMap((n) =>
    n.units.map((u) => ({ u, at: u.at, hp: u.hp, xp: u.xp, mp: u.mp })),
  );
  return () => {
    const until = performance.now() + 700;
    for (const { u, at, hp, xp, mp } of previous) {
      const attack = u.xp > xp && u.mp < mp;
      if (attack || u.at !== at || u.hp < hp)
        changes.set(u, { from: at, attack, hit: u.hp < hp, until });
    }
  };
}
export function action(u: Unit, now: number) {
  const c = changes.get(u);
  return c && now < c.until ? c : undefined;
}
