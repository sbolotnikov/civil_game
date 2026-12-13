const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await b.newPage({ viewport: { width: 1366, height: 820 } });
    await page.goto(process.env.URL_BASE || "http://localhost:3100");
    await page.waitForSelector(".map canvas");
    const btn = (name) => page.getByRole("button", { name, exact: true });
    for (const [i, width] of [
      [7, 160],
      [9, 320],
    ]) {
      await btn("New world").click();
      await page.locator("form select").nth(1).selectOption(String(i));
      const start = Date.now();
      await btn("Generate world").click();
      await page
        .locator("footer")
        .filter({ hasText: String(width) + " ×" })
        .waitFor({ timeout: 90000 });
      await page.waitForSelector(".map canvas");
      await page
        .getByText("Saved locally", { exact: false })
        .first()
        .waitFor({ timeout: 90000 });
      const ms = Date.now() - start;
      await btn("Pan").click();
      const fps = await page.evaluate(async () => {
        const box = document.querySelector(".mini span");
        const before = box.style.left;
        const start = performance.now();
        for (let i = 0; i < 60; i++) {
          document.body.dispatchEvent(
            new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
          );
          await new Promise(requestAnimationFrame);
        }
        if (before === box.style.left) throw Error("Camera did not move");
        return 60000 / (performance.now() - start);
      });
      console.log({
        width,
        generationAndSaveMs: ms,
        keyboardPanFramesPerSecond: fps,
      });
    }
  } finally {
    await b.close();
  }
})();
