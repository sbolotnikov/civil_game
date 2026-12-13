import Dexie, { Table } from "dexie";
import { World, serializeWorld } from "./engine/model";
import { picture, color, rt } from "./art";
import { pixel } from "./engine/hex";
export type Saved = {
  id: string;
  created: number;
  updated: number;
  thumbnail: string;
  w: World;
};
const db = new Dexie("WorldArchitect");
db.version(1).stores({ worlds: "id,updated", snapshots: "id,updated" });
export const worlds = db.table("worlds") as Table<Saved, string>,
  snapshots = db.table("snapshots") as Table<Saved, string>;
export function settings(w: World) {
  const { tiles, schemaVersion, generatorVersion, ...rest } = w;
  return rest;
}
export const formats = [
  "World JSON",
  "Compressed JSON",
  "PNG",
  "High resolution PNG",
  "Heightmap PNG",
  "SVG",
  "Tiles CSV",
  "Resources CSV",
  "Generation settings",
  "Seed",
];
export async function output(w: World, i: number, o: number[], m: number) {
  let blob = new Blob(),
    ext = "json";
  if (i < 2) {
    blob = new Blob([serializeWorld(w)]);
    if (i === 1) {
      blob = await new Response(
        blob.stream().pipeThrough(new CompressionStream("gzip")),
      ).blob();
      ext = "json.gz";
    }
  } else if (i < 5) {
    ext = "png";
    let canvas: HTMLCanvasElement;
    if (i === 4) {
      canvas = document.createElement("canvas");
      canvas.width = w.width;
      canvas.height = w.height;
      const c = canvas.getContext("2d")!;
      for (const t of w.tiles) {
        const h = Math.round((t.elevation + 1) * 127);
        c.fillStyle = "rgb(" + [h, h, h] + ")";
        c.fillRect(t.id % w.width, t.r, 1, 1);
      }
    } else canvas = picture(w, i === 2 ? 2048 : 4096, m, o);
    blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject())),
    );
  } else if (i === 5) {
    ext = "svg";
    blob = new Blob([
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 ' +
        (w.width * rt + 1) +
        " " +
        (w.height * 1.5 + 1) +
        '">' +
        w.tiles
          .map((t) => {
            const { x, y } = pixel(t);
            return (
              '<path fill="' +
              color(t, m) +
              '" transform="translate(' +
              x +
              " " +
              y +
              ')" d="M0 -1L.866 -.5V.5L0 1 -.866 .5V-.5Z"/>'
            );
          })
          .join("") +
        "</svg>",
    ]);
  } else if (i < 8) {
    ext = "csv";
    const list = w.tiles.filter((t) => i === 6 || t.resource);
    const quote = (s: unknown) =>
      '"' +
      String(typeof s === "object" ? JSON.stringify(s) : s)
        .replace(/^[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const keys = Object.keys(w.tiles[0]) as (keyof World["tiles"][number])[];
    blob = new Blob([
      keys.join(",") +
        "\n" +
        list.map((t) => keys.map((k) => quote(t[k])).join(",")).join("\n"),
    ]);
  } else
    blob = new Blob([
      JSON.stringify(
        i === 8
          ? settings(w)
          : { seed: w.seed, generatorVersion: w.generatorVersion },
      ),
    ]);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = w.name + "." + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
