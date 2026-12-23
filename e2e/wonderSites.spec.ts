import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { mapId } from "../app/game/recovery";
import { getNeighbors } from "../app/engine/hex";
test("wonders require legal terrain for production and purchase", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  const save = async () => {
    await tabs.getByText("Game", { exact: true }).click();
    const download = page.waitForEvent("download");
    await game.getByText("Download game").click();
    return JSON.parse(await readFile(await (await download).path(), "utf8"));
  };
  const s = await save(),
    n = s.g.nations[0],
    c = n.cities[0];
  n.known.push("T15", "T18", "T40");
  n.gold = 50000;
  c.queue = [];
  c.border = 0;
  const near = getNeighbors(s.world, s.world.tiles[c.at]);
  for (const j of near)
    Object.assign(s.world.tiles[j], {
      terrain: "Grassland",
      relief: "Flatland",
      resource: "",
      wonder: "",
      features: [],
    });
  s.id = mapId(s.world);
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "wonders.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  const build = async () => {
    await tabs.getByText("Build", { exact: true }).click();
    await game.getByRole("button", { name: "Wonders", exact: true }).click();
  };
  await build();
  const card = (name: string) =>
    game.locator(".cards article").filter({ hasText: name });
  await expect(card("Great Pyramid")).toContainText("No suitable site");
  await expect(card("Great Pyramid").locator("button")).toHaveCount(0);
  await card("Stonehenge")
    .getByText(/Choose site/)
    .click();
  await game.getByText("Reserve site", { exact: true }).click();
  await build();
  await game.getByRole("button", { name: /Stonehenge #/ }).click();
  await card("Stonehenge").locator("button").last().click();
  await game.getByRole("button", { name: /Buy here/ }).click();
  const result = await save(),
    town = result.g.nations[0].cities[0];
  expect(near).toContain(town.sites.W1);
  expect(town.built).toContain("W1");
  expect(town.plans.W1).toBeUndefined();
  expect(result.g.nations[0].gold).toBeLessThan(n.gold);
});
