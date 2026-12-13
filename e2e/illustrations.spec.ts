import { test, expect } from "@playwright/test";
test("catalog pictures render and can be picked", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByText("Grassland", { exact: true }).waitFor();
  for (const [tool, example, count] of [
    ["Resource", "Bananas", 87],
    ["Wonder", "Great Blue Hole", 64],
  ] as const) {
    await page.locator(".rail button[title^='" + tool + "']").click();
    const art = page.locator(".art-list canvas");
    await expect(art).toHaveCount(count);
    await expect
      .poll(() =>
        art.evaluateAll((nodes) => {
          const seen = new Map<string, string>();
          const duplicates: string[] = [];
          for (const node of nodes) {
            const key = (node as HTMLCanvasElement).toDataURL(),
              name = node.parentElement!.innerText;
            if (seen.has(key)) duplicates.push(name + " and " + seen.get(key));
            seen.set(key, name);
          }
          return duplicates;
        }),
      )
      .toEqual([]);
    if (tool === "Wonder") {
      await page
        .locator(".art-list button")
        .filter({ hasText: "Great Blue Hole" })
        .click();
      await page.mouse.move(417, 246);
    }
    await page.screenshot({ path: "shot" + tool + ".png" });
    await page
      .locator(".art-list button")
      .filter({ hasText: example })
      .first()
      .click();
    await expect(page.locator(".art-list button.active")).toContainText(
      example,
    );
  }
  expect(errors).toEqual([]);
});
