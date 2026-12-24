import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { getHexDistance } from "../app/engine/hex";
import { mapId } from "../app/game/recovery";
test("assign, inspect and recall a physical caravan", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1280, height: 1440 });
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
    n = s.g.nations[0],
    c = n.cities[0];
  for (const t of s.world.tiles)
    if (getHexDistance(s.world, t, s.world.tiles[c.at]) <= 5) {
      Object.assign(t, {
        terrain: "Grassland",
        relief: "Flatland",
        features: [],
        resource: "",
        wonder: "",
      });
    }
  const t = s.world.tiles.find(
    (t: { q: number; r: number }) =>
      getHexDistance(s.world, t, s.world.tiles[c.at]) === 5,
  );
  n.cities.push({
    ...c,
    at: t.id,
    capital: false,
    name: "Rivergate",
    built: [],
    sites: {},
  });
  n.units.push({ ...n.units[0], id: "U5", charges: 0, at: c.at, mp: 3 });
  s.id = mapId(s.world);
  const load = async (data: unknown) =>
    game
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "trade.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(data)),
      });
  // Pre-caravan saves have neither journey records nor unit assignment fields.
  for (const key of ["journeys", "posts", "passes"]) delete s.g.commerce[key];
  for (const u of n.units) {
    delete u.caravan;
    delete u.priority;
  }
  await load(s);
  await game
    .locator(".sidebar button")
    .filter({ hasText: /Trader / })
    .click();
  await game
    .getByRole("button", { name: "Establish Trade Route", exact: true })
    .click();
  const trade = tabs.getByText("Trade", { exact: true });
  const panel = game.locator("section.convoy");
  await expect(panel).toContainText("Rivergate");
  await panel.getByText("Confirm route").click();
  await expect(panel).toContainText("Assigned to #");
  await panel.getByText("Suspend", { exact: true }).click();
  await expect(panel).toContainText("Suspended");
  await panel.getByText("Resume", { exact: true }).click();
  await panel.screenshot({ path: info.outputPath("trade.png") });
  const exported = await save();
  expect(exported.g.commerce.journeys).toHaveLength(1);
  await load(exported);
  await trade.click();
  await panel.getByText("View on map").click();
  await trade.click();
  await panel.getByText("Cancel route", { exact: true }).click();
  await expect(panel.getByText("Confirm route")).toBeDisabled();
  expect(errors).toEqual([]);
});
