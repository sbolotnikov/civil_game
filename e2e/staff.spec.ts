import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { getNeighbors } from "../app/engine/hex";
test("assign specialists on the city mini-map and recover the assignments", async ({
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
  const [a, d] = getNeighbors(s.world, s.world.tiles[c.at]).filter(
    (j) => !s.world.tiles[j].relief.includes("Mountain"),
  );
  c.built.push("D4", "D3", "B33");
  c.sites = { D4: a, D3: d };
  const load = async () =>
    game
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "staff.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(s)),
      });
  await load();
  await tabs.getByText("Cities", { exact: true }).click();
  await game.locator(".city-tools").getByText("Specialists").click();
  const map = game.locator(".staff-board"),
    add = map.getByRole("button", { name: "Assign specialist", exact: true });
  await map
    .locator(".staff-map")
    .getByRole("button", { name: /Research District/ })
    .click();
  await expect(map.locator(".job-preview").first()).toContainText("Science");
  await add.click();
  await add.click();
  await expect(add).toBeDisabled();
  await expect(map.locator(".staff-controls")).toContainText("+6 Science");
  await map
    .locator(".staff-map")
    .getByRole("button", { name: /Commercial District/ })
    .click();
  await add.click();
  await expect(map.locator(".staff-controls")).toContainText("+3 Gold");
  await map.getByRole("button", { name: "Lock one", exact: true }).click();
  await expect(
    map.getByRole("button", { name: "Release specialist" }),
  ).toBeDisabled();
  await map.getByRole("button", { name: "Unlock one", exact: true }).click();
  await expect(map.locator(".welfare")).toContainText("Happiness");
  await map.screenshot({ path: info.outputPath("staff.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(map).toBeVisible();
  expect(await map.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(
    true,
  );
  await map.getByRole("button", { name: "Release specialist" }).click();
  const result = await save();
  expect(result.g.nations[0].cities[0].staff).toEqual({ D4: 2 });
});
