import Dexie, { Table } from "dexie";
import { create } from "zustand";
const db = new Dexie("ArchitectArtwork");
db.version(1).stores({ art: "id" });
const table = db.table("art") as Table<{ id: string; png: string }, string>;
import { resources, wonders } from "../engine/data";
import { wonderArt } from "../game/wonderArt";
const shipped = new Map<string, HTMLImageElement>();
const assets = new Map<string, HTMLImageElement>();
export const useArt = create(() => ({ version: 0 }));
function changed() {
  useArt.setState((s) => ({ version: s.version + 1 }));
}
export function asset(group: string, name: string) {
  return assets.get(group + "/" + name) ?? shipped.get(group + "/" + name);
}
export async function imageFrom(url: string) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}
let pending: Promise<void> | undefined;
export function loadAssets() {
  return (pending ??= table.toArray().then(async (rows) => {
    await Promise.all(
      rows.map(async (row) => {
        assets.set(row.id, await imageFrom(row.png));
      }),
    );
    await Promise.all(
      [resources, wonders].flatMap((names, i) =>
        names.map(async (name) => {
          try {
            shipped.set(
              (i ? "Wonder/" : "Resource/") + name,
              await imageFrom(
                (i && wonderArt(name)) ||
                  (i ? "/wonders/" : "/resources/") +
                    encodeURIComponent(name) +
                    ".svg",
              ),
            );
          } catch {
            /* procedural fallback */
          }
        }),
      ),
    );
    changed();
  }));
}
export async function writeAsset(group: string, name: string, png?: string) {
  const id = group + "/" + name;
  if (png) {
    const img = await imageFrom(png);
    await table.put({ id, png });
    assets.set(id, img);
  } else {
    await table.delete(id);
    assets.delete(id);
  }
  changed();
}
export function customIconStyles() {
  const styles: string[] = [];
  for (const [key, image] of assets) {
    if (!key.startsWith("Icon/")) continue;
    const selector = "svg." + CSS.escape(key.slice(5));
    styles.push(
      selector +
        '{background:center/contain no-repeat url("' +
        image.src +
        '")}' +
        selector +
        ">*{visibility:hidden}",
    );
  }
  return styles.join("\n");
}
