import { test, expect } from "@playwright/test";
test("snow blocks cotton and truffles in the brush and inspector", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Snow").click();
  await page.mouse.click(655, 360);
  await btn("Resource").click();
  for (const name of ["Cotton", "Truffles"]) {
    await btn(name).click();
    await page.mouse.click(655, 360);
    await expect(page.locator(".toast")).toContainText(
      name + " · cannot occur on snow",
    );
  }
  await btn("Select (V)").click();
  await page.mouse.click(655, 360);
  const selector = page
    .locator(".inspector")
    .getByRole("combobox", { name: "resource", exact: true });
  await expect(selector).toHaveValue("");
  for (const name of ["Cotton", "Truffles"])
    await expect(
      selector.locator("option").filter({ hasText: name }),
    ).toBeDisabled();
});
