import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const version = readFileSync(".next/BUILD_ID", "utf8").trim();
const assets = readdirSync(".next/static", { recursive: true })
  .filter((x) => /\.(js|css|woff2)$/.test(x))
  .map((x) => "/_next/static/" + x.replaceAll("\\", "/"));
const sw = readFileSync("public/sw.js", "utf8");
for (const file of readdirSync("public", { recursive: true })) {
  if (file === "outposts.html" || /\.(png|svg|webmanifest|json)$/i.test(file))
    assets.push("/" + file.split(/[\\/]/).map(encodeURIComponent).join("/"));
}
console.log("Offline assets", assets.length);
writeFileSync(
  "public/offline.js",
  sw
    .replace("architect-1", "architect-" + version)
    .replace("/* precache */", JSON.stringify(assets).slice(1, -1)),
);
