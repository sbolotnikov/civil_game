import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("commission a General and organize troops after restoring a campaign", async ({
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

  const n = s.g.nations[0];
  n.points.Leadership = 24;
  const guard = n.units.find((x: { id: string }) => x.id === "U23");
  guard.at = c.at;
  guard.mp = 3;
  n.units.push({ ...guard, id: "U27" });
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "forces.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  await tabs.getByText("Map", { exact: true }).click();
  await game
    .getByRole("button", { name: /Commission Great General/ })
    .first()
    .click();
  await game
    .getByRole("button", { name: /Great General .*5\/5/ })
    .first()
    .click();
  await game
    .getByRole("button", { name: /Create army with Tribal Guard/ })
    .first()
    .click();
  await game
    .getByRole("button", { name: /Add Archer/ })
    .first()
    .click();
  await expect(game.getByText("2/2 combat units").first()).toBeVisible();
  await game
    .getByText("2/2 combat units")
    .first()
    .locator("../..")
    .screenshot({ path: info.outputPath("army.png") });
  const restored = await save();
  expect(
    restored.g.nations[0].units.filter((x: { group: number }) => x.group),
  ).toHaveLength(3);
});
