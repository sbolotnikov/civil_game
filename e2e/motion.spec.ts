import { test, expect } from "@playwright/test";
import { generateWorld } from "../app/engine/generate";
import { defaults } from "../app/engine/model";
import { getTilesInRadius, axial, index } from "../app/engine/hex";
import { mapId } from "../app/game/recovery";
import { start, unit } from "../app/game/engine";
import { standard as b } from "../app/game/rules";
const benchmark = process.env.MOTION_BENCH === "1";
for (const mobile of [false, true]) {
  test(
    "adaptive rendering on " + (mobile ? "touch" : "desktop"),
    async ({ browser }) => {
      test.setTimeout(240000);
      const context = await browser.newContext({
        viewport: mobile
          ? { width: 390, height: 844 }
          : { width: 1440, height: 900 },
        hasTouch: mobile,
        isMobile: mobile,
        reducedMotion: "no-preference",
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      try {
        await page.goto("/");
        await page.locator(".game-start").click();
        const game = page.locator(".empires"),
          host = game.locator(".map-motion-host"),
          moving = host.locator(".map-motion"),
          map = game.locator(".board > canvas");
        for (const [width, height, sparse] of benchmark
          ? [
              [25, 20],
              [50, 50],
              [100, 100],
              [25, 20, 1],
            ]
          : [[25, 20]]) {
          const world = generateWorld({
              ...defaults,
              width,
              height,
              seed: "motion" + width,
            }),
            at = index(
              world,
              axial(Math.floor(width / 2), Math.floor(height / 2)),
            );
          for (const t of world.tiles) {
            t.terrain = "Grassland";
            t.relief = "Flatland";
            t.resource = "";
            t.wonder = "";
            t.features = [];
          }
          const g = start(world, b, "Standard", at),
            n = g.nations[0],
            center = n.cities[0].at;
          n.seen = world.tiles.map((t) => t.id);
          n.known.push(
            ...b.items
              .filter((d) => d.kind === "Supply")
              .flatMap((d) => d.requires),
          );
          n.known = Array.from(new Set(n.known));
          for (const [i, j] of getTilesInRadius(
            world,
            world.tiles[center],
            5,
          ).entries()) {
            if (j === center || (sparse && i % 4)) continue;
            if (i % 3 === 0)
              world.tiles[j].resource = [
                "Cattle",
                "Fish",
                "Wheat",
                "Horses",
                "Clay",
              ][i % 5];
            else g.tiles[j] = "I" + ((i % 25) + 1);
            if (i % 9 === 0) n.units.push(unit("U23", j, b));
          }
          await game
            .locator(".tabs")
            .getByText("Game", { exact: true })
            .click();
          await game
            .locator("input[type=file]")
            .first()
            .setInputFiles({
              name: "motion.json",
              mimeType: "application/json",
              buffer: Buffer.from(
                JSON.stringify({
                  id: mapId(world),
                  g,
                  world,
                  r: { items: b.items, balance: b.balance },
                }),
              ),
            });
          await expect(host).toBeVisible();
          const menu = game.locator(".layer-control > button");
          async function quality(value: string) {
            await menu.click();
            await game.getByLabel("Graphics quality").selectOption(value);
            await menu.click();
          }
          await quality("High");
          await expect(host).toHaveAttribute("data-detail", "2");
          await expect(host.locator(".motion-site img").first()).toBeVisible();
          await expect(host.locator(".motion-idle").first()).toBeVisible();
          const sample = async (zoom: string) => {
            if (!benchmark) return;
            await page.waitForTimeout(450);
            const result = await host.evaluate(async (el) => {
              const frames: number[] = [];
              let last = await new Promise<number>((resolve) =>
                requestAnimationFrame(resolve),
              );
              const start = last;
              while (last - start < 1100) {
                const now = await new Promise<number>((resolve) =>
                  requestAnimationFrame(resolve),
                );
                frames.push(now - last);
                last = now;
              }
              return {
                active: el.children.length,
                ms: +((last - start) / frames.length).toFixed(2),
                fps: +((1000 * frames.length) / (last - start)).toFixed(1),
              };
            });
            console.log(
              "MOTION",
              mobile ? "touch" : "desktop",
              width * height,
              sparse ? "sparse" : "dense",
              zoom,
              JSON.stringify(result),
            );
          };
          await sample("close");
          const minus = game.locator(".magnify button").last();
          await minus.click();
          await expect(host).toHaveAttribute("data-detail", "1");
          await sample("medium");
          await minus.click();
          await expect(host).toHaveAttribute("data-detail", "0");
          await expect(moving).toHaveCount(0);
          await sample("far");
          await game.locator(".magnify button").nth(-2).click();
          await game.locator(".magnify button").nth(-2).click();
          await expect(host).toHaveAttribute("data-detail", "2");
          await quality("Battery Saver");
          await expect(moving).toHaveCount(0);
          await quality("Medium");
          await expect.poll(() => moving.count()).toBeGreaterThan(0);
          expect(await moving.count()).toBeLessThanOrEqual(42);
          await page.evaluate(() => {
            Object.defineProperty(document, "hidden", {
              value: true,
              configurable: true,
            });
            document.dispatchEvent(new Event("visibilitychange"));
          });
          await expect(moving).toHaveCount(0);
          await page.evaluate(() => {
            Reflect.deleteProperty(document, "hidden");
            document.dispatchEvent(new Event("visibilitychange"));
          });
          await expect.poll(() => moving.count()).toBeGreaterThan(0);
          await page.emulateMedia({ reducedMotion: "reduce" });
          await expect(moving).toHaveCount(0);
          await page.emulateMedia({ reducedMotion: "no-preference" });
          await expect.poll(() => moving.count()).toBeGreaterThan(0);
          const before = await moving.evaluateAll((es) =>
            es.map((e) => e.getAttribute("data-motion")),
          );
          const rect = (await map.boundingBox())!;
          await page.mouse.move(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
          );
          await page.mouse.down();
          await page.mouse.move(
            rect.x + rect.width / 2 + rect.width * 1.2,
            rect.y + rect.height / 2,
            { steps: 5 },
          );
          await page.mouse.up();
          await page.waitForTimeout(350);
          const after = await moving.evaluateAll((es) =>
            es.map((e) => e.getAttribute("data-motion")),
          );
          expect(after.some((id) => before.includes(id))).toBe(false);
        }
        expect(errors).toEqual([]);
      } finally {
        await context.close();
      }
    },
  );
}
