const fs = require("fs");
const designs = {
  city: '<path d="M7 74V45H91V74L52 90Z" fill="#785039"/><path d="M9 65V32H29V72M70 69V30H90V66M32 78V28H67V78L50 85Z" fill="url(#g)"/><path fill="#207d88" d="M4 33L19 12L34 33ZM66 31L80 10L96 31ZM25 31L49 4L74 31Z"/><path d="M42 82V64Q50 48 58 64V82M16 52V40H22V52M77 50V39H83V50M45 43V34H54V43" fill="#252e40"/>',
  leaf: '<path d="M24 73Q4 24 85 14Q90 91 24 73" fill="#83c584"/><path d="M15 88L73 28M40 61L37 38M48 54L70 54" fill="none" stroke="#ffdf91" stroke-width="5"/>',
  gear: '<path d="M40 9H60L65 24L81 20L91 39L79 50L91 64L81 81L64 76L59 93H41L35 76L18 81L8 63L21 50L9 35L19 19L36 25Z"/><circle cx="50" cy="50" r="19" fill="#193644"/><circle cx="50" cy="50" r="10"/>',
  atom:
    '<circle cx="50" cy="50" r="10"/>' +
    [0, 60, 120]
      .map(
        (a) =>
          '<ellipse transform="rotate(' +
          a +
          ' 50 50)" cx="50" cy="50" rx="43" ry="16" stroke="#98eef5" fill="none" stroke-width="4"/>',
      )
      .join(""),
  ship: '<path d="M6 65H94L73 83H25Z"/><path d="M49 8V66M45 16L10 59H45ZM54 10Q88 26 87 58H54Z" fill="#ffedd3"/><path d="M9 86Q26 78 46 87T91 84" fill="none" stroke="#80dfe8" stroke-width="5"/>',
  gem: '<path d="M9 37L28 14H73L92 37L50 89Z" fill="#56d7db"/><path d="M9 37H92L66 39L50 89L35 39Z" fill="#2894be"/><path d="M35 37L50 14L66 37Z" fill="white"/>',
  book: '<path d="M6 21Q28 12 50 27Q72 12 94 21V81Q69 73 50 86Q30 73 6 81Z"/><path d="M50 27V86M15 36L41 42M15 48L41 54M15 60L41 66M60 42L85 36M60 54L85 48M60 66L85 60" fill="none" stroke="#795133" stroke-width="3"/>',
  faith:
    '<path d="M50 2L61 31L88 13L71 41L99 50L71 61L87 87L60 71L50 99L39 71L13 87L29 61L2 50L29 39L12 13L40 30Z"/><circle cx="50" cy="50" r="17" fill="#c85a45"/><circle cx="50" cy="50" r="10"/>',
  unit: '<path d="M11 94Q18 59 39 54H63Q84 64 90 94" fill="#269896"/><path d="M35 44Q33 73 50 74T65 44" fill="#bf8056"/><path d="M18 55Q21 9 50 9T83 55L67 50Q50 18 33 50Z"/><path d="M34 48L43 50M56 50L66 48" stroke-width="4"/><path d="M38 60L51 64L64 60L51 78Z" fill="#482e2e"/>',
  shield:
    '<path d="M13 19L50 7L87 19V46Q86 74 50 94Q14 74 13 46Z"/><path d="M23 27L50 17L77 27V46Q77 69 50 82Q23 66 23 46Z" fill="#ba5349"/><path d="M50 23L58 42L72 47L58 53L50 73L42 53L28 47L42 42Z"/>',
  temple:
    '<path d="M5 35L50 7L95 35ZM9 76H91V85H9ZM16 38H27V74H16ZM35 38H45V74H35ZM55 38H65V74H55ZM73 38H84V74H73Z"/><circle cx="50" cy="25" r="6" fill="#914730"/>',
  gold: '<circle cx="50" cy="50" r="40"/><circle cx="50" cy="50" r="30" fill="#b76d2d"/><path d="M50 23L68 49L50 76L32 49Z"/>',
};
Object.assign(designs, {
  fire: '<path d="M48 3Q65 20 64 48L80 31Q102 80 55 93Q0 95 20 36L33 51Q30 30 48 3" fill="#e3612f"/><path d="M48 91Q23 80 50 46Q78 76 48 91"/>',
  flask:
    '<path d="M33 9H67V18H61V40L89 79Q92 91 75 91H25Q10 91 11 79L39 40V18H33Z" fill="#c1e6f6"/><path d="M36 55H64L81 82H19Z" fill="#208ba4"/><circle cx="42" cy="70" r="6"/><circle cx="58" cy="61" r="4"/>',
  health:
    '<path d="M35 8H65V35H92V65H65V92H35V65H8V35H35Z" fill="#f2eacb"/><path d="M50 80Q24 63 50 50T50 20" stroke="#b53e37" fill="none" stroke-width="7"/>',
  clock:
    '<circle cx="50" cy="50" r="44"/><circle cx="50" cy="50" r="35" fill="#143448"/><path d="M50 20V50L70 60" fill="none" stroke="#f7d79d" stroke-width="7"/>',
  rocket:
    '<path d="M30 59Q27 21 50 4Q73 21 70 59L85 82L59 70H41L15 82Z" fill="#d3ebef"/><circle cx="50" cy="36" r="11" fill="#258498"/><path d="M41 72L50 97L59 72Z"/>',
  chip: '<path d="M9 9H91V91H9Z" fill="#34958e"/><path d="M25 25H75V75H25Z"/><path d="M40 40H60V60H40Z" fill="#163246"/>',
  power: '<path d="M54 2L12 56H43L32 98L88 38H56L72 2Z"/>',
  pot: '<path d="M24 8H76L63 28Q104 44 66 90H34Q-4 44 37 28Z" fill="#dd824e"/><path d="M20 47H80L73 68H27Z"/><path d="M26 48L37 64L50 49L63 64L74 48" fill="none" stroke="#833e28" stroke-width="4"/>',
});
function svg(k) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x2=".4" y2="1"><stop stop-color="#fff9ce"/><stop offset=".55" stop-color="#ffc361"/><stop offset="1" stop-color="#ac572e"/></linearGradient></defs><g fill="url(#g)" stroke="#33232a" stroke-width="2" stroke-linejoin="round">' +
    designs[k] +
    "</g></svg>"
  );
}
fs.mkdirSync("public/game", { recursive: true });
for (const k in designs) fs.writeFileSync("public/game/" + k + ".svg", svg(k));
for (const kind of [
  "Tech",
  "Unit",
  "Wonder",
  "Building",
  "Civic",
  "District",
]) {
  fs.mkdirSync("public/game/" + kind, { recursive: true });
  for (const d of require("../public/rules/" + kind + ".json")) {
    const k =
      kind === "Unit"
        ? { Land: "shield", Faith: "faith", Sea: "ship" }[d.domain] || "unit"
        : kind === "Tech"
          ? ["leaf", "gear", "atom", "ship", "gem", "book"][d.lane]
          : kind === "Civic"
            ? ["book", "temple", "gold", "shield", "faith"][d.lane]
            : {
                Faith: "faith",
                Gold: "gold",
                Science: "atom",
                Production: "gear",
                Food: "leaf",
                Culture: "book",
              }[d.mods[0]?.key] || "temple";
    const resource = {
      T02: "Stone",
      T03: "Apples",
      T04: "Deer",
      T05: "Fish",
      T07: "Wheat",
      T08: "Cattle",
      T11: "Copper",
      T12: "Rice",
      T17: "Tin",
      T19: "Horses",
      T20: "Cotton",
      T25: "Iron",
      T30: "Maize",
      T35: "Barley",
      T36: "Gold",
      T41: "Oats",
      T42: "Timber",
      T52: "Nickel",
      T59: "Coal",
      T64: "Iron",
      T69: "Oil",
      T77: "Aluminum",
      T83: "Uranium",
      T98: "Lithium",
      T111: "Potatoes",
    }[d.id];
    const key =
      Object.entries({
        fire: /Fire|Foundry/,
        health: /Medicin|Health|Clinic|Hospital|Anatomy/,
        clock: /Clock|Calendar|Compass/,
        flask: /Chem|Alchem|Laboratory|Microbio|Scientific Method/,
        rocket:
          /Space|Orbital|Interstellar|Flight|Satellite|Aviation|Air |Airplane/,
        pot: /Pottery/,
        city: /Shelter|Urban|Construction|Architecture|Cities|Palace|Hut/,
        power: /Electric|Energy|Power/,
        gold: /Currency|Bank|Econom|Market|Trade/,
        chip: /Comput|Artificial|Robotic|AI |Internet|Electron|Digital|Quantum Network/,
        book: /Writing|Education|Printing|Philosoph|Library|Universit|Law/,
      }).find(([key, re]) => re.test(d.name))?.[0] || k;
    fs.writeFileSync(
      "public/game/" + kind + "/" + d.id + ".svg",
      resource
        ? fs.readFileSync("public/resources/" + resource + ".svg")
        : svg(key).replace(
            "#ffc361",
            "hsl(" + ((d.era * 29 + 32) % 360) + " 80% 68%)",
          ),
    );
  }
}
