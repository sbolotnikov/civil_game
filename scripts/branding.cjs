const sharp = require("sharp"),
  fs = require("node:fs");
fs.mkdirSync("public/icons", { recursive: true });
const mark = `<defs>
<linearGradient id="gold" x2=".3" y2="1"><stop stop-color="#fff3c6"/><stop offset=".55" stop-color="#ffcb73"/><stop offset="1" stop-color="#bc7837"/></linearGradient>
<linearGradient id="sky" x2="0" y2="1"><stop stop-color="#103953"/><stop offset="1" stop-color="#047e82"/></linearGradient>
</defs>
<path d="M256 24 457 140V372L256 488 55 372V140Z" fill="url(#sky)" stroke="url(#gold)" stroke-width="17"/>
<circle cx="320" cy="180" r="56" fill="url(#gold)"/>
<path fill="#0b263b" d="M65 317 216 131 298 254 347 206 447 320V366L256 476 65 366Z"/>
<path fill="url(#gold)" d="M65 317 216 131 297 254 347 206 447 320 349 254 298 305 216 191 169 262 214 232 280 334 192 290 65 366Z"/>
<path fill="#65dfc3" d="M109 359Q222 319 284 352T403 353L256 439Z"/>
<path fill="#103249" d="M160 355Q245 331 292 380L251 376 275 415 221 367Z"/>
<path fill="#ffe29a" d="M248 66 258 95 280 106 258 114 248 141 238 114 217 106 238 95Z"/>`;
const svg = (w, h, body) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`,
  );
const logo = (scale) =>
  svg(
    512,
    512,
    `<rect width="512" height="512" fill="#0a1c2b"/><g transform="translate(256 256) scale(${scale}) translate(-256 -256)">${mark}</g>`,
  );
fs.writeFileSync("public/icon.svg", svg(512, 512, mark));
async function render() {
  for (const size of [
    16, 32, 48, 96, 128, 144, 152, 167, 180, 192, 256, 384, 512, 1024,
  ]) {
    await sharp(logo(0.96), { density: 180 })
      .resize(size)
      .png()
      .toFile("public/icons/app-" + size + ".png");
    if ([192, 512].includes(size))
      await sharp(logo(0.8))
        .resize(size)
        .png()
        .toFile("public/icons/maskable-" + size + ".png");
  }
  let tiles = "";
  for (let row = -1; row < 10; row++)
    for (let col = 0; col < 14; col++) {
      const x = col * 104 + (row % 2) * 52,
        y = row * 90;
      tiles += `<path transform="translate(${x} ${y})" d="M0 -60 52 -30V30L0 60 -52 30V-30Z" stroke="#6db4bd" stroke-width="2" fill="${(row * 31 + col * 17) % 5 === 0 ? "#32bba8" : "none"}"/>`;
    }
  const card = svg(
    1200,
    630,
    `<defs><linearGradient id="sea" x2="1" y2=".6"><stop stop-color="#11515d"/><stop offset="1" stop-color="#091625"/></linearGradient></defs><rect width="1200" height="630" fill="url(#sea)"/><g opacity=".095">${tiles}</g>
<path d="M0 578 221 421 321 525 444 412 580 539 700 483 780 535 991 382 1200 526V630H0Z" fill="#0b2030"/>
<path d="M0 597 275 530 425 598 748 542 851 574 1073 479 1200 539V630H0Z" fill="#081726"/>
<g transform="translate(47 105) scale(.81)">${mark}</g>
<g font-family="Georgia,serif" fill="#ffda96"><text x="505" y="269" font-size="112" font-weight="bold">Empires</text><text x="511" y="341" font-size="44" letter-spacing="5">WORLD ARCHITECT</text></g>
<path d="M513 378H1085" stroke="#eabc71" stroke-width="2"/>
<text x="510" y="435" fill="#b6ebdc" font-family="Arial,sans-serif" font-size="31">Shape a world. Lead a civilization.</text>`,
  );
  await sharp(card).png().toFile("public/share.png");
}
render();
