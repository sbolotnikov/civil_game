// Vector art for map tokens and the unit catalogue. Each output remains independently editable.
const fs = require("node:fs");
const units = require("../public/rules/Unit.json");
const ink = "#101d2c",
  ivory = "#fff3c8",
  gold = "#ffbd50",
  sea = "#45dbed";
const path = (d, fill = "none", stroke = ink, w = 3) =>
  '<path d="' +
  d +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  w +
  '"/>';
const dot = (x, y, r, c, w = 2) =>
  '<circle cx="' +
  x +
  '" cy="' +
  y +
  '" r="' +
  r +
  '" fill="' +
  c +
  '" stroke="' +
  ink +
  '" stroke-width="' +
  w +
  '"/>';
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
function armor(id) {
  const [light, dark] = {
    41: ["#e0eb96", "#507144"],
    43: ["#ffdb89", "#af5437"],
    44: ["#adf7ed", "#236680"],
    47: ["#ebceff", "#7253b2"],
  }[id];
  const future = id === 47,
    fast = id === 44;
  return (
    path("M9 57 H91 L82 76 Q78 82 69 82 H29 Q17 82 9 66Z", ink, ivory, 2) +
    repeat(
      fast ? 3 : 4,
      (i) =>
        dot((fast ? 27 : 24) + i * (fast ? 23 : 17), 69, fast ? 10 : 7, light) +
        dot((fast ? 27 : 24) + i * (fast ? 23 : 17), 69, 3, dark, 0),
    ) +
    path("M8 56 L18 43 H68 L91 53 L94 62 H7Z", dark) +
    path("M9 55 L19 43 H66 L88 54Z", light) +
    path(
      future ? "M47 29L92 17L94 26L49 38Z" : "M50 30L94 25L95 34L50 39Z",
      future ? sea : ivory,
    ) +
    path(
      fast
        ? "M16 43L24 22H48L62 43Z"
        : future
          ? "M12 43L28 18L55 22L70 43Z"
          : "M17 43L23 26Q37 17 53 25L64 43Z",
      dark,
    ) +
    path("M24 31L29 24H48L54 31Z", light, "none") +
    path("M31 36H43", "none", future ? sea : gold, 4) +
    path("M17 55H32M72 55H82", "none", ivory, 3) +
    (id === 43
      ? path("M10 51H62V62H10Z", dark) +
        path("M28 53V60M45 53V60", "none", gold, 3)
      : "")
  );
}
function ship(id) {
  const modern = id >= 56,
    small = id === 48,
    early = [48, 50, 52, 53].includes(id);
  let top = "";
  if (small) {
    top =
      path("M24 23L56 77M74 23L42 77", "none", ink, 9) +
      path("M24 23L56 77M74 23L42 77", "none", gold, 4);
  } else if (!modern) {
    const count = [54, 55].includes(id) ? 3 : [51, 52].includes(id) ? 2 : 1;
    top = repeat(count, (i) => {
      const x = count === 1 ? 43 : count === 2 ? 31 + i * 32 : 23 + i * 23,
        y = count === 1 ? 17 : Math.abs(i - 1) * 10 + 12;
      const sail = id === 53 ? "#fc7252" : id === 50 ? "#ffcc65" : ivory;
      return (
        '<g transform="translate(' +
        x +
        " " +
        y +
        ')">' +
        path("M0 0V49", "none", ink, 4) +
        path("M0 0L16 5L0 9Z", "#ee5d3f", ink, 1.8) +
        (id === 49 || id === 54
          ? path(
              "M3 11L" + (count === 1 ? 32 : 18) + " " + (51 - y) + "H3Z",
              sail,
            ) + path("M-3 18L-18 " + (52 - y) + "H-3Z", gold)
          : '<g transform="scale(' +
            (count === 1 ? 1 : count === 2 ? 0.61 : 0.48) +
            ' 1)">' +
            path(
              "M-21 12H23Q16 26 24 " + (52 - y) + "H-21Q-13 27 -21 12Z",
              sail,
            ) +
            path(
              "M0 14V" + (50 - y),
              "none",
              id === 53 ? ivory : "#dc7241",
              6,
            ) +
            "</g>") +
        "</g>"
      );
    });
  } else if (id <= 57) {
    top =
      repeat(
        id === 57 ? 3 : 2,
        (i) =>
          '<g transform="translate(' +
          (24 + i * 16) +
          ' 0)">' +
          path("M0 48L-4 21H7L11 48Z", "#f06b3a") +
          path("M-4 25H7", "none", ink, 6) +
          "</g>",
      ) +
      path("M13 59V43H57V35H72L83 59Z", ivory) +
      path("M20 51H72", "none", "#2f627e", 5);
  } else {
    top =
      path("M47 16V48M37 25H57", "none", ivory, 4) +
      path(
        id === 59
          ? "M11 59L35 37L58 30L85 59Z"
          : "M14 58L22 44H36L38 30H56L62 47H76L85 58Z",
        id === 59 ? sea : "#c8e5ee",
      ) +
      path("M40 39H55", "none", ink, 5);
  }
  return (
    top +
    path(
      early ? "M5 49Q43 65 94 47L78 72H25Z" : "M6 55H64L95 47L79 73H20Z",
      modern ? "#4e8ead" : "#b3572e",
    ) +
    path("M16 61Q49 69 85 56", "none", gold, 4) +
    (id === 56
      ? dot(38, 63, 13, gold) + dot(38, 63, 6, "#ad442e")
      : early && !small
        ? repeat(4, (i) =>
            path("M" + (30 + i * 12) + " 61l-8 13", "none", ivory, 3),
          )
        : "") +
    path("M10 76Q20 70 30 76T50 76T70 76T90 76", "none", ink, 9) +
    path("M10 76Q20 70 30 76T50 76T70 76T90 76", "none", sea, 5)
  );
}
function air(id) {
  if (id === 60)
    return (
      path("M36 51L42 79H58L64 51", ink) +
      path("M40 72H60V86H40Z", gold) +
      path("M50 9C-1 9 23 63 50 65C77 63 101 9 50 9Z", ivory) +
      path("M50 9Q26 24 50 65Q74 24 50 9Z", "#e06040")
    );
  const space = id >= 65,
    paint = [gold, ivory, "#96dcff", sea, gold, ivory, sea][id - 61];
  return (
    '<g transform="rotate(35 50 50)">' +
    (space ? path("M42 70L50 98L58 70Z", "#ff8240") : "") +
    path(
      space
        ? "M44 31L15 69L16 79L50 68L84 79L85 69L56 31Z"
        : id === 62
          ? "M46 30L5 43V56H95V43L54 30Z"
          : "M45 22L5 59V68L50 54L95 68V59L55 22Z",
      paint,
    ) +
    (space && id !== 66
      ? repeat(
          2,
          (i) =>
            '<g transform="translate(' +
            (26 + 48 * i) +
            ' 0)">' +
            path("M-6 77V42L0 28L6 42V77Z", gold) +
            "</g>",
        )
      : "") +
    path(
      "M41 65V29Q41 15 50 5Q59 15 59 29V65L70 78V83L50 80L30 83V78Z",
      ivory,
    ) +
    path("M45 29L50 18L55 29V40H45Z", "#137aa4") +
    path("M44 67H56", "none", id === 64 ? sea : "#ed5d30", 6) +
    "</g>"
  );
}
for (const d of units) {
  const i = Number(d.id.slice(1));
  const body =
    d.role === "armor"
      ? armor(i)
      : d.domain === "Sea"
        ? ship(i)
        : d.domain === "Air"
          ? air(i)
          : "";
  if (!body) continue;
  const shade =
    d.role === "armor" ? "#526039" : d.domain === "Sea" ? "#13698b" : "#504582";
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><title>' +
    d.name +
    '</title><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="' +
    shade +
    '"/><stop offset="1" stop-color="#091427"/></linearGradient></defs><circle cx="50" cy="50" r="47" fill="url(#sky)" stroke="#ffe4a0" stroke-width="3"/><g stroke-linecap="round" stroke-linejoin="round">' +
    body +
    "</g></svg>";
  fs.writeFileSync("public/game/Unit/" + d.id + ".svg", svg + "\n");
}
