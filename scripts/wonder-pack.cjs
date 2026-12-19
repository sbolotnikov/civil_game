const fs = require("node:fs");
const path = require("node:path");
const base = path.join(__dirname, "../public/game/Wonder");
const pack = path.join(base, "wonder_pack");
fs.mkdirSync(pack, { recursive: true });
const files = {};
const used = new Set();
const existing = fs.readdirSync(pack);
let created = 0;
function add(key, name, source) {
  const file =
    name
      .normalize("NFD")
      .replace(/\p{M}|['’]/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") + ".svg";
  if (file === ".svg" || used.has(file))
    throw Error("Invalid or duplicate wonder: " + name);
  used.add(file);
  files[key] = file;
  const target = path.join(pack, file);
  const matches = existing.filter((x) => x.toLowerCase() === file);
  if (matches.length > 1) throw Error("Duplicate wonder artwork: " + file);
  if (matches.length) {
    if (matches[0] !== file) fs.renameSync(path.join(pack, matches[0]), target);
    return;
  }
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
for (const { id, name } of require("../public/rules/Wonder.json"))
  add(id, name, path.join(base, id + ".svg"));
const natural = path.join(__dirname, "../public/wonders");
for (const file of fs.readdirSync(natural).sort()) {
  if (!file.endsWith(".svg")) continue;
  const name = file.slice(0, -4);
  add(name, name, path.join(natural, file));
}
const manifest = path.join(__dirname, "../app/game/wonderPack.json");
const data = JSON.stringify(files, null, 2) + "\n";
if (!fs.existsSync(manifest) || fs.readFileSync(manifest, "utf8") !== data)
  fs.writeFileSync(manifest, data);
console.log("Wonder pack:", used.size, "icons,", created, "new defaults");
