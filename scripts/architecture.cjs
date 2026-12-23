// Original axonometric illustrations. Existing replacement art is never overwritten.
const fs = require("node:fs"),
  path = require("node:path");
const eras = ["ancient", "medieval", "industrial", "modern"],
  sizes = ["small", "medium", "large"];
const types = [
  "city",
  "agriculture",
  "residential",
  "commerce",
  "science",
  "religion",
  "culture",
  "industry",
  "harbor",
  "government",
  "military",
  "entertainment",
  "diplomacy",
  "medicine",
  "transport",
  "energy",
  "finance",
  "airport",
  "space",
  "reserve",
  "digital",
  "ocean",
];
const entries = {},
  issues = [];
let e = 0,
  n = 0,
  out = "";
const colors = [
  ["#f6d9a0", "#bd8055", "#ce6036", "#8d412d"],
  ["#eed9bb", "#a67d69", "#52768a", "#30475d"],
  ["#efa96b", "#9b5141", "#46586a", "#303b49"],
  ["#a4e1e2", "#467a91", "#e2f4ef", "#7bbbc6"],
];
function p(d, fill, stroke = "#352e32", width = 0.85) {
  out +=
    '<path d="' +
    d +
    '" fill="' +
    fill +
    '" stroke="' +
    stroke +
    '" stroke-width="' +
    width +
    '"/>';
}
function oval(x, y, r, h, color) {
  out +=
    '<ellipse cx="' +
    x +
    '" cy="' +
    y +
    '" rx="' +
    r +
    '" ry="' +
    h +
    '" fill="' +
    color +
    '"/>';
}
function group(x, y, fn, scale = 1) {
  out += '<g transform="translate(' + x + " " + y + ") scale(" + scale + ')">';
  fn();
  out += "</g>";
}
function block(x, y, r, h, roof = "roof", tint) {
  const [light, dark, top, side] = colors[e],
    a = Math.round(r * 0.47);
  group(x, y, () => {
    oval(2, 0, r + 3, a + 1, "#30292e55");
    p("M0 " + a + "L-" + r + " 0v-" + h + "l" + r + " " + a + "Z", light);
    p("M0 " + a + "L" + r + " 0v-" + h + "l-" + r + " " + a + "Z", dark);
    let windows = "",
      lit = "";
    for (let i = 3; i < r; i += 4)
      for (let j = 4; j < h - 1; j += 5) {
        const v = Math.round(a - i * 0.47 - j);
        windows += "M" + i + " " + v + "v2";
        lit += "M-" + i + " " + v + "v2";
      }
    if (windows) {
      p(windows, "none", e === 3 ? "#baf9ff" : "#492f2b", 1.7);
      p(lit, "none", e === 3 ? "#34657e" : "#644237", 1.8);
    }
    group(0, -h, () => {
      const k = r + 1,
        b = a + 1;
      p("M0 " + b + "L-" + k + " 0L0 -" + b + "L" + k + " 0Z", tint || top);
      if (roof === "flat" || roof === "plain") {
        if (roof === "flat")
          p(
            "M-" +
              (k - 3) +
              " 0L0 -" +
              (b - 2) +
              "L" +
              (k - 3) +
              " 0L0 " +
              (b - 2) +
              "Z",
            side,
            "none",
          );
      } else if (roof === "dome") {
        p(
          "M-" +
            r +
            " 0Q-" +
            (r - 1) +
            " -" +
            r +
            " 0 -" +
            (r + 1) +
            "Q" +
            r +
            " -" +
            r +
            " " +
            r +
            " 0Q0 " +
            a +
            " -" +
            r +
            " 0",
          "#309589",
        );
        p(
          "M-" + (r - 3) + " -1Q-" + (r - 4) + " -" + a + " 0 -" + (r - 1),
          "none",
          "#a2ecd3",
          2,
        );
        p("M0 -" + r + "v-5", "none", "#ffcc60", 1.8);
      } else {
        const ht = roof === "spire" ? k * 2 : Math.round(k * 0.85);
        p("M-" + k + " 0L0 -" + ht + "L" + k + " 0L0 " + b + "Z", tint || top);
        p("M0 -" + ht + "L" + k + " 0L0 " + b + "Z", side);
        p("M-" + k + " 0L0 -" + ht, "none", "#fff1c2", 1);
      }
    });
  });
}
function tree(x, y, r = 3) {
  oval(x + 1, y, r + 1, 2, "#46352666");
  oval(x, y - r, r, r + 1, "#204d40");
  oval(x - 1, y - r - 1, r * 0.8, r, "#72a544");
  oval(x - 1, y - r - 3, r * 0.55, r * 0.6, "#b3c860");
}
function base(wet = false) {
  p(
    "M6 60L46 37Q51 35 56 38L94 59L93 66L56 88Q50 91 44 88L7 66Z",
    wet ? "#246780" : "#76604b",
  );
  p(
    "M6 60L46 37Q51 35 56 38L94 59L56 82Q50 85 44 82Z",
    wet ? "#4eb6c1" : ["#d8b477", "#b5aa79", "#a79a83", "#87a19a"][e],
    "#ffdf9e",
    1.3,
  );
  p(
    "M16 57L61 80M33 46L82 69M25 72L72 46",
    "none",
    wet ? "#bafaf6" : "#f8e3b4",
    wet ? 1.2 : 3,
  );
}
function housing(x, y, r = 8, h = 9) {
  block(x, y, r, h, e === 0 ? "plain" : e === 3 ? "flat" : "roof");
}
function temple(x, y) {
  group(x, y, () => {
    block(0, 0, 16, 4, "plain");
    p("M-14 -5V-18H14V-5Z", "#80604e");
    p(
      "M-12 -5v-13M-6 -5v-13M0 -5v-13M6 -5v-13M12 -5v-13",
      "none",
      "#fff0c2",
      3,
    );
    p("M-18 -18L0 -29L18 -18Z", colors[e][2]);
    p("M-8 -21L0 -26L8 -21Z", "#f8cb70");
  });
}
function mill(x, y) {
  group(x, y, () => {
    block(0, 0, 8, 16);
    for (let i = 0; i < 4; i++) {
      out += '<g transform="translate(0 -16) rotate(' + (i * 90 + 32) + ')">';
      p("M0 0V-17H4L3 -6Z", "#fff0bb");
      out += "</g>";
    }
    oval(0, -16, 2, 2, "#59352a");
  });
}
function stacks(x, y) {
  group(x, y, () => {
    for (const a of [-8, 3])
      group(a, 0, () => {
        p("M-4 0L-2 -32H3L5 0Z", "#ac5233");
        p("M-2 -27H3M-2 -21H3", "none", "#ffcf92", 3);
        oval(0.5, -32, 3, 1.5, "#473737");
        oval(1, -37, 3, 2, "#fff3d1b0");
        oval(5, -40, 4, 3, "#fff3d18c");
      });
    block(3, 1, 15, 10, "flat");
  });
}
function landmark(type) {
  const h = [11, 18, 23, 35][e] + n * 3;
  switch (type) {
    case "city":
    case "residential":
      if (e === 0) {
        block(49, 52, 17, 9, "plain");
        block(49, 43, 11, 7, "plain");
        block(49, 36, 6, 5, "plain");
      }
      if (e === 1) {
        block(49, 54, 16, 16);
        block(42, 53, 6, 23, "spire");
        block(58, 50, 6, 19, "spire");
      }
      if (e === 2) {
        block(48, 54, 16, 20, "flat");
        block(48, 35, 7, 9, "dome");
      }
      if (e === 3) {
        block(42, 53, 11, 32, "plain");
        block(55, 51, 10, h, "plain");
        block(66, 56, 8, 21, "plain");
      }
      break;
    case "commerce":
    case "finance":
      if (e >= 2) block(51, 49, 13, h, "flat");
      else block(50, 51, 14, h, "dome");
      for (let i = 0; i < 3; i++)
        group(32 + i * 13, 60 + Math.abs(1 - i) * -4, () => {
          p("M-6 1v-10H6v10Z", "#805437");
          p("M-8 -6L-4 -14H6L9 -6Z", "#cc4231");
          p("M-4 -6l3 -8M2 -6l1 -8", "none", "#ffeac2", 3);
          p("M-6 -2H7", "none", "#eab043", 3);
        });
      break;
    case "science":
      block(49, 54, 17, h - 4, "dome");
      group(49, 54 - h, () => {
        p("M-3 -1L19 -17L24 -10L3 4Z", "#f4cf7d");
        p("M19 -18l6 9", "none", "#213946", 4);
      });
      break;
    case "religion":
      block(48, 55, 17, 13 + e * 2, "dome");
      block(31, 58, 5, 24 + e, "spire");
      block(66, 57, 5, 24 + e, "spire");
      break;
    case "culture":
    case "government":
    case "diplomacy":
      if (e > 0) block(50, 46, 14, h - 3, "dome");
      temple(50, 61);
      if (type === "culture") {
        p("M33 56Q50 65 67 56L63 66Q50 74 37 66Z", "#c24c3a");
        p("M36 61Q50 69 64 61", "none", "#ffdb75", 2);
      }
      break;
    case "industry":
      if (e < 2) {
        mill(43, 51);
        block(60, 56, 11, 9, "roof");
      } else stacks(50, 54);
      break;
    case "harbor":
    case "ocean":
      p("M14 56L38 42L67 59L44 71Z", "#ac743d");
      block(35, 51, 7, 23, "spire", "#ed5b31");
      p("M42 57L79 55L71 65L51 67Z", "#733a23");
      p("M60 56V25L76 50L60 52M57 31L44 52L57 51Z", "#fff6d9");
      p("M46 70L71 68M68 71l10 -2", "none", "#dffffa", 1.6);
      break;
    case "agriculture":
      for (let k = 0; k < 6; k++)
        p(
          "M" + (25 + k * 6) + " " + (60 + k * 3) + "l27 -15",
          "none",
          k % 2 ? "#659237" : "#edbd45",
          5,
        );
      mill(44, 54);
      break;
    case "military":
      block(49, 56, 16, 12, "flat");
      for (const x of [34, 63]) {
        block(x, 55, 7, h - 1, "flat");
        group(x, 56 - h, () => p("M-7 0v-5h3v3h3v-3h3v3h3v-3h3v6Z", "#e1cfab"));
      }
      break;
    case "entertainment":
      for (let i = 0; i < 3; i++) oval(50, 57 - i * 4, 23, 12, "#925741");
      oval(50, 44, 24, 13, "#ffe0a1");
      oval(50, 44, 18, 9, "#a54c39");
      oval(50, 46, 15, 6, "#70a445");
      p(
        "M30 54v6M37 56v7M45 58v7M54 58v7M62 56v7M70 54v6",
        "none",
        "#492f34",
        3,
      );
      break;
    case "medicine":
      block(50, 54, 17, h, "plain");
      group(50, 54 - h, () => p("M-8 0H8M0 -5V5", "none", "#d33d34", 4));
      break;
    case "energy":
      if (e < 2) mill(50, 53);
      else {
        stacks(48, 53);
        p("M60 29L46 48H54L48 61L66 41H58L66 29Z", "#ffdf32");
      }
      break;
    case "space":
      block(41, 52, 7, 29, "flat");
      p("M50 56L54 18L60 9L66 18L69 56L60 51Z", "#f4f7e6");
      p("M54 18L60 8L66 18Z M54 39L46 55H54ZM66 39L74 55H66Z", "#e55431");
      break;
    case "airport":
    case "transport":
      block(39, 47, 8, 24, "flat");
      block(39, 24, 11, 6, "plain");
      p("M30 62L71 40", "none", "#414a50", 11);
      p("M31 62L41 57M46 54L56 49M61 46L71 40", "none", "#fff3d1", 2);
      break;
    case "reserve":
      for (let i = 0; i < 8; i++) tree(31 + i * 5, 53 - (i % 3) * 5, 7);
      break;
    case "digital":
      block(50, 56, 15, h, "plain");
      group(50, 56 - h, () =>
        p(
          "M0 0V-12M-5 -6Q-12 -12 -5 -17M5 -6Q12 -12 5 -17",
          "none",
          "#58f7fc",
          2,
        ),
      );
      break;
  }
}

function emit(key, dir) {
  // Keep related institutions legible even with ownership and terrain layers off.
  if (key.startsWith("airport_"))
    p(
      "M25 72L47 53L34 39L39 35L57 45L71 31Q77 29 75 36L64 51L74 69L69 72L54 60L34 78Z",
      "#f8eed2",
    );
  if (key.startsWith("finance_")) {
    p("M35 50H66V68H35Z", "#78563b");
    for (const x of [38, 46, 54, 62])
      p("M" + x + " 50V68", "none", "#ffe39a", 4);
    p("M30 50L51 36L71 50ZM31 68H71V72H31Z", "#e8b456");
  }
  if (key.startsWith("diplomacy_")) {
    p("M23 60V26L40 30L23 36M75 60V26L59 30L75 36", "#f0e4bf");
    oval(50, 38, 8, 8, "#2d9594");
    p("M42 38h16M50 30q-7 8 0 16q7 -8 0 -16", "none", "#fff3b8", 1);
  }
  if (key.startsWith("ocean_")) {
    p("M24 64H82V72H24ZM38 58L50 15H54L66 58H58L52 35L46 58Z", "#df783d");
    p("M41 47L57 39L47 28L55 22M29 72V80M72 72V79", "none", "#384658", 3);
  }
  if (key.startsWith("harbor_") && e >= 2) {
    p("M36 55V18H78M36 36L63 18M72 18V39", "none", "#382f35", 4);
    p("M36 55V18H78M36 36L63 18M72 18V39", "none", "#fabb48", 2);
    p("M43 53H79L73 64H51Z", "#365e81");
    p("M47 44H72V53H47Z", "#b74437");
  }
  if (key.startsWith("agriculture_") && e >= 2) {
    p("M38 63L53 48L68 47L81 57L53 72Z", "#89cdd0");
    p("M38 63L54 59L53 72M54 59L68 47M46 55L61 52L66 65", "none", "#f9f4ca", 2);
  }
  if (key.startsWith("residential_")) {
    housing(44, 60, 9, 12 + e * 4);
    housing(56, 62, 8, 7 + e * 3);
  }
  if (key.startsWith("city_modern_")) {
    if (n >= 1) block(29, 54, 7, 21, "flat");
    if (n === 2) block(69, 57, 7, 38, "plain");
  }

  const alternate =
    "/assets/cities/" +
    key.replace(/^city_(\w+)_(\w+)$/, "city_center_$2_$1") +
    ".svg";
  const url =
      key.startsWith("city_") && fs.existsSync("public" + alternate)
        ? alternate
        : "/assets/" + dir + "/" + key + ".svg",
    file = path.join("public", url);
  const body =
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" stroke-linejoin="round" stroke-linecap="round"><title>' +
    key.replaceAll("_", " ") +
    "</title>" +
    out +
    "</svg>";
  if (process.argv.includes("--generate") && !fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, body, { flag: "wx" });
  }
  entries[key] = url;
  out = "";
  if (!fs.existsSync(file)) {
    issues.push(key + " missing");
    return;
  }
  const svg = fs.readFileSync(file, "utf8");
  if (
    !/^<svg[^>]*width="100"[^>]*height="100"[^>]*viewBox="0 0 100 100"/.test(
      svg,
    ) ||
    /<(?:script|image|foreignObject|style|iframe)|on\w+\s*=|href=|url\(|<!DOCTYPE|undefined/i.test(
      svg,
    ) ||
    svg.includes("NaN") ||
    svg.length > (/^(city|agriculture)_/.test(key) ? 100000 : 60000)
  )
    issues.push(key + " invalid");
}
for (const type of types)
  for (e = 0; e < 4; e++)
    for (n = 0; n < 3; n++) {
      const wet = type === "harbor" || type === "ocean";
      base(wet);
      if (!wet) {
        tree(17, 60);
        tree(78, 53, 4);
        if (n) {
          housing(30, 50, 8, 11 + e * 3);
          housing(65, 48, 9, 11 + e * 4);
          tree(74, 60);
        }
        if (n === 2) {
          housing(47, 42, 8, 13 + e * 5);
          housing(22, 59, 8, 12 + e * 2);
          housing(76, 58, 9, 13 + e * 4);
        }
      } else if (n) {
        block(25, 59, 8, 6, "flat");
        if (n === 2) block(41, 46, 9, 10, "roof");
      }
      landmark(type);
      if (!wet) {
        if (type === "city" || n > 0) {
          housing(34, 67, 8, 6 + e * 2);
          housing(64, 67, 8, 5 + e * 2);
        }
        if (n === 2) {
          housing(48, 73, 8, 7 + e);
          tree(57, 75);
          tree(27, 66);
        }
      } else if (n === 2) block(36, 68, 8, 6);
      emit(
        type + "_" + eras[e] + "_" + sizes[n],
        type === "city" ? "cities/" + eras[e] : "districts/" + type,
      );
    }
e = 0;
for (let i = 0; i < 5; i++) {
  base();
  tree(24, 54, 6);
  tree(71, 48, 5);
  if (i < 2) {
    for (const x of i ? [36, 59, 50] : [49])
      group(x, x === 50 ? 67 : 54, () => {
        p("M-15 0L0 -21L15 0L0 5Z", "#ebc99a");
        p("M-4 3L0 -10L5 3Z", "#543829");
      });
  } else {
    e = i === 2 ? 0 : 1;
    housing(34, 53);
    housing(64, 59);
    housing(45, 65);
    if (i === 3) block(54, 49, 12, 18);
    if (i === 4) temple(49, 57);
  }
  emit("settlement_" + i, "settlements");
}
for (const [name, fn] of Object.entries({
  foundation: () => {
    base();
    p("M25 57l25 -13 25 13 -25 14Z", "none", "#735744", 4);
    p("M26 57v-9M49 69v-9M74 57v-9", "none", "#fcdf9c", 3);
  },
  construction: () => {
    p("M17 82V18H85M17 44L58 18M17 18L34 31M73 18V53", "none", "#41342a", 6);
    p("M17 82V18H85M17 44L58 18M17 18L34 31M73 18V53", "none", "#ffc04c", 3);
    p("M61 52H86V66H61Z", "#a26a34");
  },
  walls: () => {
    p("M9 56L50 78L91 56V69L50 91L9 69Z", "#858388");
    p("M9 56L50 78L91 56", "none", "#fce7b7", 3);
    for (const x of [14, 50, 86]) block(x, x === 50 ? 86 : 66, 7, 14, "flat");
  },
  damage: () => {
    p("M26 91L45 64L61 80L76 72L90 87Z", "#573b39");
    p("M51 74Q27 61 43 36L52 46L56 14Q89 61 51 74", "#ed552c");
    p("M51 71Q44 61 56 42Q68 64 51 71", "#ffd347", "none");
  },
  ruin: () => {
    base();
    block(35, 53, 9, 10, "plain");
    p("M31 71L51 54L55 64L69 52L81 66L57 77Z", "#857664");
  },
  crown: () =>
    p("M9 24L34 47L50 11L66 47L91 24L79 79H21Z", "#ffd260", "#603b21", 6),
  heritage: () => temple(50, 65),
  future: () => {
    p("M8 54Q49 81 92 48M22 34Q51 16 79 30", "none", "#8ffbff", 3);
    oval(75, 57, 3, 3, "#fff");
  },
  snow: () => p("M8 60L35 70L49 80L62 70L94 60L53 88Z", "#e2faff", "none"),
})) {
  fn();
  emit(name, "overlays");
}
for (const b of require("../public/rules/Building.json")) {
  e = b.era <= 2 ? 0 : b.era <= 4 ? 1 : b.era <= 6 ? 2 : 3;
  n = 1;
  if (/Mill|Farm/.test(b.name)) mill(49, 67);
  else if (/Factory|Foundry|Plant/.test(b.name)) stacks(49, 63);
  else if (
    /Temple|Museum|Library|Academy|Theater|University|Palace/.test(b.name)
  )
    temple(50, 65);
  else {
    const id = +b.id.slice(1);
    block(
      50,
      65,
      18,
      14 + (id % 11),
      /Church|Cathedral|Lighthouse|Pagoda/.test(b.name)
        ? "spire"
        : /Mosque|Shrine|Synagogue|Observatory/.test(b.name)
          ? "dome"
          : e >= 2
            ? "flat"
            : "roof",
      ["#d99b36", "#347d84", "#9d4050", "#506e90"][id % 4],
    );
  }
  out = '<g transform="translate(-27 -32) scale(1.55)">' + out + "</g>";
  emit("building_" + b.id.toLowerCase(), "buildings");
}
if (process.argv.includes("--generate"))
  fs.writeFileSync(
    "public/assets/architecture.json",
    JSON.stringify({ eras, sizes, types, entries }, null, 2) + "\n",
  );
else if (
  JSON.stringify(require("../public/assets/architecture.json").entries) !==
  JSON.stringify(entries)
)
  issues.push("Manifest mismatch");
console.log(
  Object.keys(entries).length + " architectural assets checked",
  issues,
);
if (issues.length) process.exitCode = 1;
