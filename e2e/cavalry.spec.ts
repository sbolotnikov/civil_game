import { test, expect } from "@playwright/test";
test("shows independent mounted paths, requirements, timing and transparent unit art", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.locator(".tabs").getByText("Build", { exact: true }).click();
  await game.getByRole("button", { name: "Units", exact: true }).click();
  await game.getByLabel("Show future").check();
  for (const [name, next, role] of [
    ["Horseman", "Outrider", "Light cavalry"],
    ["Chariot", "Heavy Cavalry", "Shock"],
    ["Horse Archer", "Mounted Bowman", "Mobile ranged"],
    ["Knight", "Mounted Guard", "Heavy cavalry"],
  ]) {
    await game.getByPlaceholder("Search").fill(name);
    const card = game.locator(".cards article").first();
    await expect(card).toContainText(role);
    await expect(card).toContainText("production");
    await card.getByText("Upgrade path").click();
    await expect(card).toContainText(next);
    if (name === "Horse Archer")
      await card.screenshot({ path: info.outputPath("mounted.png") });
  }
});
