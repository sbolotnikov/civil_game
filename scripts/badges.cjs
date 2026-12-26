// Rebuild the stock badges only. Custom SVG replacements are overwritten.
const fs = require("fs"),
  react = require("react"),
  { renderToStaticMarkup } = require("react-dom/server"),
  icons = require("lucide-react");
const units =
  "Apple Hammer Construction Tent Store Caravan Cog Compass Pickaxe Handshake Trees Sprout Bot Orbit Flame Church Footprints BookOpen ScrollText Sun Sunrise Star Shield PawPrint ShieldCheck Binoculars Target ChevronsUp Horse Crown Castle Mountain Castle Crown Focus ShieldHalf Flag Layers Horse Badge Shield Star ShieldCheck Gem Cog ShieldPlus Bot Hexagon Waves Fish Sailboat Store Anchor Flag Ship Compass ShipWheel Cog LifeBuoy Radar Bot Eye Bird Package Plane Send Rocket Satellite Orbit".split(
    " ",
  );
const palettes = [
  ["#67f1c0", "#1d826e", "#0e3440"],
  ["#ffd373", "#ad5030", "#441c2d"],
  ["#debaff", "#7251b1", "#31264b"],
  ["#80e7ff", "#267bad", "#152d53"],
  ["#ffb278", "#c05a42", "#421f36"],
  ["#c1eb80", "#5a8e50", "#193a32"],
];
const symbol = (name, x, y, size, color = "#fff5ca") =>
  renderToStaticMarkup(
    react.createElement(icons[name] || icons.Gem, {
      size,
      color,
      strokeWidth: 2,
    }),
  ).replace("<svg ", '<svg x="' + x + '" y="' + y + '" ');
const rules = fs.readdirSync("public/rules").filter((x) => x.endsWith(".json"));
const patterns = {
  ChartCandlestick: /Stock Exchange/,
  Stethoscope: /Medical Institute/,
  MoonStar: /Mosque/,
  Hammer: /Workshop/,
  FactoryIcon: /Manufacturing Plant/,
  Sparkles: /Sacred Circle|Grand Sanctuary/,
  Warehouse: /Food Storage/,
  PartyPopper: /Festival Grounds/,
  Sprout: /Greenhouse/,
  Fish: /Aquarium|Fishing Pier/,
  GraduationCap: /University/,
  Tent: /Hut|Shelter/,
  ScrollText: /Paper|Calendar/,
  PawPrint: /Hunting|Domestication/,
  Droplets: /Irrigation|Aqueduct|Water/,
  FlaskRound: /Pottery/,
  Utensils: /Foraging/,
  Telescope: /Astronomy|Observatory/,
  CircleDollarSign: /Currency/,
  Scissors: /Weaving/,
  CircleDot: /Wheel/,
  Clock: /Clock/,
  Eye: /Optics/,
  Radio: /Radio|Telecommunication/,
  Tv: /Television/,
  Plane: /Flight|Aviation|Airport/,
  Biohazard: /Sanitation/,
  Microscope: /Microbiology/,
  Trees: /Botanical Garden|Park/,
  BookOpen: /school|writing|library|education|literature|printing/i,
  Church: /temple|shrine|church|cathedral|monastery/i,
  Atom: /nuclear|atomic|physics|fusion|scientific|quantum/i,
  Sun: /solar|sun/i,
  Leaf: /farm|agricult|environment|nature|ecology/i,
  HeartPulse: /medicine|hospital|clinic|health/i,
  Ship: /boat|harbor|sailing|ship|ocean|navigation/i,
  Mountain: /stone|mountain|mining/i,
  Flame: /fire|heat/i,
  Globe: /world|global|international/i,
  Landmark: /bank|government|democracy|law/i,
  Factory: /factory|engineer|industrial/i,
  Coins: /trade|market|commerce|economic|finance|gold/i,
  Rocket: /space|orbit|planet|moon/i,
  FlaskConical: /chem|research|laboratory/i,
  Zap: /energy|electric|power/i,
  Cpu: /comput|digital|robot|artificial|internet/i,
  Drama: /theater|culture|artist|music|dance|opera/i,
  Train: /rail|transport/i,
  Castle: /wall|castle|defense/i,
};
for (const file of rules) {
  const defs = JSON.parse(fs.readFileSync("public/rules/" + file));
  if (!Array.isArray(defs)) continue;
  for (const d of defs) {
    if (d.kind === "Improvement" || d.kind === "Supply" || (d.kind==="Unit" && (d.role==="armor" || ["Sea","Air"].includes(d.domain)))) continue;
    const p = "public/game/" + d.kind;
    fs.mkdirSync(p, { recursive: true });
    const i = Number(d.id.slice(1)),
      u = d.kind === "Unit",
      person = u && i < 48;
    const theme =
      { Civil: 0, Land: 1, Faith: 2, Sea: 3, Air: 4 }[d.domain] ??
      d.lane ??
      {
        Religion: 2,
        Building: 3,
        Wonder: 1,
        Policy: 0,
        Civic: 2,
        Improvement: 5,
      }[d.kind] ??
      i % 6;
    const [light, mid, dark] = palettes[theme % 6];
    const emblem = u
      ? units[i - 1].replace("Horse", "ChessKnight")
      : Object.entries(patterns).find(([, r]) => r.test(d.name))?.[0] ||
        {
          Tech: ["Wheat", "Cog", "Atom", "Compass", "Gem", "Radio"][d.lane],
          Civic: ["ScrollText", "Book", "Scale", "Flag", "Users"][d.lane],
          Religion: "Sun",
          District: "Building2",
          Pantheon: "Sparkles",
          Hero: "Award",
          Wonder: "Castle",
          Policy: "Scroll",
          Building: "House",
          Government: "Landmark",
          Road: "Route",
          Belief: "Heart",
          Founder: "Star",
          Improvement: "Hammer",
        }[d.kind] ||
        "Gem";
    const skin = ["#edbb84", "#a86042", "#d78f5d", "#ffcf95", "#9a533b"][i % 5],
      trim = ["#ffc663", "#f4eded", "#a8ddda", "#fcb896", "#ffde88"][
        Math.floor(i / 3) % 5
      ];
    const hat =
      d.domain === "Faith"
        ? "M19 45Q25 6 45 10Q67 16 71 48L45 29Z"
        : d.domain === "Land"
          ? i % 2
            ? "M15 39L21 19L44 8L66 18L74 40L58 39L54 53L50 35H27L24 53Z"
            : "M17 44Q14 9 44 10Q72 10 71 43L58 38L44 21L34 37Z"
          : i % 2
            ? "M9 39L25 29L30 15H57L66 31L80 39Z"
            : "M14 39Q21 11 42 12L67 20L71 32L49 29L31 40Z";
    const portrait = `<path d="M10 91Q10 65 36 60H54Q83 66 84 95Z" fill="url(#coat)"/><path d="M27 66L44 92L61 65L49 57Z" fill="${trim}"/><path d="M23 31Q18 42 27 55L43 69L60 58L67 34L43 21Z" fill="${skin}"/><path d="M25 37L41 41M49 40L62 35" stroke="#372533" stroke-width="4"/><path d="M33 44H37M52 43H56M40 56H50" stroke="#331e21" stroke-width="3"/>${i % 3 === 0 ? '<path d="M27 47L40 56H50L62 47L57 66L43 74L31 63Z" fill="#483139"/>' : ""}<path d="${hat}" fill="url(#coat)"/><path d="M19 35Q40 27 68 33" fill="none" stroke="${trim}" stroke-width="4"/><circle cx="44" cy="23" r="5" fill="${trim}"/>`;
    const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><radialGradient id="bg" cx=".35" cy=".25" r=".8"><stop stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient><linearGradient id="coat" x2=".2" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${mid}"/></linearGradient><clipPath id="circle"><circle cx="50" cy="50" r="44"/></clipPath></defs><circle cx="50" cy="50" r="48" fill="url(#bg)" stroke="#071a27" stroke-width="3"/><circle cx="50" cy="50" r="45" stroke="${trim}" stroke-width="3" fill="none"/><g clip-path="url(#circle)" stroke="#152432" stroke-width="2.3" stroke-linejoin="round">${person ? portrait : `<path d="M0 83L100 17V100H0Z" fill="${dark}" opacity=".46" stroke="none"/>${symbol(emblem, 18, 18, 64)}`}</g><circle cx="76" cy="74" r="21" stroke="${trim}" stroke-width="3" fill="${dark}"/>${symbol(person ? emblem : ["Star", "Sparkles", "Gem", "Crown", "Sun", "Diamond", "Award", "Hexagon", "Flame", "Orbit"][d.era], 61, 59, 30, light)}<path d="M16 21Q43 -4 72 11" fill="none" stroke="${light}" stroke-width="4" stroke-dasharray="${3 + (i % 9)} 3"/></svg>`;
    fs.writeFileSync(p + "/" + d.id + ".svg", badge);
  }
}
fs.copyFileSync(
  "node_modules/lucide-react/LICENSE",
  "public/game/lucide-license.txt",
);
