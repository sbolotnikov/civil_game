import { expect, test } from "@playwright/test";
test("generate, validate, selectively regenerate, preview and undo", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("New world").click();
  await page.locator("form input").first().fill("Test coast");
  await page.locator("form select").nth(1).selectOption("0");
  await button("Generate world").click();
  await expect(page.locator("footer")).toContainText("32 × 20");
  await button("Validate").click();
  await button("Close").click();
  await button("Regenerate").click();
  await page.getByLabel("Geography").uncheck();
  await button("Preview").click();
  await button("Apply changes").click();
  await button("Undo").click();
  await expect(button("Redo")).toBeEnabled();
  await button("World menu").click();
  await button("Encyclopedia").click();
  await button("New Wonder").click();
  await page.locator("form input").first().fill("New falls");
  await button("Save definition").click();
  await expect(
    page.getByText("New falls", { exact: false }).first(),
  ).toBeVisible();
});
