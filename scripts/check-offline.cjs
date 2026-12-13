const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const context = await b.newContext();
    const page = await context.newPage();
    page.on("pageerror", (e) => console.log(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    await page.goto(process.env.URL_BASE || "http://localhost:3100");
    await page.waitForFunction(
      () => navigator.serviceWorker.controller !== null,
    );
    await page.getByText("Saved locally", { exact: false }).first().waitFor();
    await context.setOffline(true);
    await page.reload();
    await page.getByText("Grassland", { exact: true }).waitFor();
    await page.getByRole("button", { name: "New world", exact: true }).click();
    await page
      .getByRole("button", { name: "Generate world", exact: true })
      .click();
    await page.locator(".world").filter({ hasText: "New world" }).waitFor();
    await page.waitForSelector(".map canvas");
    console.log("Offline reload and generation passed");
  } finally {
    await b.close();
  }
})();
