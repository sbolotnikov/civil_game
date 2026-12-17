// Fill only missing files. Existing SVGs, including custom replacements, belong to the player.
const fs = require("node:fs");
const path = require("node:path");
const roster = require("../public/rules/Unit.json");
const base = path.join(__dirname, "../public/game/Unit");
const pack = path.join(base, "Unit_pack");
fs.mkdirSync(pack, { recursive: true });
const files = {};
const names = new Set();
let created = 0;
for (const { id, name } of roster) {
  const slug =
    id === "U49"
      ? "fishing_boat"
      : name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "");
  if (!slug || names.has(slug) || !/^U[0-9]+$/.test(id))
    throw Error("Invalid or duplicate unit filename for " + id);
  names.add(slug);
  const file = slug + ".svg",
    target = path.join(pack, file);
  files[id] = file;
  if (fs.existsSync(target)) continue;
  const source = path.join(base, id === "U4" ? "Settler.svg" : id + ".svg");
  const art = fs
    .readFileSync(source, "utf8")
    .replace(/<svg\b[^>]*>/, (tag) =>
      tag
        .replace(/\s(?:width|height)="[^"]*"/g, "")
        .replace(/^<svg/, '<svg width="100" height="100"'),
    );
  fs.writeFileSync(target, art, { flag: "wx" });
  created++;
}
const manifest = path.join(__dirname, "../app/game/unitPack.json");
const data = JSON.stringify(files, null, 2) + "\n";
if (!fs.existsSync(manifest) || fs.readFileSync(manifest, "utf8") !== data)
  fs.writeFileSync(manifest, data);
console.log("Unit pack:", names.size, "icons,", created, "new defaults");
