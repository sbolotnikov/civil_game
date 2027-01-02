// Original miniature landscapes for the improvement set. Run explicitly to regenerate.
const fs = require("node:fs"),
  rules = require("../public/rules/Improvement.json");
const path = (d, fill = "none", stroke = "#25323b", width = 2.6) =>
  '<path d="' +
  d +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  width +
  '"/>';
const dot = (x, y, r, fill) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
const group = (s, transform = "", cls = "") =>
  '<g transform="' + transform + '" class="' + cls + '">' + s + "</g>";
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const wood = "#ad613a",
  light = "#ffe6a2",
  red = "#d95535",
  ink = "#243142",
  aqua = "#8cece6",
  metal = "#7796a7",
  leaf = "#4b994f",
  gold = "#ffba40";
const line = (d, c = light, w = 3) => path(d, "none", c, w);
const tree = (x, y, s = 1) =>
  group(
    path("M-3 0V-24H3V0", wood) +
      path("M0-51L15-28H10L20-13H-19L-10-28H-15Z", "#278064") +
      path("M0-47L-12-30H-6L-14-17L0-22Z", "#89c558", "none"),
    "translate(" + x + " " + y + ") scale(" + s + ")",
  );
const house = (x, y, s = 1, color = red) =>
  group(
    path("M-18 0V-25L0-43L19-24V0Z", light) +
      path("M0-39V0H18V-22Z", "#d39858", "none") +
      path("M-24-23L-3-46H15L28-22H15L-2-36L-19-18Z", color) +
      path("M-8 0V-16H4V0", wood) +
      dot(-2, -24, 4, ink),
    "translate(" + x + " " + y + ") scale(" + s + ")",
  );
const glow = group(
  path("M0-10L2-2L10 0L2 2L0 10L-2 2L-10 0L-2-2Z", "#fff6ba", "#e59b32", 1),
  "translate(75 23)",
  "spark",
);
const waves = group(
  line(
    "M19 76q6 5 12 0t12 0m12-7q6 5 12 0t12 0M37 86q6 5 12 0t12 0",
    "#c5ffff",
    3,
  ),
  "",
  "float",
);
const blades = (num, x, y, r) =>
  group(
    group(
      row(num, (i) =>
        group(
          path("M-3 0L-6-28L3-34L2-4Z", light),
          "rotate(" + (360 * i) / num + ")",
        ),
      ) + dot(0, 0, 5, wood),
      "",
      "spin",
    ),
    "translate(" + x + " " + y + ") scale(" + r + ")",
  );
const fields = row(4, (i) =>
  line("M" + (11 + 14 * i) + " " + (68 + 6 * i) + "l28-17", "#efd46c", 6),
);
const fence =
  path("M10 53L49 70L90 52V61L49 80L10 63Z", "#d99a57") +
  row(3, (i) =>
    path(
      "M" + [12, 46, 80][i] + " " + [74, 89, 74][i] + "v-26l4-5 4 5v26Z",
      light,
    ),
  );
const panels =
  path("M17 27H91L76 67H4Z", "#21589e") +
  line("M35 28L22 66M54 28L41 66M73 28L60 66M12 47H83", "#83def7", 2);
const smoke = group(
  dot(59, 23, 6, "#fff7e8") +
    dot(68, 15, 8, "#fff7e8") +
    dot(79, 12, 5, "#fff7e8"),
  "",
  "puff",
);

const scenes = [
  fields +
    house(52, 60, 0.89) +
    path("M68 81V39Q77 23 86 39V81Z", "#e4c88f") +
    line("M68 45H86", red, 6),
  path("M24 57V35Q29 26 58 31L72 40V63H63V49H39V61H29V43L21 54Z", "#fff0c3") +
    path("M33 31Q52 25 48 42Q31 50 33 31", ink) +
    group(
      path(
        "M55 29L47 18L62 23Q72 16 77 24L90 20L82 33V45Q70 57 56 44Z",
        light,
      ) +
        path("M57 38Q72 32 81 38V46Q70 56 57 45Z", "#e78b73") +
        dot(62, 30, 3, ink) +
        dot(75, 30, 3, ink),
      "",
      "nod",
    ) +
    fence,
  path("M6 69L14 39L32 17L56 10L81 26L96 69Z", metal) +
    path("M9 67L30 24L46 20L25 66M57 14L84 39L92 65H76Z", "#46516a", "none") +
    path("M31 71V43Q49 19 69 43V71Z", ink) +
    path("M22 70V29H76V70H66V40H33V70Z", wood) +
    line("M24 33H74", light) +
    path("M28 87L41 63H57L75 87Z", "#694537") +
    line("M32 85L43 62M70 85L56 62", metal, 5) +
    group(
      path("M38 52L45 43L52 49L57 42L65 54Z", gold) +
        path("M35 53H67L62 67H40Z", "#97b3bf") +
        dot(44, 69, 4, ink) +
        dot(59, 69, 4, ink),
      "",
      "roll",
    ),
  row(3, (i) =>
    path(
      "M" + (10 + 12 * i) + " " + (69 - i * 15) + "l9-19 40-6 19 10-5 18-44 7Z",
      ["#a29187", "#c0ada1", "#f1dcb4"][i],
    ),
  ) + line("M36 73V59L72 52M58 26V43", ink),
  row(3, (i) =>
    group(
      path("M0 1Q-3-22-19-32Q3-36 6-13Q12-38 26-34L9 0Z", leaf) +
        dot(5, -38, 10, "#fff4d3") +
        dot(-4, -33, 8, "white") +
        dot(12, -31, 7, light),
      "translate(" + (21 + 26 * i) + " " + (63 + (i % 2) * 14) + ")",
    ),
  ),
  tree(75, 60, 1.05) +
    path("M6 70L37 19L70 70Z", light) +
    line("M28 9L64 67M45 9L12 67", wood, 4) +
    path("M24 70L37 41L48 70Z", ink) +
    group(
      path("M73 82Q58 79 73 56L76 66L82 59Q94 82 73 82Z", "#ff792c"),
      "",
      "nod",
    ),
  path("M48 66V9L86 54H48Z", light) +
    path("M42 18L13 55H42Z", red) +
    group(
      path("M8 58H93L75 75H25Z", wood) + line("M18 62H83", gold),
      "",
      "float",
    ),
  tree(21, 61) +
    house(57, 60, 1.03, wood) +
    row(3, (i) =>
      group(
        path("M0 0L31-8Q44-8 45 9L3 19Z", wood) +
          dot(2, 10, 10, ink) +
          dot(2, 10, 7, light) +
          dot(2, 10, 3, wood),
        "translate(" + (18 + i * 19) + " " + (60 - (i % 2) * 12) + ")",
      ),
    ),
  line("M46 27Q62 16 56 8", wood, 6) +
    path("M49 31Q43 6 11 16Q14 39 49 31M53 34Q63 10 88 23Q75 45 53 34", leaf) +
    row(4, (i) =>
      row(
        4 - i,
        (j) =>
          dot(25 + 8 * i + 16 * j, 39 + i * 14, 10, ink) +
          dot(25 + 8 * i + 16 * j, 39 + i * 14, 7, "#9857b6") +
          dot(23 + 8 * i + 16 * j, 36 + i * 14, 2, "#efc5ff"),
      ),
    ),
  path("M18 76V28H82V76Z", wood) +
    path("M11 45L24 16H76L90 45Z", red) +
    row(3, (i) =>
      path("M" + (20 + i * 25) + " 44l6-26h9l-3 26Z", light, "none"),
    ) +
    path("M13 60H87V77H13Z", "#ffca76") +
    row(5, (i) => dot(26 + i * 12, 57, 6, i % 2 ? leaf : gold)),
  row(4, (i) =>
    group(
      path("M0 0L23-12H59L73-4L52 9H12Z", i % 2 ? leaf : "#abcf52") +
        line("M12 7H52L72-4", light),
      "translate(" + (10 + 6 * (3 - i)) + " " + (26 + 17 * i) + ")",
    ),
  ),
  path("M40 77L45 35H57L61 79Z", wood) +
    row(
      4,
      (i) =>
        dot([28, 69, 50, 50][i], [43, 43, 28, 49][i], 22, ink) +
        dot([28, 69, 50, 50][i], [43, 43, 28, 49][i], 19, leaf),
    ) +
    row(
      5,
      (i) =>
        dot([21, 45, 70, 54, 39][i], [43, 18, 40, 52, 37][i], 7, red) +
        dot([19, 43, 68, 52, 37][i], [41, 16, 38, 50, 35][i], 2, light),
    ),
  path("M25 79L36 31L48 13L63 31L75 79Z", light) +
    path("M22 39L47 9L73 39Z", red) +
    path("M43 80V62Q49 54 56 62V80Z", wood) +
    blades(4, 49, 41, 1.03),
  path("M26 77L45 30L64 77H54L45 50L36 77Z", metal) +
    line("M82 35V75", ink, 4) +
    group(
      path("M8 26L80 17L85 27L8 38Z", "#e68f2d") +
        path("M72 10Q96 12 86 50L75 44Z", red) +
        dot(44, 29, 5, ink),
      "",
      "pump",
    ) +
    path("M9 80V58H31V80Z", ink) +
    line("M11 63H29", gold),
  line("M23 78L31 45M76 78L69 45M25 71L69 45M73 71L31 45", ink, 6) +
    path("M35 46L49 6L64 46H55L49 25L43 46Z", gold) +
    path("M7 43H93V56H7Z", red) +
    path("M12 42V26H32V42M66 43V32H86V43Z", light),
  fields +
    path("M10 64V41H49V19H74L83 62Z", "#e86435") +
    path("M54 26H70L74 42H54Z", aqua) +
    line("M24 44V23", ink, 5) +
    row(
      2,
      (i) =>
        dot(26 + i * 43, 62, 14 + i * 6, ink) +
        dot(26 + i * 43, 62, 7 + i * 4, gold),
    ),
  line("M31 78L43 49M66 78L60 49", ink, 7) + panels,
  path("M42 82L48 39H53L59 82Z", "white") + blades(3, 50, 41, 1.12),
  path("M3 65L37 9L51 27L62 11L97 67Z", metal) +
    path("M22 34L37 9L52 29L63 12L79 39L61 30L48 42L37 29Z", "white") +
    house(59, 79, 0.83) +
    tree(20, 75, 0.7),
  path("M6 67Q40 43 93 66L78 79H19Z", light) +
    line("M42 76L56 33", wood, 5) +
    path("M11 37Q49-9 91 51Z", red) +
    path("M34 41Q49 11 65 46Z", light) +
    path("M56 70L68 56L72 58L64 69H86V74H55Z", aqua),
  tree(22, 65, 0.8) +
    tree(76, 69, 1.1) +
    tree(46, 79, 1.4) +
    path("M24 80Q52 68 67 82L54 92Z", aqua),
  house(29, 72, 0.74, metal) +
    path("M50 77L62 35L81 77Z", metal) +
    path("M31 12Q35 62 88 39Z", "#f6f2d6") +
    line("M57 28L72 9", ink) +
    dot(73, 9, 6, red),
  path("M8 75V40L49 12L91 40V75Z", aqua) +
    row(4, (i) => dot(21 + i * 19, 63, 11, leaf)) +
    line("M9 40H90M49 13V75M25 40L49 13L73 40V75M25 40V75", ink),
  path("M24 79V17L54 6L79 17V79Z", metal) +
    row(4, (i) =>
      group(
        path("M16 0L52 6L84 0V11L52 17L16 11Z", leaf) +
          line("M16 0L52 6L84 0", "#c6ed6a"),
        "translate(0 " + (15 + 16 * i) + ")",
      ),
    ),
  row(3, (i) =>
    group(
      path("M0 0Q16-23 36 0V15Q17 29 0 15Z", metal) +
        path("M0 0Q16-16 36 0Q17 17 0 0Z", aqua) +
        line("M5 6L29-5M9-6L30 6", ink, 2),
      "translate(" + (13 + 20 * i) + " " + (32 + 12 * i) + ")",
    ),
  ),
];

if (scenes.length !== rules.length - 1) throw Error("Missing scene");
for (const d of rules) {
  if (d.id === "I26") continue; // Hand-drawn runway.
  const i = Number(d.id.slice(1)),
    sea = [7, 15, 25].includes(i),
    rock = [3, 4, 19].includes(i);
  const base =
    path(
      "M4 62L44 44Q50 41 56 44L96 62V72L56 94Q50 97 44 94L4 72Z",
      sea ? "#195976" : rock ? "#596273" : "#805239",
    ) +
    path(
      "M4 62L44 42Q50 39 56 42L96 62L56 86Q50 89 44 86Z",
      sea ? "#35aac6" : rock ? "#bccddd" : "#88b747",
    );
  const style =
    "<style>@media(prefers-reduced-motion:no-preference){.spark{animation:shine 4s infinite}.spin{animation:turn 14s linear infinite}.float,.roll,.nod,.pump{animation:bob 3s ease-in-out infinite alternate}.roll{animation-name:roll}.nod{animation-name:nod;transform-origin:55px 38px}.pump{animation-name:pump;transform-origin:45px 29px}.puff{animation:puff 4s ease-out infinite}}@keyframes shine{0%,50%,100%{opacity:0}67%{opacity:1}}@keyframes turn{to{transform:rotate(360deg)}}@keyframes bob{to{transform:translateY(2px)}}@keyframes roll{to{transform:translateX(4px)}}@keyframes nod{to{transform:rotate(8deg)}}@keyframes pump{to{transform:rotate(16deg)}}@keyframes puff{from{transform:translate(-3px,4px);opacity:.8}to{transform:translate(6px,-5px);opacity:0}}</style>";
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" stroke-linejoin="round" stroke-linecap="round"><title>' +
    d.name +
    "</title>" +
    style +
    base +
    scenes[i - 1] +
    (sea
      ? waves
      : [8, 15].includes(i)
        ? smoke
        : [2, 13, 14, 18].includes(i)
          ? ""
          : glow) +
    "</svg>\n";
  const file = require("../app/game/improvementPack.json")[d.id];
  if (!file) throw new Error("Missing improvement filename for " + d.id);
  fs.writeFileSync("public/game/Improvement/" + file, svg);
}
