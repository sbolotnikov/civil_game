import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { getNeighbors } from "../app/engine/hex";
import { mapId } from "../app/game/recovery";
test("selects one raid target and pays for a city repair", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  async function save() {
    await tabs.getByText("Game", { exact: true }).click();
    const next = page.waitForEvent("download");
    await game.getByText("Download game").click();
    return JSON.parse(await readFile(await (await next).path(), "utf8"));
  }
  const s = await save(),
    [n, o] = s.g.nations,
    c = n.cities[0];
  const adjacent = (at: number) => getNeighbors(s.world, s.world.tiles[at])[0];
  const home = adjacent(c.at),
    enemy = adjacent(o.cities[0].at);
  for (const j of [home, enemy]) {
    Object.assign(s.world.tiles[j], {
      relief: "Flatland",
      terrain: "Grassland",
      resource: "",
      features: [],
      wonder: "",
    });
    s.g.tiles[j] = "I1";
    s.g.roads[j] = "A2";
  }
  s.id = mapId(s.world);
  n.war = [1];
  o.war = [0];
  o.units = [];
  n.gold = 600;
  n.seen.push(enemy);
  Object.assign(n.units[1], { at: enemy, hp: 60, mp: 2 });
  Object.assign(c, { hp: 32, unrest: 0 });
  s.g.damage = {
    [home + ":I1"]: { hp: 0, mode: "pillaged" },
    [home + ":A2"]: { hp: 0, mode: "pillaged" },
  };
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "war.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  await game
    .locator(".sidebar button")
    .filter({ hasText: "Tribal Guard" })
    .click();
  await game.getByRole("button", { name: /Pillage .*Farm/ }).click();
  await tabs.getByText("Cities", { exact: true }).click();
  await game
    .locator(".city-tools")
    .getByText("Recovery", { exact: true })
    .click();
  const panel = game.locator("section.damage-box");
  await expect(panel).toContainText("32/100");
  await panel.screenshot({ path: info.outputPath("recovery.png") });
  const farm = panel.locator(".damage-line").filter({ hasText: "Farm" });
  await farm.getByText(/Emergency repair/).click();
  await expect(farm).toHaveCount(0);
  await panel
    .locator(".damage-line")
    .filter({ hasText: "Dirt Road" })
    .getByText("Use production")
    .click();
  const result = await save();
  expect(result.g.damage[home + ":I1"]).toBeUndefined();
  expect(result.g.damage[enemy + ":I1"].mode).toBe("pillaged");
  expect(result.g.damage[enemy + ":A2"]).toBeUndefined();
  expect(result.g.nations[0].units[1].hp).toBe(85);
  expect(result.g.nations[0].cities[0].repair).toBe(home + ":A2");
  expect(errors).toEqual([]);
});
