import { test, expect } from "@playwright/test";
for (const [width, height] of [
  [1366, 820],
  [820, 1024],
  [390, 844],
])
  test("edit at " + width, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByText("Grassland", { exact: true })).toBeVisible({
      timeout: 40000,
    });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("Snow").click();
    const x = width * 0.68,
      y = height * 0.48;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 50, y + 20, { steps: 4 });
    await page.mouse.up();
    await expect(button("Undo")).toBeEnabled();
    await button("Undo").click();
    await expect(button("Undo")).toBeDisabled();
    await button("Redo").click();
    await page.keyboard.press("Control+s");
    await expect(page.locator("footer")).toContainText("Saved locally");
    await page.reload();
    await button("Select (V)").click();
    await page.mouse.click(x, y);
    await expect(page.locator(".inspector b")).toContainText("Snow");
    await button("Export").click();
    const download = page.waitForEvent("download");
    await button("World JSON").click();
    const path = await (await download).path();
    await page.locator("input[type=file]").setInputFiles(path);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

test("edit an independent city and preserve its identity on reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Grassland").click();
  const x = 850,
    y = 409;
  await page.mouse.click(x, y);
  await button("Select (V)").click();
  await page.mouse.click(x, y);
  await page.getByText("Independent faction", { exact: true }).click();
  await button("Place camp").click({ timeout: 5000 });
  const panel = page.locator(".inspector");
  await panel.getByRole("combobox", { name: "Stage" }).selectOption("3");
  await panel.getByLabel("Community name").fill("Silver Reach");
  await panel
    .getByRole("combobox", { name: "Archetype" })
    .selectOption("Merchant");
  await page.keyboard.press("Control+s");
  await expect(page.locator("footer")).toContainText("Saved locally");
  await page.reload();
  await button("Select (V)").click();
  await page.mouse.click(x, y);
  await expect(panel.getByLabel("Community name")).toHaveValue("Silver Reach");
  await expect(panel.getByRole("combobox", { name: "Stage" })).toHaveValue("3");
  await expect(panel.getByRole("combobox", { name: "Archetype" })).toHaveValue(
    "Merchant",
  );
  await button("Remove community").click();
  await page.getByText("Independent faction", { exact: true }).click();
  await expect(button("Place camp")).toBeEnabled();
});
