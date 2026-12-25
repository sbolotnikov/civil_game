import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { getNeighbors } from "../app/engine/hex";
test("inspect a restored religious district and its requirements", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1280, height: 1500 });
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  const save = async () => {
    await tabs.getByText("Game", { exact: true }).click();
    const wait = page.waitForEvent("download");
    await game.getByText("Download game").click();
    return JSON.parse(await readFile(await (await wait).path(), "utf8"));
  };
  const s = await save(),
    c = s.g.nations[0].cities[0];
  c.pop = 5;
  c.border = 40;
  const [a] = getNeighbors(s.world, s.world.tiles[c.at]).filter(
    (j) => !s.world.tiles[j].relief.includes("Mountain"),
  );
  c.built.push("D5", "B2", "B3");
  c.sites = { D5: a };
  const load = async () =>
    game
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "worship.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(s)),
      });
  await load();
  await tabs.getByText("Cities", { exact: true }).click();

  const panel = game
    .locator("details")
    .filter({
      has: page
        .locator("summary")
        .filter({ hasText: /Religious District.*medium/i }),
    })
    .last();
  await panel.locator("summary").first().click();
  await expect(panel).toContainText("0/2 priests");
  await panel.getByText("Construction & requirements", { exact: true }).click();
  await expect(panel).toContainText("Requires a majority religion");
  await panel.screenshot({ path: info.outputPath("worship.png") });
  await tabs.getByText("Build", { exact: true }).click();
  await expect(
    game
      .locator("summary")
      .filter({ hasText: /Religious District.*medium/i })
      .first(),
  ).toBeVisible();
  const saved = await save();
  expect(saved.g.nations[0].cities[0].sanctuaries.B3.turn).toBe(0);
});
