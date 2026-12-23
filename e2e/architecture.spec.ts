import { test, expect } from "@playwright/test";
import { writeFileSync } from "node:fs";
import assets from "../public/assets/architecture.json";
test("architecture preview and all four eras", async ({ page }, info) => {
  test.setTimeout(360000);
  page.setDefaultTimeout(120000);
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game
    .locator(".tabs")
    .getByText("Architecture", { exact: true })
    .click();
  const gallery = game.locator(".architecture");
  await expect(gallery.locator(".arch-grid img")).toHaveCount(12);
  const preview = gallery.locator("canvas");
  await expect(preview).toHaveAttribute("aria-label", /city/);
  await gallery
    .locator(".arch-grid")
    .getByText("city modern large", { exact: true })
    .click();
  await expect(preview).toHaveAttribute("aria-label", "city modern large");
  await expect
    .poll(() =>
      preview.evaluate((c) => {
        const a = (c as HTMLCanvasElement)
          .getContext("2d")!
          .getImageData(0, 0, 240, 240).data;
        return a.filter((v, i) => i % 4 === 3 && v > 0).length;
      }),
    )
    .toBeGreaterThan(5000);
  const choose = gallery.locator('input[type="color"]').first();
  async function checkColor(color: string) {
    await choose.fill(color);
    await expect
      .poll(
        () =>
          preview.evaluate((c, hex) => {
            const pixels = (c as HTMLCanvasElement)
              .getContext("2d")!
              .getImageData(0, 0, 155, 240).data;
            const rgb = parseInt(hex.slice(1), 16);
            let count = 0;
            for (let i = 0; i < pixels.length; i += 4)
              if (
                ((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]) ===
                rgb
              )
                count++;
            return count;
          }, color),
        { timeout: 20000 },
      )
      .toBeGreaterThan(10);
  }
  await checkColor("#ee01ad");
  await checkColor("#01eeee");
  const modern = await preview.screenshot();
  await gallery
    .locator(".arch-grid")
    .getByText("city ancient small", { exact: true })
    .click();
  await expect(preview).toHaveAttribute("aria-label", "city ancient small");
  await expect
    .poll(async () => modern.equals(await preview.screenshot()))
    .toBe(false);
  await page.setViewportSize({ width: 1280, height: 1300 });
  await gallery
    .locator(".arch-grid")
    .evaluate((grid) => grid.scrollIntoView({ block: "center" }));
  await gallery
    .locator(".arch-grid")
    .screenshot({ path: info.outputPath("eras.png") });
  await page.setViewportSize({ width: 1280, height: 720 });
  await gallery.getByLabel(/^Subject/).selectOption("D8");
  await checkColor("#f102bc");
  await gallery.getByLabel("mirror", { exact: true }).check();
  await gallery.getByLabel("pillaged", { exact: true }).check();
  await expect(preview).toHaveAttribute("aria-label", "harbor ancient small");
  await gallery.getByLabel("All subjects").check();
  await expect(gallery.locator(".arch-grid img")).toHaveCount(270);
  await game.locator(".tabs").getByText("Map", { exact: true }).click();
  await page.screenshot({ path: info.outputPath("map.png") });
});
test("artwork decodes and renders across scale and camera changes", async ({
  page,
}, info) => {
  test.setTimeout(600000);
  await page.goto("/");
  const results = await page.evaluate(async (urls) => {
    const start = performance.now(),
      images: HTMLCanvasElement[] = [];
    let cursor = 0;
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        while (cursor < urls.length) {
          const index = cursor++,
            img = new Image();
          img.src = urls[index];
          await img.decode();
          if (img.naturalWidth !== 100 || img.naturalHeight !== 100)
            throw Error(img.src);
          const tile = document.createElement("canvas");
          tile.width = tile.height = 128;
          tile.getContext("2d")!.drawImage(img, 0, 0, 128, 128);
          images[index] = tile;
        }
      }),
    );
    const load = performance.now() - start,
      canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d")!;
    canvas.width = 1280;
    canvas.height = 800;
    const rows = [];
    for (const cities of [100, 250, 500, 1000]) {
      const began = performance.now();
      let rendered = 0,
        first = 0;
      for (let frame = 0; frame < 32; frame++) {
        await new Promise(requestAnimationFrame);
        const step = frame < 16 ? 54 : 24 + frame * 1.6;
        ctx.clearRect(0, 0, 1280, 800);
        for (let j = 0; j < cities * 5; j++) {
          const x = (j % 80) * step - frame * 9,
            y = Math.floor(j / 80) * step * 0.84 - frame * 2;
          if (x < -step || y < -step || x > 1280 || y > 800) continue;
          ctx.drawImage(images[j % 264], x, y, step, step);
          rendered++;
        }
        if (frame === 0) first = performance.now() - began;
      }
      const elapsed = performance.now() - began;
      rows.push({
        cities,
        districts: cities * 4,
        first,
        rendered,
        elapsed,
        fps: 32000 / elapsed,
      });
    }
    return {
      load,
      assets: images.length,
      rasterBytes: images.length * 128 * 128 * 4,
      rows,
    };
  }, Object.values(assets.entries));
  expect(results.assets).toBe(381);
  writeFileSync(
    "Architecture-results.json",
    JSON.stringify(results, null, 2) + "\n",
  );
  console.log(results);
  await page.setViewportSize({ width: 960, height: 600 });
  const matrix = await page.evaluate(
    async (entries) => {
      const canvas = document.createElement("canvas");
      canvas.width = 960;
      canvas.height = 600;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#354c44";
      ctx.fillRect(0, 0, 960, 600);
      for (const [i, [id, url]] of entries.entries()) {
        const img = new Image();
        img.src = url;
        await img.decode();
        const x = (i % 8) * 120,
          y = Math.floor(i / 8) * 120;
        ctx.drawImage(img, x + 5, y, 108, 108);
        ctx.fillStyle = "#fff";
        ctx.fillText(id, x + 3, y + 111, 114);
      }
      return canvas.toDataURL();
    },
    Object.entries(assets.entries).filter(
      ([id], i) =>
        i < 12 || (i < 264 && i % 12 === 7) || id.startsWith("settlement_"),
    ),
  );
  writeFileSync(
    info.outputPath("matrix.png"),
    Buffer.from(matrix.split(",")[1], "base64"),
  );
});
