import { Brush, studio } from "./paint";
import { summit } from "../landscape";
import { random } from "../engine/generate";

export function wonder(c: Brush, f: string) {
  const { gradient: g, path: p, line: l, dot, star } = studio(c),
    r = random(f);
  const arid =
    /Arch|Sahara|Desert|Uluru|Canyon|Gobustan|Cappadocia|Pinnacles|Danxia|Dead Sea|Mato/.test(
      f,
    );
  const cold =
    /Everest|Elbrus|Himalayas|Matterhorn|Eyja|Baikal|Dover|Vinland|Ararat|Uyuni/.test(
      f,
    );
  const volcanic = /Vesuvius|Etna|Eyja|Volcano/.test(f);
  const water =
    /Sea|Lake|Bay|Falls|Delta|Fjord|fjord|Piopi|Spring|Reef|Hole|Islands|Triangle|Dover|Causeway|Vinland|Kil$|Pantanal|Uyuni|Pamukkale|Youth|Hollow/.test(
      f,
    );
  const sunset = volcanic || r() < 0.25;
  const top = arid
    ? "#91639a"
    : sunset
      ? "#62458b"
      : cold
        ? "#264f91"
        : "#157faa";
  c.fillStyle = g(
    0,
    0,
    0,
    64,
    top,
    sunset ? "#f88457" : arid ? "#f1ab63" : "#78d7dc",
    "#ffe5a8",
  );
  c.fillRect(0, 0, 100, 100);
  const sun = 28 + r() * 44;
  dot(sun, 30, 17, 17, "#ffe99644");
  dot(sun, 30, 12, 12, "#fff4be");
  for (let j = 0; j < 11; j++)
    dot(r() * 100, 10 + r() * 27, r() * 21, 0.35 + r(), "#fff4cc66");
  function ridge(y: number, h: number, ink: string) {
    c.beginPath();
    c.moveTo(-3, 102);
    for (let i = -1; i <= 16; i++) c.lineTo(i * 7, y - r() * h);
    c.lineTo(103, 102);
    c.closePath();
    c.fillStyle = ink;
    c.fill();
  }
  ridge(56, 18, arid ? "#c16e45" : cold ? "#96b0c6" : "#497d88");
  ridge(66, 20, arid ? "#8c4335" : cold ? "#576c8b" : "#216160");
  function sea(y: number, a = "#62e1d6", b = "#10517f") {
    c.fillStyle = g(0, y, 0, 99, a, b);
    c.fillRect(0, y, 100, 100 - y);
    for (let j = 0; j < 55; j++)
      dot(
        r() * 100,
        y + r() * (97 - y),
        r() * 8,
        0.2 + r() * 0.55,
        "#f4fff981",
      );
  }
  if (water)
    sea(
      53,
      f === "Lake Retba"
        ? "#ffc5bd"
        : f === "Lake Baikal"
          ? "#e6f9ff"
          : "#78e1db",
      f === "Lake Retba" ? "#d74480" : "#0e507c",
    );
  const stone = g(0, 25, 0, 83, "#ffc877", "#cf6032", "#743136");
  const chalk = g(0, 24, 0, 83, "#fffeea", "#e6cca7", "#958480");
  function pillar(
    x: number,
    y: number,
    w: number,
    h: number,
    a: string,
    b: string,
    green = false,
  ) {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    p("M-.6 0L-.4 -.87 -.12 -1 .35 -.94 .55 0Z", a);
    p("M-.12 -1L.35 -.94 .55 0 -.13 0 .02 -.61Z", b);
    p("M-.39 -.85L-.13 -.97 -.29 -.19Z", "#fff5");
    if (green) dot(0, -0.92, 0.46, 0.09, "#8eaf4d");
    c.restore();
  }
  if (
    f === "Mount Fuji" ||
    f === "Mount Kilimanjaro" ||
    f === "Eyjafjallajökull"
  ) {
    const ice = f === "Eyjafjallajökull",
      fuji = f === "Mount Fuji";
    if (ice)
      for (let j = 0; j < 18; j++)
        dot(45 + j * 1.4, 27 - j * 1.7, 6 + r() * 12, 6 + r() * 6, "#634d64ba");
    p(
      "M-10 77Q24 60 42 24H57Q75 57 110 77Z",
      g(14, 38, 80, 75, "#d5c9af", "#586586", "#263853"),
    );
    p("M42 24L27 65 43 49 50 28 60 60 85 75 52 78 35 73 15 74Z", "#263c57aa");
    p("M22 51L42 23H57L78 53 59 39 60 48 51 35 43 46 45 36Z", "#fff9f1");
    if (ice) {
      l("M41 23H56L62 40 69 47", "#ff783c", 3);
      ridge(85, 19, "#e3f4fc");
    } else if (fuji) {
      sea(73);
      for (let i = 0; i < 16; i++)
        dot(r() * 26, 65 + r() * 21, r() * 7, 4, "#ffafbf");
    } else {
      ridge(82, 13, "#d7ad59");
      l("M24 87L26 62 17 55M26 64L38 53", "#463432", 4);
      dot(25, 53, 23, 7, "#364623");
    }
  } else if (/Falls|Plitvice|Youth/.test(f)) {
    const angel = f === "Angel Falls",
      h = angel ? 18 : 35,
      wide = f === "Niagara Falls" ? 89 : angel ? 16 : 65;
    ridge(h + 14, 11, "#2f793d");
    ridge(h + 20, 10, "#154638");
    c.fillStyle = g(0, h, 0, 77, "#26655b", "#372e35");
    c.fillRect(0, h + 9, 100, 67);
    sea(76);
    for (let j = 0; j < 24; j++) {
      const x = 50 - wide / 2 + (j * wide) / 24,
        y =
          h +
          (f === "Iguazu Falls"
            ? Math.sin(j * 0.44) * 8
            : Math.abs(j - 12) * 0.55);
      l(
        "M" + x + " " + y + "q5 18 " + (r() * 9 - 5) + " " + (78 - y),
        j % 3 === 0 ? "#97dfe9" : "#ffffee",
        wide / 21 + 1,
      );
      dot(x, 77 + r() * 4, 3 + r() * 7, r() * 5 + 3, "#e4fff5b9");
    }
    if (f === "Fountain of Youth") {
      l("M50 70Q45 7 26 43M50 70Q53 7 75 43", "#fcffff", 4);
      star(50, 24, 12);
    }
  } else if (
    /Great Blue Hole|Grand Prismatic|Eye of the Sahara|Crater Lake|Ik-Kil/.test(
      f,
    )
  ) {
    const colors =
      f === "Grand Prismatic Spring"
        ? ["#b34114", "#fb8424", "#ffce45", "#80e8bb", "#13bbdf", "#095191"]
        : f === "Eye of the Sahara"
          ? ["#79403a", "#e8a350", "#985039", "#e9bc73", "#78493d", "#d58250"]
          : f === "Great Blue Hole"
            ? ["#1384ac", "#4be3df", "#a4ffdb", "#1776ae", "#06275d", "#051635"]
            : [
                "#173e3f",
                "#5d814e",
                "#6c7453",
                "#66d6db",
                "#218dbe",
                "#164678",
              ];
    colors.forEach((color, i) => dot(50, 60, 68 - i * 9, 47 - i * 6, color));
    for (let i = 0; i < 70; i++) {
      const a = r() * 6.28;
      dot(
        50 + Math.cos(a) * 44,
        60 + Math.sin(a) * 30,
        r() * 3 + 1,
        r() * 2,
        colors[i % 3],
      );
    }
    if (f === "Crater Lake") pillar(48, 69, 13, 11, "#638048", "#364c40", true);
  } else if (/Reef|Galápagos|Triangle/.test(f)) {
    sea(37, "#30d8d5", "#093166");
    if (f === "Bermuda Triangle") {
      p("M18 38H82L50 81Z", "#162343ab", "#b7fbfa", 3);
      star(50, 52, 13);
    } else
      for (let i = 0; i < 70; i++) {
        const a = r() * 5 + 1,
          x = 50 + 34 * Math.cos(a),
          y = 57 + 22 * Math.sin(a);
        dot(x, y, r() * 11 + 2, 4 + r() * 4, i % 3 ? "#6edfc0" : "#efe5ac");
        dot(
          x,
          y,
          2 + r() * 6,
          2 + r() * 3,
          f === "Great Barrier Reef"
            ? i % 2
              ? "#fd835e"
              : "#d64470"
            : "#498749",
        );
      }
  } else if (f === "Delicate Arch" || f === "Tianmen Mountain") {
    ridge(78, 10, arid ? "#b84f22" : "#42723a");
    p(
      "M13 76L23 32 43 19 72 23 81 48 84 77 67 76Q65 33 49 37Q32 38 32 76Z",
      arid ? stone : chalk,
    );
    p("M22 75L30 36 48 26 67 32Q35 30 32 76Z", "#6c2d20");
    l("M22 32L44 20 72 23", "#ffdc95", 3);
  } else if (/Dunes|Zhangye|Grand Canyon|Chocolate/.test(f)) {
    const canyon = f === "Grand Canyon";
    for (let j = 0; j < 6; j++) {
      const y = 34 + j * 10;
      if (f === "Chocolate Hills")
        for (let k = 0; k < 5; k++)
          dot(
            k * 24 + r() * 16,
            y + 15,
            15,
            16 + r() * 15,
            g(k * 24, y, k * 24 + 18, y + 20, "#e7dc6c", "#916022", "#453a26"),
          );
      else
        p(
          "M0 " + y + "q28 -13 53 2T110 " + (y + 1) + "V100H0Z",
          f === "Zhangye Danxia"
            ? [
                "#803c51",
                "#f8a842",
                "#bf5342",
                "#819593",
                "#e7c479",
                "#b73b29",
              ][j]
            : g(0, y - 5, 0, y + 14, "#ffd786", canyon ? "#9c3922" : "#d27729"),
        );
    }
    if (canyon) l("M59 40C10 49 83 63 61 68S29 80 47 94", "#49b6cb", 5);
  } else if (
    /Uluru|Roraima|Mato Tipila|Dover|Yosemite|Lysefjord|Piopiotahi/.test(f)
  ) {
    const mesa = f === "Uluru",
      dover = f === "Cliffs of Dover",
      x = dover ? 69 : 50,
      y = mesa ? 39 : 19,
      w = mesa ? 40 : dover ? 38 : 26;
    if (!water) ridge(79, 13, arid ? "#c46d2c" : "#518849");
    p(
      "M" +
        (x - w - 6) +
        " 76L" +
        (x - w * 0.8) +
        " " +
        (y + 8) +
        "L" +
        (x - w * 0.4) +
        " " +
        y +
        "H" +
        (x + w * 0.6) +
        "L" +
        (x + w) +
        " 75Z",
      mesa || arid ? stone : chalk,
    );
    for (let j = 0; j < 10; j++) {
      const u = x + w * (r() * 1.36 - 0.61);
      l(
        "M" +
          u +
          " " +
          (y + r() * 12 + 3) +
          "l" +
          (r() * 9 - 5) +
          " " +
          (56 - y),
        "#442c354a",
        1 + r() * 4,
      );
    }
    if (!mesa && f !== "Mato Tipila") dot(x, y + 2, w * 0.65, 4, "#75903d");
  } else if (
    /Wulingyuan|Pillars|Karst|Pinnacles|Torres|Tsingy|Cappadocia|Causeway|Bay|Gobustan|Desert|Beyda/.test(
      f,
    )
  ) {
    const desert = /Desert|Beyda/.test(f);
    if (!water) ridge(75, 15, arid ? "#d59759" : "#488952");
    for (let j = 0; j < 10; j++)
      pillar(
        r() * 92 + 4,
        56 + j * 3,
        desert ? 20 : 9 + r() * 16,
        (f === "Giant's Causeway" ? 12 : 30) * (0.55 + r() * 1.4),
        arid ? "#f7d79c" : "#a4b8ad",
        arid ? "#b37659" : "#33526b",
        !arid && f !== "Giant's Causeway",
      );
    if (f === "Cappadocia") {
      dot(36, 26, 12, 14, "#ef6243");
      dot(36, 26, 5, 14, "#ffcc60");
      p("M32 41H40L38 46H34Z", "#553834");
    }
  } else if (/Amazon|Pantanal|Kakadu/.test(f)) {
    ridge(40, 18, "#5b9f45");
    ridge(67, 29, "#2e753e");
    for (let j = 0; j < 4; j++)
      l(
        "M45 25C" +
          r() * 100 +
          " 45 " +
          r() * 100 +
          " 65 " +
          (10 + j * 25) +
          " 95",
        "#64d7ce",
        3 + j,
      );
  } else if (/Geysers|Yellowstone|Pamukkale/.test(f)) {
    for (let j = 0; j < 5; j++) {
      dot(50, 46 + j * 10, 55 - j * 4, 13, "#fff6d7");
      dot(50, 43 + j * 10, 51 - j * 4, 9, "#41c8cc");
    }
    if (f !== "Pamukkale")
      for (let j = 0; j < 28; j++)
        dot(
          50 + r() * 18 - 9,
          14 + r() * 46,
          3 + r() * 7,
          6 + r() * 6,
          "#fffef4bd",
        );
  } else if (/Païtiti|Vinland|Bled/.test(f)) {
    dot(50, 70, 32, 10, "#446c35");
    for (let j = 0; j < 4; j++) {
      const x = 23 + j * 14,
        y = j === 2 ? 34 : 49;
      c.fillStyle = f === "Païtiti" ? "#ffce63" : "#fff1c1";
      c.fillRect(x, y, 13, 70 - y);
      p("M" + (x - 3) + " " + y + "l9 -17 10 17Z", "#9a3629");
      c.fillStyle = "#382e33";
      c.fillRect(x + 4, y + 4, 4, 8);
    }
  } else if (!water) {
    ridge(83, 16, cold ? "#b5d6e8" : "#599142");
    if (volcanic) {
      for (let j = 0; j < 13; j++)
        dot(48 + r() * 17, 25 - r() * 19, 6 + r() * 8, 7, "#61516faa");
      p(
        "M2 82L43 31H61L98 82Z",
        g(21, 40, 72, 62, "#ae6042", "#4e3347", "#282539"),
      );
      l("M42 31L61 31M49 33L40 50 43 54 29 69M56 32L67 59", "#ff773a", 4);
    } else {
      for (let j = 0; j < 3; j++)
        summit(c, 18 + j * 34, 85, 64, 42 + r() * 30, j, cold);
      summit(
        c,
        49,
        91,
        f === "Mount Fuji" ? 122 : f === "Matterhorn" ? 71 : 101,
        85,
        Math.floor(r() * 10),
        true,
      );
      if (f === "Mount Everest" || f === "Himalayas") ridge(97, 19, "#cee8ef");
    }
  }
  for (let j = 0; j < 42; j++) {
    const x = r() * 100,
      y = 87 + r() * 16;
    dot(
      x,
      y,
      2 + r() * 7,
      2 + r() * 4,
      water ? "#94f8f74a" : arid ? "#71381f75" : "#123f39aa",
    );
  }
}
