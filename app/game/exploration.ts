import type { Game, Nation } from "./engine";
import type { World, Tile } from "../engine/model";
import type { Book } from "./rules";
import { discovered } from "./progression";
import rewards from "../../public/rules/exploration.json";
export function siteReward(name: string) {
  return name === "Ancient Ruins" || name === "Buried Settlement"
    ? rewards[name]
    : undefined;
}
const label = (reward: Record<string, number>) =>
  Object.entries(reward)
    .map(([key, value]) => "+" + value + " " + key)
    .join(" / ");
function award(
  g: Game,
  n: Nation,
  key: string,
  name: string,
  reward: Record<string, number>,
  legacy: boolean,
) {
  const ledger = g.heritage.discoveries;
  if (ledger[key] || g.winner || n.minor) return;
  const text = label(reward);
  ledger[key] = {
    by: legacy ? "" : n.factionId,
    turn: legacy ? 0 : g.turn,
    reward: legacy ? "" : text,
  };
  if (legacy) return;
  for (const [k, v] of Object.entries(reward))
    if (k === "Gold") n.gold += v;
    else n.points[k] = (n.points[k] || 0) + v;
  if (n === g.nations[0])
    g.log.push(g.turn + " / First discovery / " + name + " / " + text);
}
export function visit(g: Game, b: Book, n: Nation, t: Tile, legacy = false) {
  const reward = siteReward(t.resource);
  if (!reward || !discovered(b, n, t.resource)) return;
  award(
    g,
    n,
    "site:" + t.id,
    t.resource + " #" + t.id,
    reward,
    legacy || !!g.heritage.sites[t.id]?.dug,
  );
}
export function explore(w: World, g: Game, b: Book, n: Nation, legacy = false) {
  if (n.minor || !n.cities.length || g.winner) return;
  for (const j of n.seen) {
    const t = w.tiles[j];
    if (t?.wonder && !g.heritage.discoveries["wonder:" + t.wonder])
      award(g, n, "wonder:" + t.wonder, t.wonder, rewards.wonder, legacy);
  }
  for (const u of n.units) visit(g, b, n, w.tiles[u.at], legacy);
}
export function discoveryText(g: Game, t: Tile, state?: string) {
  const ledger = g.heritage.discoveries;
  const status = (key: string, prompt: string) => {
    const claim = ledger[key];
    if (!claim) return prompt;
    if (!claim.by) return "Previously explored";
    return claim.by === g.nations[0].factionId
      ? "First discovery / Turn " + claim.turn + " / " + claim.reward
      : "Already discovered by another civilization";
  };
  const site = siteReward(t.resource);
  return [
    site && status("site:" + t.id, "First unit to enter / " + label(site)),
    t.wonder &&
      status("wonder:" + t.wonder, "First sight / " + label(rewards.wonder)),
    state && ledger["state:" + state] && status("state:" + state, ""),
  ]
    .filter(Boolean)
    .join(" | ");
}
