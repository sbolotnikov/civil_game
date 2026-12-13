import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("restore a portable game, a mapless local save and its backup", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const g = page.locator(".empires");
  const menu = () =>
    g.locator(".tabs").getByText("Game", { exact: true }).click();
  const load = async (s: unknown) =>
    g
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "campaign.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(s)),
      });
  await menu();
  const wait = page.waitForEvent("download");
  await g.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  expect(s.world.tiles.length).toBeGreaterThan(0);
  const original = { ...s, world: undefined, g: { ...s.g, turn: 33 } };
  s.id = "new-seed/" + s.id.split("/").slice(1).join("/");
  s.world.seed = "new-seed";
  s.g.turn = 8;
  await load(s);
  await expect(g.getByText("Turn 8 →")).toBeVisible();
  await menu();
  await load(original);
  await expect(g.getByText("Turn 33 →")).toBeVisible();
  await menu();
  await g.getByText("Restore previous game").click();
  await expect(g.getByText("Turn 1 →")).toBeVisible();
  await menu();
  await load({ ...original, id: original.id.replace(/-?\d+$/, "123456") });
  await expect(g.getByText(/Recover turn 33 on similar map/)).toBeVisible();
  await expect(g.getByText("Turn 1 →")).toBeVisible();
});
test("inspect stacked units, city buildings and a district", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    canvas = game.locator(".board canvas"),
    info = game.locator(".tile-info");
  await canvas.click();
  await expect(info).toContainText("Palace");
  await expect(info).toContainText("Tribal Guard");
  await info.getByText("Gatherer", { exact: false }).first().click();
  await expect(game.locator(".unit-guide")).toContainText("Gatherer");
  await game.getByText("Inspect tiles").click();
  await game.locator(".tabs").getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const c = s.g.nations[0].cities[0];
  c.built.push("D4", "B33");
  c.sites.D4 = c.at + 1;
  await game.locator("input[type=file]").setInputFiles({
    name: "city.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await canvas.click();
  await info.getByText(/Research District/).click();
  await expect(info).toContainText("Library");
  await expect(info).not.toContainText("Palace");
  await expect(info).toContainText("Suggested next step");
  await page.screenshot({ path: "shotTile.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await info.getByText("Review in Build").click();
  await expect(
    game.locator(".sheet input[placeholder=Search]"),
  ).not.toHaveValue("");
});
test("unit orders and confirmed battle survive saving", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  const save = async () => {
    await tabs.getByText("Game", { exact: true }).click();
    const wait = page.waitForEvent("download");
    await game.getByText("Download game", { exact: true }).click();
    return JSON.parse(await readFile(await (await wait).path(), "utf8"));
  };
  await game.locator(".sidebar button").filter({ hasText: "Gatherer" }).click();
  await expect(game.locator(".unit-guide")).toContainText("inventory");
  const s = await save(),
    [n, o] = s.g.nations;
  const j = n.units[1].at + 1;
  o.units = [{ ...n.units[1], at: j }];
  n.war = [1];
  o.war = [0];
  await game.locator("input[type=file]").setInputFiles({
    name: "battle.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await game
    .locator(".sidebar button")
    .filter({ hasText: "Tribal Guard" })
    .click();
  await game.getByText("Advance toward rival").click();
  await expect(game.getByRole("dialog")).toContainText("Battle preview");
  await page.waitForTimeout(600);
  await page.screenshot({ path: "shotBattle.png" });
  await game.getByText("Confirm attack").click();
  await expect(game.locator(".chronicle")).toContainText("HP");
  const result = await save();
  expect(result.g.nations[0].units[1].hp).toBeLessThan(100);
  expect(result.g.nations[1].units[0].hp).toBeLessThan(100);
});
test("play and resume on the current map", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await expect(game.locator(".board")).toBeVisible();
  await page.waitForTimeout(900);
  await page.screenshot({ path: "shotPlay.png" });
  await game.locator(".tabs").getByText("Science", { exact: true }).click();
  await expect(game.locator(".parchment button")).toHaveCount(118);
  await game
    .locator(".parchment button")
    .filter({ hasText: "Agriculture" })
    .first()
    .click();
  await game.getByText("Queue with prerequisites").click();
  await page.screenshot({ path: "shotTree.png" });
  await game.locator(".tabs").getByText("Build").click();
  await game
    .locator("article")
    .filter({ hasText: "Monument" })
    .getByText(/＋/)
    .click();
  await game.getByText("Turn 1 →").click();
  await game.getByText("Back to map", { exact: false }).click();
  await expect(game.getByText(/Monument/)).toBeVisible();
  await game.getByText("Balance", { exact: true }).click();
  await game.getByLabel("Cost", { exact: true }).fill("22");
  await game.getByText("Apply", { exact: true }).click();
  await expect(game.getByLabel("Cost", { exact: true })).toHaveValue("22");
  await game.getByText("Map", { exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "shotGameMobile.png" });
  await game.getByText("← Editor").click();
  await page.locator(".game-start").click();
  await expect(game.getByText("Turn 2 →")).toBeVisible();
  expect(errors).toEqual([]);
});
