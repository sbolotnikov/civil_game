import { studio, Brush } from "./paint";
import { random } from "../engine/generate";
const metals: Record<string, string[]> = {
  Copper: ["#ffecd0", "#ea844a", "#813522"],
  Iron: ["#dceeff", "#8498b5", "#434563"],
  Gold: ["#fffac0", "#ffbf23", "#a3520a"],
  Silver: ["#ffffff", "#c1e3f2", "#6385a8"],
  Tin: ["#f5f0d9", "#c2beb9", "#715f65"],
  Zinc: ["#daffff", "#7cbcc5", "#296687"],
  Nickel: ["#fcf5b8", "#bdaa69", "#64613f"],
  Titanium: ["#e9eeff", "#a5a3db", "#56558a"],
  Platinum: ["#fffff7", "#dde6ee", "#84929a"],
  Aluminum: ["#dcfffc", "#9bc3ef", "#486ca6"],
  Lead: ["#ede9ff", "#8883a9", "#463952"],
  Cobalt: ["#b4f9ff", "#3881ff", "#182588"],
};
const gems: Record<string, string[]> = {
  Diamonds: ["#ffffff", "#8deaff", "#367ccb"],
  Emeralds: ["#a5ffcb", "#12d282", "#00635b"],
  Rubies: ["#ffb795", "#ff3157", "#860b42"],
  Sapphires: ["#9bf6ff", "#4196ff", "#262fa3"],
  Gems: ["#f4ceff", "#c25aff", "#5a2488"],
  Amber: ["#fff1a6", "#ff9f12", "#ac4019"],
  Jade: ["#d2ffcb", "#61cc88", "#157162"],
};
const rocks: Record<string, string[]> = {
  Stone: ["#e7daba", "#98897d", "#4f4c4d"],
  Coal: ["#8aa7c5", "#414962", "#111423"],
  Granite: ["#f5c6bb", "#b98b88", "#604c56"],
  Limestone: ["#fff6c8", "#d9bf8c", "#9a7746"],
  Obsidian: ["#c2aafa", "#523b7c", "#181029"],
  Clay: ["#ffb075", "#c7532f", "#782c23"],
  Marble: ["#fffdf4", "#c8e1eb", "#7290a9"],
  Truffles: ["#cb976b", "#835044", "#311e2b"],
};
const crystals: Record<string, string[]> = {
  Niter: ["#fffed3", "#dec482", "#967a54"],
  Uranium: ["#fbff82", "#8cd343", "#266e38"],
  Salt: ["#ffffff", "#d5f0ff", "#83b3d3"],
  Gypsum: ["#fff4e7", "#ffce9d", "#cb886c"],
  Lithium: ["#ffe8ed", "#ed9fc2", "#8b5189"],
  "Rare Earth Elements": ["#fff7ae", "#5adcd6", "#3f429b"],
};
export function resource(c: Brush, f: string) {
  const { gradient: g, path: p, line: l, dot, ball, star } = studio(c),
    r = random(f);
  const gold = g(20, 22, 60, 80, "#fffbb0", "#ffc437", "#cf6a17"),
    leaf = g(28, 23, 64, 73, "#d4f874", "#64b344", "#206038"),
    ivory = g(32, 24, 60, 79, "#fff9dd", "#eee1b8", "#ac8861");
  const eye = (x: number, y: number) => {
    dot(x, y, 3.4, 3.7, "#181b23");
    dot(x - 1, y - 1, 1, 1, "white");
  };
  const mirror = (fn: () => void) => {
    fn();
    c.save();
    c.translate(100, 0);
    c.scale(-1, 1);
    fn();
    c.restore();
  };
  const leaves = () => {
    p("M48 40Q24 43 21 21Q47 14 48 40M50 38Q51 15 77 21Q72 42 50 38", leaf);
    l("M30 26L50 39 68 25", "#335b2c", 2);
  };
  dot(51, 78, 25, 5, "#040b1880");
  if (metals[f]) {
    const [a, b, d] = metals[f];
    for (const [x, y] of [
      [30, 55],
      [53, 55],
      [41, 36],
    ]) {
      c.save();
      c.translate(x, y);
      p("M-12 13L-6 0 10 -8 25 -8 31 6 13 17Z", d, "#25292b", 1.6);
      p("M-6 0L10 -8H25L9 3Z", a);
      p("M-12 13L-6 0 9 3 13 17Z", g(-8, 2, 10, 15, a, b));
      p("M9 3L25 -8 29 1 12 12Z", g(9, 3, 26, 5, d, b));
      c.restore();
    }
    star(42, 33, 9);
  } else if (gems[f]) {
    const [a, b, d] = gems[f];
    if (f === "Amber" || f === "Jade") {
      ball(50, 51, 25, 32, a, b, d, 0.5);
      l("M34 48Q34 35 48 29", "#fffb", 4);
      star(62, 59, 7);
    } else {
      p("M15 41L32 22H68L85 41 50 81Z", b, a, 2);
      p("M15 41L32 22 39 41 50 81Z", d);
      p("M32 22L50 23 39 41Z M39 41L50 81 61 41Z", a);
      p("M50 23L61 41 68 22Z M61 41L85 41 50 81Z", d);
      p("M68 22L85 41 61 41Z", a);
      l("M16 41H85M32 22L39 41 50 23 61 41 68 22", "#ffffffa8", 1.6);
      star(30, 25, 10);
    }
  } else if (rocks[f]) {
    const [a, b, d] = rocks[f];
    for (const [x, y, s] of [
      [25, 32, 1],
      [15, 54, 0.69],
      [49, 48, 0.84],
    ]) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.rotate(r() * 0.26 - 0.13);
      p("M0 23L9 4 27 0 42 11 40 31 20 36 3 30Z", d, "#1c2434", 2);
      p("M0 23L9 4 27 0 23 15 3 30Z", a);
      p("M23 15L27 0 42 11 34 26 20 36 3 30Z", b);
      for (let j = 0; j < 10; j++)
        dot(8 + r() * 24, 9 + r() * 17, 1 + r() * 2, 1, j % 2 ? a : d);
      c.restore();
    }
  } else if (crystals[f]) {
    const [a, b, d] = crystals[f];
    for (const angle of [-0.64, 0.63, -0.14]) {
      c.save();
      c.translate(49, 76);
      c.rotate(angle);
      if (angle !== -0.14) c.scale(0.84, 0.8);
      p("M-12 -4V-43L0 -59 13 -44V-6L0 2Z", b, d, 1.5);
      p("M-12 -43L0 -59 1 -37V1L-12 -4Z", a);
      p("M1 -37L13 -44V-6L0 2Z", d);
      c.restore();
    }
    star(40, 26, 9);
  } else if (
    /Cattle|Sheep|Buffalo|Horses|Camels|Deer|Reindeer|Elephants|Llamas/.test(f)
  ) {
    const wool = /Sheep|Llamas/.test(f),
      antlers = /Deer|Reindeer/.test(f),
      ele = f === "Elephants";
    const coat = ele
      ? "#8ca7bb"
      : wool
        ? "#fff2d6"
        : f === "Buffalo"
          ? "#825241"
          : f === "Cattle"
            ? "#db8450"
            : f === "Camels"
              ? "#eabe72"
              : f === "Reindeer"
                ? "#978979"
                : "#bc713d";
    if (f === "Reindeer")
      mirror(() => l("M26 29L13 28 12 20M32 27L43 17", "#fff9d8", 3.6));
    if (antlers)
      mirror(() => l("M39 37Q17 26 24 16M32 32L34 15M23 26L15 21", ivory, 4));
    if (/Cattle|Buffalo/.test(f))
      mirror(() => p("M40 31Q24 35 19 17Q13 41 35 44", ivory));
    if (wool)
      for (let j = 0; j < 14; j++)
        ball(
          50 + 22 * Math.cos(j),
          47 + 19 * Math.sin(j),
          10,
          11,
          "#fff",
          coat,
          "#b49376",
        );
    mirror(() => {
      p(
        ele
          ? "M42 34Q6 13 13 51Q13 75 38 61"
          : /Horses|Llamas/.test(f)
            ? "M34 42Q21 18 33 12L44 34"
            : "M38 44Q24 24 14 34Q15 51 38 49",
        coat,
        "#53392c",
      );
      if (ele) p("M33 58Q27 72 17 70Q25 79 40 66", ivory);
    });
    p(
      "M28 41Q30 24 50 27Q72 25 72 43L64 67Q61 79 50 80Q37 80 34 66Z",
      g(26, 34, 70, 70, coat, coat, "#543632"),
    );
    if (!ele) p("M40 29L51 61 59 30Q52 26 40 29", ivory);
    mirror(() => eye(38, 49));
    if (ele) l("M50 59Q52 92 68 74", coat, 12);
    else {
      dot(50, 69, 14, 10, antlers ? "#412422" : "#e8ae85");
      mirror(() => dot(44, 68, 2.4, 3, "#372528"));
    }
    if (f === "Horses") p("M34 27Q54 15 67 35L49 30 41 44 42 32Z", "#5a2d25");
  } else if (/Crabs|Lobsters|Shrimp/.test(f)) {
    const shell = g(25, 22, 63, 71, "#ffd790", "#ff6944", "#b72632");
    if (f === "Shrimp") {
      l("M29 41C69 5 94 77 46 72", shell, 18);
      p("M49 71L24 57 25 77Z", shell);
      eye(32, 39);
      l("M29 34Q9 23 39 15", "#ffdb99");
    } else {
      mirror(() => {
        for (let j = 0; j < 3; j++)
          l(
            "M40 " +
              (49 + j * 7) +
              "Q19 " +
              (39 + j * 8) +
              " 18 " +
              (56 + j * 6),
            shell,
            4,
          );
        p("M33 53Q6 43 22 22L25 34 34 26Q39 36 28 41Z", shell);
      });
      if (f === "Lobsters") {
        p("M49 67L34 83 67 83Z", shell);
        for (let j = 0; j < 4; j++) dot(50, 72 - j * 6, 9 + j, 5, shell);
      }
      dot(50, 51, f === "Crabs" ? 22 : 14, 16, shell);
      mirror(() => {
        dot(42, 40, 5, 6, "#fff");
        eye(42, 40);
      });
    }
  } else if (/Fish|Salmon|Whales/.test(f)) {
    const fin =
      f === "Salmon" ? "#fa835d" : f === "Fish" ? "#23ccdf" : "#6e9ddd";
    p(
      "M14 51Q29 20 66 44L85 28 81 51 85 70 66 56Q31 83 14 51Z",
      g(40, 33, 40, 69, fin, fin, "#f4f6ce"),
    );
    p("M34 35L39 22 59 39M39 51L55 46 48 62Z", fin);
    eye(28, 46);
    if (f === "Whales") l("M40 34Q34 13 25 23M40 34Q47 11 57 21", "#baf7ff", 4);
    else l("M35 39Q44 50 35 62", "#1b576c", 2.5);
  } else if (f === "Turtles") {
    mirror(() => {
      dot(29, 35, 8, 15, leaf, -0.8);
      dot(34, 72, 7, 10, leaf, 0.5);
    });
    dot(50, 23, 9, 11, leaf);
    ball(50, 51, 22, 28, "#f8d674", "#78ad4b", "#37663b");
    l(
      "M50 34L64 42 62 58 50 67 38 58 36 42Z M50 34V24M36 42L29 40M64 42L71 40M50 67V77",
      "#344b30",
      3,
    );
  } else if (/Seaweed|Coral/.test(f)) {
    for (let j = 0; j < 5; j++) {
      const x = 21 + j * 14,
        y = 22 + r() * 17;
      l(
        "M50 78Q" + x + " 65 " + x + " " + y,
        f === "Coral" ? "#ff7c69" : leaf,
        6,
      );
      l(
        "M" + x + " " + (y + 17) + "l" + (j % 2 ? -8 : 8) + " -10",
        f === "Coral" ? "#ffb179" : "#ace568",
        5,
      );
    }
  } else if (/Oil|Mercury|Natural Gas|Rubber/.test(f)) {
    p(
      "M50 13Q40 29 30 45A24 24 0 1 0 70 45Z",
      g(
        28,
        27,
        68,
        74,
        ...(f === "Oil"
          ? ["#4a5669", "#0a0d19", "#36364a"]
          : f === "Natural Gas"
            ? ["#c0fbff", "#28ccff", "#2466fb"]
            : f === "Mercury"
              ? ["white", "#8498a8", "white"]
              : ["#fff3cf", "#d88d3e", "#713f28"]),
      ),
      "#eff4eaba",
    );
    l("M36 59Q35 49 44 39", "#fffc", 5);
    if (f === "Natural Gas") p("M50 71Q34 62 51 41Q67 66 50 71", "#d7ffff");
  } else if (f === "Bananas") {
    for (let j = 0; j < 3; j++) {
      c.save();
      c.translate(59, 24);
      c.rotate(j * 0.34 - 0.28);
      p("M0 0Q8 40 -39 37Q-34 54 -16 49Q14 43 5 0Z", gold, "#93551b", 1.3);
      c.restore();
    }
    l("M57 22L61 29", "#916134", 6);
  } else if (/Wheat|Rice|Barley|Oats|Maize/.test(f)) {
    c.translate(50, 52);
    c.rotate(0.41);
    if (f === "Maize") {
      dot(0, -4, 15, 30, gold);
      for (let y = -23; y < 20; y += 7)
        for (let x = -8; x < 12; x += 8) dot(x, y, 3, 3, "#ffe484");
      p("M0 33Q-24 25 -23 -10Q-6 0 0 33Q0 0 22 -14Q22 20 0 33", leaf);
    } else {
      l("M0 34V-30", gold, 4);
      for (let i = 0; i < 5; i++)
        for (const s of [-1, 1]) {
          const x = s * (f === "Oats" ? 15 : 9),
            y = 10 - i * 9;
          if (f === "Barley") l("M" + x + " " + y + "l" + s * 5 + " -17", gold);
          dot(x, y, 5, 10, /Rice|Oats/.test(f) ? ivory : gold, s * 0.85);
        }
      dot(0, -30, 5, 8, gold);
    }
  } else if (/Tea|Tobacco|Dyes|Silk|Spices|Sugar|Incense/.test(f)) {
    if (f === "Silk") {
      p(
        "M26 22H75L61 70 18 63Z",
        g(21, 30, 65, 52, "#fff7d0", "#ea769f", "#ffdecd", "#bb3960"),
      );
      l("M30 24H72", ivory, 12);
    } else if (/Sugar|Incense/.test(f)) {
      for (let j = 0; j < 3; j++)
        l(
          "M" + (34 + j * 9) + " 74L" + (31 + j * 18) + " 30",
          f === "Sugar" ? leaf : "#e69b49",
          8,
        );
      if (f === "Incense") l("M47 29Q66 22 45 12", "#fffa", 5);
      else leaves();
    } else {
      const pigment =
        f === "Spices"
          ? "#ff4735"
          : f === "Dyes"
            ? "#a97bec"
            : f === "Tea"
              ? "#7bbd3e"
              : "#af6b36";
      for (let j = 0; j < 3; j++) {
        c.save();
        c.translate(46, 75);
        c.rotate(j * 0.78 - 0.69);
        p(
          "M0 0Q-26 -30 0 -58Q25 -29 0 0",
          g(-11, -33, 12, -36, pigment, pigment, "#402935"),
        );
        l("M0 -2V-47", "#ffdf9eaa");
        c.restore();
      }
    }
  } else if (
    /Grapes|Wine|Cotton|Coffee|Cocoa|Citrus|Olives|Apples|Potatoes|Pearls/.test(
      f,
    )
  ) {
    if (f !== "Pearls" && f !== "Potatoes") leaves();
    if (f === "Grapes" || f === "Wine") {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4 - j; i++)
          ball(
            29 + j * 7 + i * 14,
            41 + j * 12,
            9,
            9,
            "#efc9fe",
            "#9554c4",
            "#542176",
          );
      if (f === "Wine") {
        l("M69 55V77M61 77H77", "#fff", 3);
        p("M57 33H80Q84 57 69 58Q53 56 57 33", "#952346", "white");
      }
    } else if (f === "Apples" || f === "Citrus") {
      ball(
        50,
        54,
        26,
        24,
        "#ffe796",
        f === "Citrus" ? "#ffaf26" : "#f14326",
        "#a9311e",
      );
      l("M50 39L54 21", "#59351f", 4);
    } else {
      const shades =
        f === "Olives"
          ? ["#eff89d", "#94b335", "#37411b"]
          : f === "Pearls" || f === "Cotton"
            ? ["white", "#fdf4ec", "#a8a5c5"]
            : f === "Potatoes"
              ? ["#ffe5a7", "#dc9b4c", "#804420"]
              : ["#f8bd73", "#a65424", "#50242b"];
      for (const [x, y, a] of [
        [34, 49, -0.5],
        [64, 43, 0.5],
        [55, 66, 1],
      ]) {
        ball(
          x,
          y,
          15,
          f === "Cotton" || f === "Pearls" ? 15 : 19,
          shades[0],
          shades[1],
          shades[2],
          a,
        );
        if (f === "Coffee" || f === "Cocoa") {
          c.save();
          c.translate(x, y);
          c.rotate(a);
          l(
            "M0 -15C-11 -6 10 7 0 15",
            f === "Coffee" ? "#3a170d" : "#fdc374",
            3,
          );
          c.restore();
        }
      }
      if (f === "Pearls") star(62, 34, 12);
    }
  } else if (f === "Honey") {
    for (const [x, y] of [
      [36, 41],
      [65, 41],
      [50, 66],
    ]) {
      c.save();
      c.translate(x, y);
      p("M0 -17L15 -8V8L0 17 -15 8V-8Z", gold, "#fff0a1", 3);
      c.restore();
    }
  } else if (f === "Timber") {
    for (const [x, y] of [
      [16, 59],
      [42, 62],
      [30, 40],
    ]) {
      l("M" + x + " " + y + "l27 -17", "#98512d", 20);
      dot(x, y, 10, 10, ivory);
      dot(x, y, 5, 5, "#ce8144");
    }
  } else if (f === "Ivory") {
    mirror(() => p("M34 25Q5 66 49 77Q24 56 46 33Z", ivory));
  } else if (f === "Furs") {
    p(
      "M16 30L32 16 51 29 69 16 84 30 67 45 79 71 60 80 50 71 35 81 20 70 33 46Z",
      g(19, 33, 80, 45, "#fff2b6", "#b2632e", "#713625", "#e7b96a"),
    );
    l("M50 30V66", "#45231a", 4);
  } else if (f === "Antiquity Site") {
    l("M34 37Q8 28 32 55M65 37Q92 28 68 55", gold, 5);
    p("M35 19H65L59 32Q86 54 57 73L66 79H34L43 73Q13 54 41 32Z", gold);
    l("M30 49H70M35 60H65", "#6b361b", 5);
  } else if (f === "Shipwreck") {
    p("M15 53H85L69 72H35Z", "#c07940");
    p("M48 15L22 48H48M54 20V48H77", ivory);
    l("M22 73Q35 64 50 73T79 73", "#71defe", 5);
  } else if (f === "Fossil Bed") {
    l("M75 69C97 18 24 6 22 49S72 81 64 48Q53 29 42 48T54 55", ivory, 9);
  } else if (f === "Buried Settlement" || f === "Ancient Ruins") {
    p("M15 35L50 16 85 35Z", ivory);
    for (const x of [29, 50, 71])
      l(
        "M" + x + " 40V" + (x === 50 && f === "Ancient Ruins" ? 54 : 70),
        ivory,
        11,
      );
    l("M19 73H81", ivory, 8);
    if (f === "Buried Settlement") p("M10 65L67 45 88 70 50 84Z", gold);
  } else {
    ball(
      50,
      50,
      28,
      28,
      "#ffefb8",
      "hsl(" + Math.floor(r() * 360) + " 65% 50%)",
      "#1b2530",
    );
    star(49, 48, 23);
  }
}
