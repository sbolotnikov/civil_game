const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1366, height: 820 } });
    p.on("pageerror", (e) => console.log(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 300));
    });
    await p.goto(process.env.URL_BASE || "http://localhost:3000", { timeout: 90000 });
    await p.waitForTimeout(4500);
    console.log(
      (await p.locator("body").innerText()).slice(0, 500),
      await p.locator(".map canvas").count(),
    );
    await p.screenshot({ path: "shot.png" });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(500);
    await p.screenshot({ path: "shotm.png" });
  } finally {
    await b.close();
  }
})();
