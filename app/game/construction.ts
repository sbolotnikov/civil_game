import cfg from "../../public/rules/construction.json";
import type { Unit, Nation } from "./engine";
import { spendCharge } from "./progression";
export const crewRule = (id: string) =>
  Object.hasOwn(cfg.units, id)
    ? cfg.units[id as keyof typeof cfg.units]
    : undefined;
export const specialist = (id: string) => !!crewRule(id)?.engineering;
export const advanced = (id: string) => cfg.specialized.includes(id);
export const workCost = (id: string) =>
  (cfg.movement * 100) / (crewRule(id)?.efficiency || 100);
export function readyCrew(u: Unit) {
  const rule = crewRule(u.id);
  return !!rule && u.charges >= rule.charge;
}
export function completeWork(n: Nation, u: Unit) {
  u.mp = Math.max(0, u.mp - workCost(u.id));
  u.journey = undefined;
  return !!crewRule(u.id)?.charge && spendCharge(n, u);
}
