import { test, expect } from "@playwright/test";
test("quick generator and graphics library", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await page.getByText("Grassland", { exact: true }).waitFor();
  await btn("New world").click();
  await page.getByRole("button", { name: /^Big / }).click();
  await btn("Wet").click();
  await btn("More mountains").click();
  await page
    .getByRole("group", { name: "Resource distribution" })
    .getByRole("button", { name: "Balanced" })
    .click();
  await page.getByLabel("Wonder count").fill("12");
  await page.screenshot({ path: "shotGenerator.png" });
  await btn("None").click();
  await btn("Generate world").click();
  await expect(page.locator("footer")).toContainText("160 × 100", {
    timeout: 35000,
  });
  await btn("Edit graphics").click();
  const board = page.getByLabel("Drawing canvas");
  const bitmap = () =>
    board.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  await expect(btn("Fill")).toBeEnabled();
  const before = await bitmap();
  await page.screenshot({ path: "shotStudio.png" });
  await btn("Fill").click();
  const after = await bitmap();
  expect(before !== after).toBe(true);
  await page.getByTitle("Undo stroke").click();
  expect((await bitmap()) === before).toBe(true);
  await page.getByTitle("Redo stroke").click();
  await btn("Save artwork").click();
  await expect(page.getByText("Artwork saved locally")).toBeVisible();
  await page.reload();
  await page.getByText("Grassland", { exact: true }).waitFor();
  await btn("Edit graphics").click();
  await expect(btn("Fill")).toBeEnabled();
  expect((await bitmap()) === after).toBe(true);
  page.once("dialog", (d) => d.accept());
  await btn("Reset").click();
  await expect.poll(async () => (await bitmap()) === before).toBe(true);
  for (const item of [
    "Icon",
    "Interface",
    "Terrain",
    "Swatch",
    "Relief",
    "Biome",
    "Feature",
    "Edge",
    "Start",
    "Overlay",
    "Frame",
    "Wonder",
  ]) {
    await page.getByLabel("Asset group").selectOption(item);
    await expect(btn("Fill")).toBeEnabled();
    if (item === "Icon") {
      await btn("Fill").click();
      await btn("Save artwork").click();
      await expect
        .poll(() => page.locator("main style").innerText())
        .toContain("svg.lucide-");
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "shotStudioMobile.png" });
  expect(errors).toEqual([]);
});
