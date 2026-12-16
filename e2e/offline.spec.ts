import { test, expect } from "@playwright/test";
test("install, share and resume offline", async ({ page, context }) => {
  test.skip(
    !process.env.TEST_PWA,
    "Requires the production build on localhost",
  );
  test.setTimeout(180000);
  const failures: string[] = [];
  context.on("response", (r) => {
    if (r.status() >= 400) failures.push(r.url());
  });
  await page.goto("/");
  await expect(page).toHaveTitle("Empires: World Architect");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /share.png/,
  );
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.getByText("Turn 1 →").click();
  await game.getByRole("button", { name: "End turn", exact: true }).click();
  await game.locator(".tabs").getByText("Game", { exact: true }).click();
  await expect(game.getByText("Ready offline"))
    .toBeVisible({ timeout: 100000 })
    .catch((e) => {
      console.log(failures.slice(0, 10));
      throw e;
    });
  const count = await page.evaluate(async () => {
    const cache = await caches.open(
      (await caches.keys()).find((k) => k.startsWith("architect-"))!,
    );
    return (await cache.keys()).length;
  });
  expect(count).toBeGreaterThan(700);
  await page.close();
  await context.setOffline(true);
  const fresh = await context.newPage();
  await fresh.goto("/?offline=1");
  await fresh.locator(".game-start").click();
  await fresh.getByText("Turn 2 →").click();
  await fresh.getByRole("button", { name: "End turn", exact: true }).click();
  await expect(fresh.getByText("Turn 3 →")).toBeVisible();
  await fresh.locator(".tabs").getByText("Science", { exact: true }).click();
  await expect(fresh.locator(".parchment button")).toHaveCount(118);
  await fresh
    .locator(".parchment img")
    .evaluateAll((images) =>
      Promise.all(images.map((img) => (img as HTMLImageElement).decode())),
    );
  await fresh.locator(".tabs").getByText("Game", { exact: true }).click();
  await fresh.screenshot({ path: "shotPWA.png" });
  await fresh.evaluate(() =>
    Object.defineProperty(navigator, "canShare", { value: () => false }),
  );
  for (const name of ["Share full map", "Share app"]) {
    const event = fresh.waitForEvent("download");
    await fresh.getByText(name, { exact: true }).click();
    expect((await event).suggestedFilename()).toMatch(/\.png$/);
  }
});
