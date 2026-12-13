const fs = require("fs"),
  ts = require("typescript");
const read = (p) => fs.readFileSync("app/" + p + ".ts", "utf8");
const compile = (s) =>
  ts.transpile(s.replace(/^import .*$/gm, "").replaceAll("export ", " "), {
    target: ts.ScriptTarget.ES2022,
  });
async function run() {
  const browser = await require("playwright").chromium.launch({
    channel: "chrome",
  });
  try {
    const page = await browser.newPage();
    await page.addScriptTag({
      content: compile(
        read("engine/generate")
          .split("export function random")[1]
          .split("const clamp")[0]
          .replace(/^/, "function random") +
          "\n" +
          [
            "landscape",
            "illustrations/paint",
            "illustrations/resources",
            "illustrations/wonders",
          ]
            .map(read)
            .join("\n"),
      ),
    });
    for (const group of ["resources", "wonders"]) {
      const names = JSON.parse(
        read("engine/data")
          .split("const " + group + " = ")[1]
          .split(";")[0]
          .replace(/,\s*\]/, "]"),
      );
      fs.mkdirSync("public/" + group, { recursive: true });
      for (const name of names) {
        const uri = await page.evaluate(
          ([name, g]) => {
            const c = document.createElement("canvas");
            c.width = c.height = 256;
            const b = c.getContext("2d");
            b.scale(2.56, 2.56);
            (g === "resources" ? resource : wonder)(b, name);
            return c.toDataURL();
          },
          [name, group],
        );
        fs.writeFileSync(
          "public/" + group + "/" + name + ".svg",
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><image width="256" height="256" href="' +
            uri +
            '"/></svg>',
        );
      }
    }
  } finally {
    await browser.close();
  }
}
run();
