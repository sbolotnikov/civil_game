import {
  World,
  deserializeWorld,
  defaults,
  parseSettings,
} from "../engine/model";
import { generateWorld } from "../engine/generate";

// Preserve the exact identity algorithm used in the first exported games.
export function mapId(w: World, legacy = false) {
  let hash = 17;
  if (w.architecture && Object.keys(w.architecture).length)
    for (const a of JSON.stringify(w.architecture))
      hash = Math.imul(hash ^ a.charCodeAt(0), 31);
  if (w.religionSetup)
    for (const a of JSON.stringify(w.religionSetup))
      hash = Math.imul(hash ^ a.charCodeAt(0), 31);
  if (w.heritageSetup)
    for (const a of JSON.stringify(w.heritageSetup))
      hash = Math.imul(hash ^ a.charCodeAt(0), 31);
  if (w.cargoSetup?.length)
    for (const a of JSON.stringify(
      w.cargoSetup.map((x) => [x.slot, x.key, x.stock, x.reserve]),
    ))
      hash = Math.imul(hash ^ a.charCodeAt(0), 31);
  if (w.relations?.length)
    for (const a of JSON.stringify(
      w.relations.map((x) => [x.a, x.b, x.trust, x.grievances, x.status]),
    ))
      hash = Math.imul(hash ^ a.charCodeAt(0), 31);
  for (const t of w.tiles)
    for (const a of t.terrain +
      t.relief +
      t.resource +
      t.wonder +
      t.start +
      (t.outpost
        ? JSON.stringify([
            t.outpost.stage,
            t.outpost.type,
            t.outpost.name,
            t.outpost.pop,
            t.outpost.color,
            t.outpost.school,
          ])
        : "") +
      t.moisture +
      t.temperature +
      t.features +
      (legacy ? "" : JSON.stringify(t.edges)))
      hash = Math.imul(hash ^ a.charCodeAt(0), 31);
  return [w.seed, w.width, w.height, ...(legacy ? [] : [w.wrapX]), hash].join(
    "/",
  );
}
export function identity(id: string) {
  const match = /^(.+)\/(\d+)\/(\d+)\/(?:(true|false)\/)?(-?\d+)$/.exec(id);
  if (!match)
    throw Error("This file does not contain a valid campaign map ID.");
  const [, seed, x, y, wrap] = match;
  return {
    seed,
    width: Number(x),
    height: Number(y),
    wrapX: wrap !== "false",
    legacy: !wrap,
  };
}
export function matches(w: World, id: string) {
  const spec = identity(id);
  return (
    w.seed === spec.seed &&
    w.width === spec.width &&
    w.height === spec.height &&
    mapId(w, spec.legacy) === id
  );
}
export function compatibleGrid(w: World, id: string) {
  const spec = identity(id);
  return (
    spec.width === w.width &&
    spec.height === w.height &&
    (spec.legacy || w.wrapX === spec.wrapX) &&
    spec.seed === w.seed
  );
}
export function embeddedWorld(raw: unknown, id: string) {
  const w = deserializeWorld(JSON.stringify(raw));
  if (!matches(w, id))
    throw Error(
      "The map inside this file does not match its campaign. The current game has not changed.",
    );
  return w;
}
export async function findMap(
  id: string,
  current: World,
  raw: unknown,
  stored: AsyncIterable<World>,
  preset?: string,
) {
  if (raw) return embeddedWorld(raw, id);
  if (matches(current, id)) return current;
  for await (const w of stored) if (matches(w, id)) return w;
  const { seed, width, height, wrapX } = identity(id);
  const settings = { seed, width, height, wrapX };
  let custom;
  try {
    custom = preset && JSON.parse(preset);
  } catch {
    /* Ignore unreadable presets. */
  }
  for (const base of [custom, current, defaults]) {
    if (!base) continue;
    let s;
    try {
      s = parseSettings({ ...defaults, custom: [], ...base, ...settings });
    } catch {
      continue;
    }
    const w = generateWorld(s);
    if (matches(w, id)) return w;
  }
}
