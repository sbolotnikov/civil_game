import type { Game, Nation } from "./engine";
import { relation } from "./diplomacy";
import R from "../../public/rules/frontier.json";
export function tier(g: Game, n: Nation, o: Nation) {
  const r = relation(g, n.factionId, o.factionId),
    v = r?.views[o.factionId];
  if (!v) return "Unknown";
  if (r?.state === "war" || v.opinion < -20) return "Hostile";
  const score =
    v.influence + v.trust * 0.2 + v.cooperation * 0.3 - v.grievances * 0.4;
  return score >= R.tiers[2]
    ? "Preferred partner"
    : score >= R.tiers[1]
      ? "Partner"
      : score >= R.tiers[0]
        ? "Friendly"
        : "Neutral";
}

export function partnership(g: Game, n: Nation, o: Nation) {
  if (
    !o.minor ||
    !o.cities.length ||
    g.diplomacy.factions[o.factionId].stage !== 4 ||
    relation(g, n.factionId, o.factionId)?.state !== "peace"
  )
    return 0;
  const level = tier(g, n, o);
  return level === "Preferred partner" ? 1 : level === "Partner" ? 0.5 : 0;
}
