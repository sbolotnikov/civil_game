import { firstContact } from "../app/game/diplomacy";
import unitPack from "../app/game/unitPack.json";
import { mapId } from "../app/game/recovery";
import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("restore a portable game, a mapless local save and its backup", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const g = page.locator(".empires");
  const menu = () =>
    g.locator(".tabs").getByText("Game", { exact: true }).click();
  const load = async (s: unknown) =>
    g
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "campaign.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(s)),
      });
  await menu();
  const wait = page.waitForEvent("download");
  await g.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  expect(s.world.tiles.length).toBeGreaterThan(0);
  const original = { ...s, world: undefined, g: { ...s.g, turn: 33 } };
  s.id = "new-seed/" + s.id.split("/").slice(1).join("/");
  s.world.seed = "new-seed";
  s.g.turn = 8;
  await load(s);
  await expect(g.getByText("Turn 8 →")).toBeVisible();
  await menu();
  await load(original);
  await expect(g.getByText("Turn 33 →")).toBeVisible();
  await menu();
  await g.getByText("Restore previous game").click();
  await expect(g.getByText("Turn 1 →")).toBeVisible();
  await menu();
  await load({ ...original, id: original.id.replace(/-?\d+$/, "123456") });
  await expect(g.getByText(/Recover turn 33 on similar map/)).toBeVisible();
  await expect(g.getByText("Turn 1 →")).toBeVisible();
});
test("inspect stacked units, city buildings and a district", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    canvas = game.locator(".board > canvas"),
    info = game.locator(".tile-info");
  await canvas.click();
  await expect(info).toContainText("Palace");
  await expect(info).toContainText("Tribal Guard");
  await info.getByText("Gatherer", { exact: false }).first().click();
  await expect(game.locator(".unit-guide")).toContainText("Gatherer");
  await game.getByText("Inspect tiles").click();
  await game.locator(".tabs").getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const c = s.g.nations[0].cities[0];
  s.g.nations[0].known.push("T14", "T28", "T06", "T09", "T15", "T26");
  c.built.push("D4", "B33", "W1", "B18");
  Object.assign(s.world.tiles[c.at], { features: ["Woods"], relief: "Hills" });
  Object.assign(s.g.nations[0].units[1], {
    hp: 80,
    xp: 10,
    stance: "fortified",
    promotions: ["guard"],
  });
  s.id = mapId(s.world);
  c.sites.D4 = c.at + 1;
  await game.locator("input[type=file]").setInputFiles({
    name: "city.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await canvas.click();
  await expect(info).toContainText("Stonehenge");
  await expect(info.locator(".hex-unit")).toHaveCount(2);
  await expect(info.locator(".hex-stats")).toContainText("28.5");
  await info.getByText("Strength breakdown").click();
  await expect(info).toContainText("Fortified +30%");
  await page.screenshot({ path: "shotStrength.png" });
  await info.getByText(/Research District/).click();
  await expect(info).toContainText("Library");
  await expect(info).not.toContainText("Palace");
  await expect(info).toContainText("Suggested next step");
  await page.screenshot({ path: "shotTile.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await info.getByText("Review in Build").click();
  await expect(
    game.locator(".sheet input[placeholder=Search]"),
  ).not.toHaveValue("");
  const categories = game.locator(".build-filters");
  await categories.getByText("Units", { exact: true }).click();
  await expect(categories.getByPlaceholder("Search")).toHaveValue("");
  await expect(game.locator(".cards")).toContainText("Settler");
  await categories.getByText("Buildings", { exact: true }).click();
  await expect(game.locator(".cards")).toContainText("Monument");
  await categories.getByPlaceholder("Search").fill("Monument");
  await game.getByText("Back to map", { exact: false }).click();
  await game.locator(".sidebar button.project").first().click();
  await expect(categories.getByPlaceholder("Search")).toHaveValue("");
  expect(await game.locator(".cards article").count()).toBeGreaterThan(5);
});
test("unit orders and confirmed battle survive saving", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  const save = async () => {
    await tabs.getByText("Game", { exact: true }).click();
    const wait = page.waitForEvent("download");
    await game.getByText("Download game", { exact: true }).click();
    return JSON.parse(await readFile(await (await wait).path(), "utf8"));
  };
  await game.locator(".sidebar button").filter({ hasText: "Gatherer" }).click();
  await expect(game.locator(".unit-guide")).toContainText(
    "Take one sample from a new deposit",
  );
  const s = await save(),
    [n, o] = s.g.nations;
  const j = n.units[1].at + 1;
  o.units = [{ ...n.units[1], at: j }];
  Object.assign(s.world.tiles[j], { wonder: "Uluru", notes: "Lookout" });
  s.id = mapId(s.world);
  n.war = [1];
  o.war = [0];
  await game.locator("input[type=file]").setInputFiles({
    name: "battle.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await game
    .locator(".sidebar button")
    .filter({ hasText: "Tribal Guard" })
    .click();
  await game.getByText("Advance until in range").click();
  await expect(game.getByRole("dialog")).toContainText("Battle preview");
  const report = game.getByRole("table", { name: "Combat strength breakdown" });
  await expect(report).toContainText("Base");
  await expect(report).toContainText("Effective");
  await expect(game.locator(".combat-report strong")).toBeVisible();
  await expect(game.getByText("Confirm attack")).toBeInViewport();
  await game.getByText("Inspect target tile").click();
  const info = game.locator(".tile-info");
  await expect(info).toContainText("Uluru");
  await expect(info).toContainText("Lookout");
  await expect(info).toContainText("Defense here");
  await expect(info.locator(".wonder-scene")).toBeVisible();
  await info.getByText("Battle preview", { exact: true }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: test.info().outputPath("battle.png") });
  await game.getByText("Confirm attack").click();
  await expect(game.locator(".chronicle")).toContainText("HP");
  const result = await save();
  expect(result.g.nations[0].units[1].hp).toBeLessThan(100);
  expect(result.g.nations[1].units[0].hp).toBeLessThan(100);
});
test("play and resume on the current map", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await expect(game.locator(".board")).toBeVisible();
  await page.waitForTimeout(900);
  await page.screenshot({ path: "shotPlay.png" });
  await game.locator(".tabs").getByText("Science", { exact: true }).click();
  await expect(game.locator(".parchment button")).toHaveCount(118);
  await game
    .locator(".parchment button")
    .filter({ hasText: "Agriculture" })
    .first()
    .click();
  await game.getByText("Queue with prerequisites").click();
  await page.screenshot({ path: "shotTree.png" });
  await game.locator(".tabs").getByText("Build").click();
  await game
    .locator("article")
    .filter({ hasText: "Monument" })
    .getByText(/＋/)
    .click();
  await game.getByText("Turn 1 →").click();
  await game.getByRole("button", { name: "End turn", exact: true }).click();
  await game.getByText("Back to map", { exact: false }).click();
  await expect(game.getByText(/Monument/)).toBeVisible();
  await game.getByText("Balance", { exact: true }).click();
  await game.getByLabel("Cost", { exact: true }).fill("22");
  await game.getByText("Apply", { exact: true }).click();
  await expect(game.getByLabel("Cost", { exact: true })).toHaveValue("22");
  await game.getByText("Map", { exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "shotGameMobile.png" });
  await game.getByText("← Editor").click();
  await page.locator(".game-start").click();
  await expect(game.getByText("Turn 2 →")).toBeVisible();
  expect(errors).toEqual([]);
});

test("select a district site and cancel the reservation", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.getByText(/District slots/).click();
  await game
    .getByText(/Choose site/)
    .first()
    .click();
  await expect(game.getByText(/Site score/)).toBeVisible();
  await game.getByText("Reserve site", { exact: true }).click();
  await expect(game.getByText(/District slots 1/)).toBeVisible();
  await game.getByText(/District slots/).click();
  await game
    .locator("button")
    .filter({ hasText: /#\d+.*\u00d7/ })
    .first()
    .click();
  await game.locator(".tabs").getByText("Map", { exact: true }).click();
  await expect(game.getByText(/District slots 0/)).toBeVisible();
});

test("occupy an unguarded city and fund relief", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.locator(".tabs").getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const [n, o] = s.g.nations,
    j = n.units[1].at + 1;
  Object.assign(s.world.tiles[j], { terrain: "Grassland", relief: "Flatland" });
  o.cities[0].at = j;
  o.units = [];
  n.war = [1];
  o.war = [0];
  n.gold = 100;
  o.gold = 150;
  o.known = ["T02"];
  await game.locator("input[type=file]").setInputFiles({
    name: "occupation.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await game
    .locator(".sidebar button")
    .filter({ hasText: "Tribal Guard" })
    .click();
  await game.getByText("Advance until in range").click();
  await expect(game.locator(".battle .capture-loot")).toContainText("+30 Gold");
  await game.getByText(/Occupy without fighting/).click();
  await expect(game.locator(".sidebar .capture-loot")).toContainText(
    "Stone Working",
  );
  await expect(
    game.locator(".sidebar strong").filter({ hasText: "Unrest 75%" }),
  ).toBeVisible();
  await game.getByText(/Fund relief/).click();
  await expect(
    game.locator(".sidebar strong").filter({ hasText: "Unrest 50%" }),
  ).toBeVisible();
});

test("promote and fortify a veteran, then rest", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.locator(".tabs").getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const u = s.g.nations[0].units[1];
  u.xp = 25;
  u.hp = 50;
  delete u.stance;
  delete u.promotions;
  await game.locator("input[type=file]").setInputFiles({
    name: "veteran.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  const select = () =>
    game.locator(".sidebar button").filter({ hasText: "Tribal Guard" }).click();
  await select();
  const panel = game.locator(".stance-panel");
  await panel.getByRole("button", { name: /Field attacks/ }).click();
  await panel.getByRole("button", { name: /Defense/ }).click();
  await panel.getByRole("button", { name: /Fortify/ }).click();
  await expect(panel).toContainText("Fortified");
  await game
    .getByText(/Turn 1 /)
    .first()
    .click();
  await game.getByRole("button", { name: "End turn", exact: true }).click();
  await select();
  await panel.getByRole("button", { name: /Rest/ }).click();
  await expect(panel).toContainText("Resting");
  await game
    .getByText(/Turn 2 /)
    .first()
    .click();
  await game.getByRole("button", { name: "End turn", exact: true }).click();
  await select();
  await expect(game.locator(".unit-guide")).toContainText("80/100");
});

test("inspect a destination before moving", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    canvas = game.locator(".board > canvas");
  await game
    .locator(".sidebar button")
    .filter({ hasText: "Tribal Guard" })
    .click();
  const rect = (await canvas.boundingBox())!;
  await canvas.click({
    position: { x: rect.width / 2 + 76, y: rect.height / 2 },
  });
  await expect(game.locator(".tile-info")).toBeVisible();
  await game.getByText(/Move here/).click();
  await expect(game.locator(".tile-info")).toHaveCount(0);
  await canvas.click({
    position: { x: rect.width / 2 + 76, y: rect.height / 2 },
  });
  await expect(game.locator(".tile-info")).toContainText("Tribal Guard");
});

test("unit artwork uses the faction accent without a disc", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (
      this: CanvasRenderingContext2D,
      ...args: Parameters<typeof draw>
    ) {
      const img = args[0];
      if (
        img instanceof HTMLImageElement &&
        img.src.endsWith("/Unit_pack/gatherer.svg") &&
        img.currentSrc.startsWith("data:")
      ) {
        const svg = decodeURIComponent(img.currentSrc.split(",")[1]);
        const color = document
          .querySelector<HTMLElement>(".play")
          ?.style.getPropertyValue("--unit-rim")
          .trim();
        if (
          color &&
          svg.toLowerCase().includes(color.toLowerCase()) &&
          !/#5d8584/i.test(svg)
        )
          this.canvas.dataset.unitPainted = "yes";
      }
      return draw.apply(this, args);
    } as typeof draw;
  });
  await page.goto("/");
  await page.locator(".game-start").click();
  const unit = page.locator('img[src$="/Unit_pack/gatherer.svg"]').first();
  await expect(unit).toHaveCSS("background-image", "none");
  await expect(unit).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect
    .poll(
      () =>
        unit.evaluate((img: HTMLImageElement) => {
          const color = getComputedStyle(img)
            .getPropertyValue("--unit-rim")
            .trim();
          const svg = decodeURIComponent(img.currentSrc.split(",")[1] || "");
          return (
            !!color &&
            svg.toLowerCase().includes(color.toLowerCase()) &&
            !/#5d8584/i.test(svg) &&
            img.naturalWidth > 0
          );
        }),
      { timeout: 30000 },
    )
    .toBe(true);
  await expect(
    page.locator('canvas[data-unit-painted="yes"]').first(),
  ).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: info.outputPath("units.png") });
});

test("shows the new Settler artwork and separate military paths", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.locator(".tabs").getByText("Build", { exact: true }).click();
  await game.getByRole("button", { name: "Units", exact: true }).click();
  const settler = game.locator('img[src="/game/Unit/Unit_pack/settler.svg"]');
  await expect(settler).toBeVisible();
  await expect(
    game.locator('img[src="/game/Unit/Unit_pack/tribal_guard.svg"]').first(),
  ).toBeVisible();
  await page.evaluate(
    async (files) =>
      Promise.all(
        files.map(async (name) => {
          const icon = new Image();
          icon.src = "/game/Unit/Unit_pack/" + name;
          await icon.decode().catch(() => {
            throw Error("Cannot decode " + name);
          });
          if (icon.naturalWidth !== 100 || icon.naturalHeight !== 100)
            throw Error(name);
        }),
      ),
    Object.values(unitPack),
  );
  await settler.evaluate((img: HTMLImageElement) => img.decode());
  await settler
    .locator("xpath=ancestor::article")
    .screenshot({ path: "shotSettler.png" });
  await game.getByLabel("Show future").check();
  const archer = game.locator("article").filter({ hasText: "Archer" }).first();
  await archer.getByText("Upgrade path").click();
  await expect(archer).toContainText("Archer → Longbowman");
  await expect(archer).toContainText("Prism Guard");
  await game.getByPlaceholder("Search").fill("Artillery");
  await expect(game.locator(".cards article")).toHaveCount(5);
});

test("faith map shows local and foreign followers and updates after spread", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.getByText("Faith map", { exact: true }).click();
  await expect(game.locator(".faith-report")).toContainText(
    "Organized Religion",
  );
  await game.locator(".tabs").getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const [n, o] = s.g.nations,
    c = n.cities[0],
    r = o.cities[0];
  n.known.push("R3");
  n.religion = "Sunrise";
  // A registered Holy City near its next passive conversion.
  s.g.spirit.faiths[0] = {
    name: n.religion,
    symbol: n.symbol,
    founder: "F1",
    follower: "L1",
    worship: "Study houses",
    enhancement: "Living tradition",
    holy: c.at,
    turn: 1,
    prophet: "Scenario",
  };
  s.g.spirit.cities[c.at] = { carry: { 0: 12 } };
  n.seen.push(r.at);
  Object.assign(c, { pop: 4, followers: { 0: 2, 1: 1 }, food: 2 });
  Object.assign(r, { pop: 3, followers: { 0: 2, 1: 1 } });
  await game.locator("input[type=file]").setInputFiles({
    name: "faith.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await game.locator(".tabs").getByText("Faith", { exact: true }).click();
  await game
    .locator(".faith-link")
    .getByText(/Faith map/)
    .click();
  const report = game.locator(".faith-report");
  await expect(report).toContainText("Sunrise");
  await expect(report).toContainText("2/4 (50%)");
  await expect(report).toContainText("2/3 (67%)");
  await expect(report.locator(".faith-place").first()).toContainText("Present");
  await page.screenshot({ path: "shotFaith.png" });
  await game
    .getByText(/Turn 1 /)
    .first()
    .click();
  await game.getByRole("button", { name: "End turn", exact: true }).click();
  await expect(report.locator(".faith-place").first()).toContainText(
    "3/4 (75%)",
  );
  await expect(report.locator(".faith-place").first()).toContainText(
    "Majority",
  );
  await report.locator(".faith-place").nth(1).click();
  const tile = game.locator(".tile-info");
  await tile.locator(".faith-share summary").click();
  await expect(tile.locator(".faith-share")).toContainText(o.religion);
  await game.getByText("Hide faith map").click();
  await expect(report).toHaveCount(0);
});

test("switches independent map layers and remembers them", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    menu = game.locator(".layer-control>button");
  await menu.click();
  const sw = (name: string) => game.getByRole("switch", { name, exact: true });
  await expect(sw("Interior borders")).not.toBeChecked();
  await expect(sw("Hex grid")).not.toBeChecked();
  await sw("Interior borders").check();
  await sw("Production").check();
  await sw("Food").check();
  await sw("Resources").uncheck();
  await sw("Religion spread").check();
  await expect(game.locator(".faith-report")).toBeVisible();
  await page.screenshot({ path: "shotLayers.png" });
  await sw("Religion spread").uncheck();
  await expect(game.locator(".faith-report")).toHaveCount(0);
  await expect(sw("Production")).toBeChecked();
  await page.reload();
  await page.locator(".game-start").click();
  await menu.click();
  await expect(sw("Production")).toBeChecked();
  await expect(sw("Resources")).not.toBeChecked();
  await expect(sw("Interior borders")).toBeChecked();
  await expect(sw("Hex grid")).not.toBeChecked();
  await game.getByText("Reset layers").click();
  await expect(sw("Interior borders")).not.toBeChecked();
  await expect(sw("Production")).not.toBeChecked();
  await expect(sw("Resources")).toBeChecked();
});

test("compare cities, sort production and manage the selected queue", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  await tabs.getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const [n, o] = s.g.nations;
  n.cities.push({
    ...structuredClone(n.cities[0]),
    at: n.cities[0].at + 1,
    name: "Silverport",
    pop: 4,
    queue: ["U23"],
    work: 10,
  });
  n.routes = [1];
  o.routes = [0];
  await game.locator("input[type=file]").setInputFiles({
    name: "cities.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  const open = () => tabs.getByText("Cities", { exact: true }).click();
  await open();
  const rows = game.locator(".city-report tbody tr");
  await expect(rows).toHaveCount(2);
  await game
    .locator("th")
    .getByText(/Population/)
    .click();
  await expect(rows.first()).toContainText("Silverport");
  await expect(rows.first()).toContainText("Tribal Guard");
  await page.screenshot({ path: "shotCities.png" });
  await game.getByText("Economy", { exact: true }).click();
  await expect(game.locator("thead")).toContainText("Upkeep");
  await game.getByText("Overview", { exact: true }).click();
  await game.locator(".city-tools select").selectOption("idle");
  await expect(rows).toHaveCount(1);
  await game.locator(".city-tools select").selectOption("all");
  await rows.filter({ hasText: "Silverport" }).locator(".city-project").click();
  await expect(game.locator(".sheet h3").first()).toContainText("Silverport");
  await open();
  await page.setViewportSize({ width: 390, height: 844 });
  await game.getByText("Silverport", { exact: true }).click();
  await expect(game.locator(".sidebar h2 select")).toHaveValue("1");
});

test("wartime condemnation requires an explicit military order", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.locator(".tabs").getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const [n, o] = s.g.nations;
  o.units = [{ ...n.units[1], id: "U16", charges: 3 }];
  for (const war of [false, true]) {
    n.war = war ? [1] : [];
    o.war = war ? [0] : [];
    if (war)
      await game.locator(".tabs").getByText("Game", { exact: true }).click();
    await game.locator("input[type=file]").setInputFiles({
      name: war ? "hostile.json" : "peace.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
    await game
      .locator(".sidebar button")
      .filter({ hasText: "Tribal Guard" })
      .click();
    const action = game.getByRole("button", { name: /Condemn .*Priest/ });
    if (!war) {
      await expect(action).toHaveCount(0);
      continue;
    }
    await action.click();
    await expect(game.locator(".chronicle")).toContainText("Condemn");
    await expect(action).toHaveCount(0);
  }
});

test("faith paths, colored badges and a debate at peace", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  await tabs.getByText("Faith", { exact: true }).click();
  await game
    .locator(".faith-link")
    .getByText(/Faith units/)
    .click();
  await game.getByLabel("Show future").check();
  await expect(game.locator(".cards article")).toHaveCount(10);
  await expect(game.locator(".cards")).toContainText("Theologian");
  await tabs.getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const [n, o] = s.g.nations,
    u = n.units[1];
  n.known.push("R3", "R4", "R5", "R6");
  n.points.Faith = 500;
  Object.assign(u, { id: "U16", xp: 6, charges: 3 });
  o.units = [{ ...u, id: "U20", resolve: 1, at: u.at + 1 }];
  await game.locator("input[type=file]").setInputFiles({
    name: "debate.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await game.locator(".sidebar button").filter({ hasText: "Priest" }).click();
  await expect(game.locator(".faith-orders")).toContainText("Theologian");
  await game
    .locator(".faith-orders button")
    .filter({ hasText: "Religious debate" })
    .click();
  const dialog = game.getByRole("dialog", { name: "Religious debate" });
  await expect(dialog).toContainText("Retreat");
  for (const [i, owner] of [n, o].entries()) {
    const img = dialog.locator("img").nth(i);
    await expect(img).toHaveCSS("background-image", "none");
    expect(
      await img.evaluate((el) =>
        getComputedStyle(el).getPropertyValue("--unit-rim").trim(),
      ),
    ).toBe(s.g.diplomacy.factions[owner.factionId].color);
  }
  await page.screenshot({ path: "shotDebate.png" });
  await dialog.getByText("Begin debate").click();
  await expect(game.locator(".chronicle")).toContainText("Religious debate");
  await expect(game.locator(".unit-guide")).toContainText("XP 10");
});

test("science and culture show actual unlock icons and era-only items", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs"),
    nodes = game.locator(".parchment button");
  await tabs.getByText("Science", { exact: true }).click();
  await expect(nodes).toHaveCount(118);
  await expect(
    nodes.filter({ hasText: "Stone Working" }).getByAltText("Worker"),
  ).toHaveCount(1);
  await game.getByPlaceholder("Find an advance or unlock").fill("Library");
  const writing = nodes.filter({ hasText: "Writing" }).first();
  await writing.getByAltText("Library").click();
  await expect(writing.getByAltText("Research District")).toBeVisible();
  await expect(game.locator(".unlock-list")).toContainText(
    "Also requires / Research District",
  );
  await game.getByPlaceholder("Find an advance or unlock").clear();
  await writing.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "shotUnlocks.png" });
  await tabs.getByText("Culture", { exact: true }).click();
  await expect(nodes).toHaveCount(1);
  await game.getByLabel("Show future").check();
  const civic = nodes.filter({ hasText: "Political Philosophy" });
  await civic.getByAltText("Republic").click();
  await expect(game.locator(".unlock-list")).toContainText("Monarchy");
  await game.locator(".era-box summary").first().click();
  await expect(game.locator(".era-box[open]")).toContainText("Tribal Guard");
  await game.locator(".era-box summary").first().click();
  await game.getByText("Queue with prerequisites").click();
  await expect(civic).toHaveClass(/pending/);
});

test("preview a two-tile march and move with one right click", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    canvas = game.locator(".board > canvas");
  await game
    .locator(".sidebar button")
    .filter({ hasText: "Tribal Guard" })
    .click();
  const rect = (await canvas.boundingBox())!;
  const position = { x: rect.width / 2 + 152, y: rect.height / 2 };
  await canvas.click({ position });
  await page.screenshot({ path: "shotMarch.png" });
  await expect(game.locator(".tile-info")).toContainText("Tiles 2");
  await canvas.click({ position, button: "right" });
  await expect(game.locator(".tile-info")).toHaveCount(0);
  await canvas.click({ position });
  await expect(game.locator(".tile-info")).toContainText("Tribal Guard");
});

test("double clicking Turn waits for a separate confirmation", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    turn = game.locator(".crown .primary"),
    dialog = game.locator(".turn-confirm");
  await turn.dblclick();
  await expect(dialog).toBeVisible();
  await expect(turn).toContainText("Turn 1");
  await dialog.getByText("Cancel").click();
  await expect(turn).toContainText("Turn 1");
  await turn.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await turn.click();
  await dialog.getByRole("button", { name: "End turn" }).dblclick();
  await expect(dialog).toBeHidden();
  await expect(turn).toContainText("Turn 2");
});

test("world goals, resource market and ship requirements", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  await tabs.getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const [n, o] = s.g.nations;
  n.known = ["C1", "C3", "C9", "T13", "T25", "T59"];
  o.known = ["T13", "C9", "T59"];
  n.seen.push(o.cities[0].at);
  o.stock.Coal = 1;
  await game.locator("input[type=file]").setInputFiles({
    name: "market.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await tabs.getByText("World", { exact: true }).click();
  await expect(game.locator(".goal-grid progress")).toHaveCount(4);
  await page.screenshot({ path: "shotGoals.png" });
  expect(
    await game.locator(".goal-title").evaluateAll(
      (nodes) =>
        nodes.filter((el) => {
          const a = el.getBoundingClientRect(),
            b = el.parentElement!.getBoundingClientRect();
          return (
            a.left >= b.left &&
            a.right <= b.right &&
            a.top >= b.top &&
            a.bottom <= b.bottom
          );
        }).length,
    ),
  ).toBe(4);
  await game
    .getByRole("button", { name: /Trade .* C9/ })
    .first()
    .click();
  const market = game.locator(".market").first();
  await market.getByText("Buy 24").click();
  await expect(market.getByText("Sell 18")).toBeEnabled();
  await page.screenshot({ path: "shotVictory.png" });
  await market.getByText("Sell 18").click();
  await expect(market.getByText("Buy 24")).toBeEnabled();
  const panel = game.locator(".relations");
  await panel.getByText("Declare war", { exact: true }).click();
  await expect(market).toHaveCount(0);
  await expect(panel.locator(".memories > div")).toHaveCount(5);
  await panel.getByText("Your view of them").click();
  await expect(panel.locator("meter")).toHaveCount(8);
  await panel.getByText("Their view of you").click();
  await panel
    .locator(".dossier")
    .screenshot({ path: "test-results/diplomacy.png" });
  await panel.getByText("Make peace", { exact: true }).click();
  await expect(panel.getByText("Declare war", { exact: true })).toBeVisible();
  await tabs.getByText("Science", { exact: true }).click();
  await game.getByPlaceholder("Find an advance or unlock").fill("Steam Power");
  await game
    .locator(".parchment button")
    .filter({ hasText: "Steam Power" })
    .click();
  await expect(game.locator(".unlock-list")).toContainText("Coal + Iron");
});

test("hidden discoveries, retirement and settler population", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  const tab = (x: string) => tabs.getByText(x, { exact: true }).click();
  await tab("Build");
  await expect(game.locator(".cards")).not.toContainText("Library");
  await game.getByLabel("Show future").check();
  await expect(game.locator(".cards")).toContainText("Library");
  await game.getByLabel("Show future").uncheck();
  await tab("Empire");
  await expect(game.locator(".sheet")).not.toContainText("Free Market");
  await tab("Game");
  const wait = page.waitForEvent("download");
  await game.getByText("Download game", { exact: true }).click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const n = s.g.nations[0],
    c = n.cities[0];
  s.world.tiles[c.at].resource = "Iron";
  s.id = mapId(s.world);
  n.known = ["T17", "T14", "C9", "T24"];
  n.queue = ["T25", "C1", "R1"];
  n.points.Science = 100000;
  n.gold = 2000;
  await game.locator("input[type=file]").setInputFiles({
    name: "discover.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  const map = game.locator(".board > canvas");
  await map.click();
  await expect(game.locator(".tile-info")).not.toContainText("Iron");
  await game.locator(".crown .primary").click();
  await game.getByRole("button", { name: "End turn", exact: true }).click();
  await expect(game.locator(".tile-info")).toContainText("Iron");
  await tab("Empire");
  await expect(game.locator(".sheet")).toContainText("Free Market");
  await tab("Build");
  await expect(game.locator(".cards")).toContainText("Library");
  await tab("Map");
  await game.locator(".sidebar button").filter({ hasText: "Gatherer" }).click();
  page.once("dialog", (d) => d.accept());
  await game.getByRole("button", { name: /Join .*citizen/ }).click();
  await expect(game.locator(".sidebar")).not.toContainText("Gatherer");
  await game
    .locator(".sidebar button")
    .filter({ hasText: "Tribal Guard" })
    .click();
  page.once("dialog", (d) => d.accept());
  await game.getByRole("button", { name: "Disband", exact: true }).click();
  await expect(game.locator(".sidebar")).not.toContainText("Tribal Guard");
  await tab("Build");
  await game.getByRole("button", { name: "Units", exact: true }).click();
  const settler = game
    .locator(".cards article")
    .filter({ hasText: "Settler" })
    .first();
  await settler.getByRole("button", { name: /Buy .*Gold/ }).click();
  await expect(settler).toContainText("Requires at least 2 citizens");
  await tab("Map");
  await expect(game.locator(".sidebar")).toContainText("Settler");
});
test("review orders asks before advancing and opens the turn report", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.getByRole("button", { name: /Review orders/ }).click();
  for (let count = 3; count > 0; count--) {
    await game
      .getByRole("button", { name: "Skip for turn (" + count + ")" })
      .click();
  }
  const dialog = game.locator(".turn-confirm");
  await expect(dialog).toBeVisible();
  await dialog.getByText("Cancel").click();
  await expect(game.locator(".crown .primary")).toContainText("Turn 1");
  await game.getByRole("button", { name: "Finish turn?" }).click();
  await dialog.getByText("End turn", { exact: true }).click();
  await game.getByRole("button", { name: /Turn report/ }).click();
  await expect(game.locator(".turn-recap")).toContainText(
    "Completed on turn 1",
  );
  await game.getByText("Close report").click();
  await expect(
    game.getByRole("button", { name: /Review orders/ }),
  ).toBeVisible();
});
test("missing research blocks confirmation and links to the right tree", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    dialog = game.locator(".turn-confirm");
  await game.locator(".tabs").getByText("Science", { exact: true }).click();
  await game.getByRole("button", { name: "Clear", exact: true }).click();
  await game.locator(".tabs").getByText("World", { exact: true }).click();
  await expect(game.locator(".race-row")).toHaveCount(4);
  await expect(game.locator(".relations")).toContainText(
    "Explore beyond your borders",
  );
  await expect(game.locator(".relations")).not.toContainText("Azure");
  await game.locator(".crown .primary").click();
  await expect(dialog.getByText("End turn", { exact: true })).toHaveCount(0);
  await dialog.getByRole("button", { name: /Science/ }).click();
  await expect(game.locator(".tabs .sel")).toContainText("Science");
  await game.getByText("Queue with prerequisites").click();
  await game.locator(".crown .primary").click();
  await expect(dialog.getByText("End turn", { exact: true })).toBeEnabled();
});
test("landscape wonders and coast remain playable with perimeter borders", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.locator(".tabs").getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const n = s.g.nations[0],
    at = n.cities[0].at;
  const w = s.world;
  n.seen = w.tiles.map((t: { id: number }) => t.id);
  for (const t of w.tiles) if (t.wonder === "Mount Everest") t.wonder = "";
  Object.assign(w.tiles[at + 1], {
    wonder: "Mount Everest",
    terrain: "Grassland",
    resource: "",
  });
  w.tiles[at + 2].terrain = "Coast";
  s.id = mapId(w);
  await game.locator("input[type=file]").setInputFiles({
    name: "landscape.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  const canvas = game.locator(".board > canvas");
  await expect(canvas).toBeVisible();
  const box = (await canvas.boundingBox())!;
  await canvas.click({
    position: { x: box.width / 2 + 76, y: box.height / 2 },
  });
  await expect(game.locator(".tile-info")).toContainText("Mount Everest");
  await canvas.screenshot({ path: "shotLandscape.png" });
});

test("resource overview filters discovered deposits and saves economic settings", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tab = (name: string) =>
      game.locator(".tabs").getByText(name, { exact: true }).click();
  await tab("Resources");
  await expect(game.locator(".supply-table")).not.toContainText("Iron");
  await tab("Game");
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const n = s.g.nations[0],
    i = n.cities[0].at;
  n.known = ["T11", "T25", "T59"];
  n.stock = { Iron: 12, Diamonds: 3, Gems: 2 };
  s.world.tiles[i].resource = "Iron";
  s.id = mapId(s.world);
  await game.locator("input[type=file]").setInputFiles({
    name: "economic.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await tab("Resources");
  await expect(
    game.locator(".supply-table tr").filter({ hasText: "Gems" }),
  ).toContainText("5 / 10");
  await game
    .getByRole("combobox", { name: "Category", exact: true })
    .selectOption("Strategic");
  await game
    .locator(".supply-table button")
    .filter({ hasText: "Iron" })
    .click();
  await expect(game.locator(".supply-detail")).toContainText("Mine");
  await expect(game.locator(".supply-detail")).toContainText("#" + i);
  await game.getByLabel("Full ledger").check();
  await expect(game.locator(".supply-table thead")).toContainText("Opening");
  await game.getByLabel("Full ledger").uncheck();
  await game.getByText("Economy settings").click();
  await game.getByRole("combobox", { name: "Storage limit" }).selectOption("2");
  await expect(
    game.locator(".supply-table tr").filter({ hasText: "Iron" }),
  ).toContainText("12 / 120");
  await game.getByText("Economy settings").click();
  await page.screenshot({ path: "test-results/economy.png" });
  await game
    .locator(".supply-sites button")
    .filter({ hasText: "#" + i + " " })
    .first()
    .click();
  await expect(game.locator(".board > canvas")).toBeVisible();
  await page.reload();
  await page.locator(".game-start").click();
  await tab("Resources");
  await expect(
    game.locator(".supply-table tr").filter({ hasText: "Iron" }),
  ).toContainText("12 / 120");
});

test("custom civilization setup and private strategy survive a portable save", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-custom").click();
  const panel = page.locator(".newCampaign");
  await expect(panel.locator(".focusGrid button")).toHaveCount(8);
  await panel
    .getByLabel("Civilization preset")
    .selectOption({ label: "Korea" });
  await panel.getByLabel("name", { exact: true }).fill("Northstar");
  await panel.getByLabel("AI planning").selectOption("Hard");
  await panel.getByLabel("Opponents").selectOption("Manual");
  await panel.getByRole("button", { name: "AI 1" }).click();
  await panel.getByLabel("Civilization preset").selectOption({ label: "Rome" });
  await panel.getByLabel("Personality").selectOption("Bold");
  await panel.getByRole("button", { name: "You", exact: true }).click();
  await expect(
    panel.getByLabel(/secondary +/).locator('option[value="science"]'),
  ).toBeDisabled();
  await page.screenshot({ path: "test-results/setup.png" });
  await panel.getByRole("button", { name: "Start campaign" }).click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  await tabs.getByText("World", { exact: true }).click();
  await expect(game.locator(".focusGrid")).toContainText("Northstar");
  await expect(game.locator(".focusGrid")).not.toContainText("Rome");
  await expect(game.getByText("AI inspector")).toHaveCount(0);
  await tabs.getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const { g } = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  expect(g.difficulty).toBe("Hard");
  expect(g.nations[0].profile.primary).toBe("science");
  expect(g.nations[1].profile.style).toBe("Bold");
  expect(g.diplomacy.factions[g.nations[1].factionId].name).toBe("Rome");
});

test("independent faction discovery, diplomacy and gift cooldown", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  await tabs.getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const camp = s.g.nations.find((n: { minor?: unknown }) => n.minor);
  s.g.nations[0].seen.push(camp.minor.home);
  s.g.nations[0].gold = 500;
  s.g.turn = 2;
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "frontier.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  await expect(game.getByText("Turn 2 →")).toBeVisible();
  await tabs.getByText("World", { exact: true }).click();
  const card = game
    .locator(".communityGrid .community")
    .filter({ hasText: camp.name });
  await expect(card).toBeVisible();
  const gift = card.getByRole("button", { name: /Gift 30/ });
  await gift.click();
  await expect(gift).toHaveCount(0);
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/community.png" });
  await expect(game.getByText("Minor-faction inspector")).toHaveCount(0);
});

test("international negotiation signs a friendship and displays obligations", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  await tabs.getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  s.g.nations[0].seen.push(s.g.nations[1].cities[0].at);
  s.g.nations[0].gold = 500;
  s.g.turn = 3;
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "international.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  await expect(game.getByText("Turn 3 →")).toBeVisible();
  await tabs.getByText("World", { exact: true }).click();
  const panel = game.locator(".relations");
  await panel.getByText("Negotiate agreement", { exact: true }).click();
  await panel.getByRole("spinbutton", { name: "Gold now" }).fill("50");
  await panel.getByRole("button", { name: "Send proposal" }).click();
  await panel.getByText(/Treaties and timeline \/ 1 active/).click();
  await expect(panel.getByText(/Signed/).first()).toBeVisible();
  await expect(
    panel.getByRole("button", { name: /Cancel after/ }),
  ).toBeDisabled();
  await panel.getByText("International relations map").click();
  await panel.locator("table").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/assembly.png" });
  await expect(panel.getByText("Diplomacy inspector")).toHaveCount(0);
});

test("market settles a scheduled export, reserves the next load and persists it", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tab = (name: string) =>
      game.locator(".tabs").getByText(name, { exact: true }).click();
  await tab("Game");
  const wait = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  const [a, b] = s.g.nations;
  a.known = b.known = ["C9", "T25", "T13"];
  a.stock.Iron = 10;
  a.seen.push(b.cities[0].at);
  b.gold = 500;
  s.g.turn = 4;
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "export.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  await expect(game.getByText("Turn 4 →")).toBeVisible();
  await tab("Resources");
  const market = game.locator(".exchange");
  await market.getByText(/Market and new contract/).click();
  await market.getByRole("button", { name: "Open route" }).click();
  await market.getByLabel("Direction").selectOption("Sell");
  await market.locator(".goodsList button").filter({ hasText: "Iron" }).click();
  await market.getByLabel("Gold per delivery").fill("5");
  await market.getByLabel("Deliveries", { exact: true }).fill("3");
  await market.getByRole("button", { name: "Offer trade" }).click();
  await expect(market.locator(".bill").first()).toContainText("1 of 3");
  await market.locator(".bill").first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/trade.png" });
  await tab("Game");
  const check = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const h = JSON.parse(await readFile(await (await check).path(), "utf8")).g;
  expect(h.nations[0].stock.Iron).toBe(9);
  expect(h.nations[1].stock.Iron).toBe(1);
  expect(h.commerce.cargo[0].state).toBe("Delivered");
  await expect(market.getByText("Commerce inspector")).toHaveCount(0);
});

test("heritage recruitment, activation and display", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  await tabs.getByText("Game", { exact: true }).click();
  const download = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await download).path(), "utf8"));
  s.g.nations[0].known = ["T118"];
  s.g.heritage.pools[0] = { points: { Writer: 150 } };
  await game.locator("input[type=file]").setInputFiles({
    name: "collection.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await tabs.getByText("Heritage", { exact: true }).click();
  const h = game.locator(".heritage");
  await h
    .locator("article")
    .filter({ hasText: "Homer" })
    .getByText("Recruit Homer", { exact: true })
    .click();
  await h.getByText("Hall of Fame", { exact: true }).click();
  await h.getByText(/Locate \/ 2 left/).click();
  await game
    .getByRole("button", { name: /Create work.*Iliad.*Palace/ })
    .click();
  await tabs.getByText("Heritage", { exact: true }).click();
  await h.getByText("Gallery", { exact: true }).click();
  await expect(h.getByText("Iliad", { exact: true })).toBeVisible();
  await h.getByText("Museums", { exact: true }).click();
  await h.getByText("Arrange all collections").click();
  await expect(h.getByText("Iliad", { exact: true })).toBeVisible();
  await h.getByText("Tourism", { exact: true }).click();
  await expect(h.getByText("Tourism sources")).toBeVisible();
});

test("religion founding and demographic dashboard", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tabs = game.locator(".tabs");
  await tabs.getByText("Game", { exact: true }).click();
  const download = page.waitForEvent("download");
  await game.getByText("Download game").click();
  const s = JSON.parse(await readFile(await (await download).path(), "utf8"));
  const n = s.g.nations[0];
  n.known = ["R1", "R2", "R3", "T118"];
  n.cities[0].built.push("W1");
  n.points.Faith = 200;
  await game.locator("input[type=file]").setInputFiles({
    name: "founder.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(s)),
  });
  await tabs.getByText("Faith", { exact: true }).click();
  const panel = game.locator(".spirit");
  await panel.locator("summary").first().click();
  await panel.getByText("Choose / 15 Faith").first().click();
  await panel.getByText("Founding", { exact: true }).click();
  await panel.getByText("Recruit Great Prophet", { exact: true }).click();
  await panel.getByLabel("Custom religion").fill("River Lights");
  await panel.getByText("Found religion", { exact: true }).click();
  await expect(panel.locator("summary").first()).toContainText("River Lights");
  await panel.getByText("Communities", { exact: true }).click();
  await expect(panel.locator("article").first()).toContainText("Retention");
  await panel.getByText("World faiths", { exact: true }).click();
  await expect(panel).toContainText("Religious victory");
  await expect(panel).toContainText("River Lights");
});

test("set and cancel a distant destination", async ({ page }) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    canvas = game.locator(".board > canvas");
  await game.locator(".tabs").getByText("Game", { exact: true }).click();
  const wait = page.waitForEvent("download");
  await game.getByText("Download game", { exact: true }).click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8")),
    n = s.g.nations[0],
    guard = n.units[1];
  guard.mp = 1;
  // Remove river-bank discounts from both sides of the test corridor.
  for (const t of s.world.tiles) t.edges = {};
  for (const j of [guard.at + 1, guard.at + 2]) {
    Object.assign(s.world.tiles[j], {
      terrain: "Grassland",
      relief: "Flatland",
      features: [],
      edges: {},
    });
    if (!n.seen.includes(j)) n.seen.push(j);
  }
  s.id = mapId(s.world);
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "march.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  await game
    .locator(".sidebar button")
    .filter({ hasText: "Tribal Guard" })
    .click();
  const rect = (await canvas.boundingBox())!;
  await canvas.click({
    position: { x: rect.width / 2 + 152, y: rect.height / 2 },
  });
  const set = game.locator(".march-order");
  await expect(set).toContainText("ETA turn");
  await set.click();
  await expect(
    game.getByText("Change destination", { exact: true }),
  ).toBeVisible();
  const cancel = game.getByText("Cancel order", { exact: true });
  await cancel.click();
  await expect(cancel).toHaveCount(0);
});

test("resource finder cycles explored unlocked deposits and clears the highlight", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires");
  await game.locator(".tabs").getByText("Game", { exact: true }).click();
  const download = page.waitForEvent("download");
  await game.getByText("Download game", { exact: true }).click();
  const s = JSON.parse(await readFile(await (await download).path(), "utf8")),
    n = s.g.nations[0],
    at = n.cities[0].at;
  for (const t of s.world.tiles) t.resource = "";
  s.world.tiles[at].resource = "Iron";
  s.world.tiles[at + 1].resource = "Iron";
  s.world.tiles[at + 2].resource = "Wheat";
  n.seen.push(at, at + 1, at + 2);
  s.world.tiles.find((t: { id: number }) => !n.seen.includes(t.id)).resource =
    "Iron";
  n.known = ["T25"];
  s.id = mapId(s.world);
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "finder.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  const finder = game.locator(".deposit-finder");
  await finder.locator("summary").click();
  await expect(finder).not.toContainText("Wheat");
  await finder.getByRole("searchbox").fill("iro");
  await finder
    .locator(".deposit-options button")
    .filter({ hasText: "Iron" })
    .click();
  await expect(finder).toContainText("1 / 2 known");
  await finder.getByLabel("Next deposit").click();
  await expect(finder).toContainText("#" + (at + 1) + " /");
  await finder.getByLabel("Previous deposit").click();
  await expect(finder).toContainText("#" + at + " /");
  await finder.locator("summary").click();
  await expect(finder.locator("summary")).toHaveText("Resource Finder");
});

test("currency enables immediate purchases and a confirmed sale", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tab = (x: string) =>
      game.locator(".tabs").getByText(x, { exact: true }).click();
  await tab("Build");
  const monument = game
      .locator(".cards article")
      .filter({ hasText: "Monument" })
      .first(),
    buy = monument.getByRole("button", { name: /Buy .*Gold/ });
  await expect(buy).toBeDisabled();
  await expect(monument).toContainText("Requires Currency");
  await tab("Game");
  const download = page.waitForEvent("download");
  await game.getByText("Download game", { exact: true }).click();
  const s = JSON.parse(await readFile(await (await download).path(), "utf8")),
    n = s.g.nations[0];
  n.gold = 1000;
  n.known = ["T24"];
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "currency.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  await tab("Build");
  await buy.click();
  await expect(buy).toHaveCount(0);
  const sales = game.locator(".building-sales");
  await sales.locator("summary").click();
  const sell = sales.getByRole("button", { name: /Monument/ });
  page.once("dialog", (d) => d.dismiss());
  await sell.click();
  await expect(sell).toBeEnabled();
  page.once("dialog", (d) => d.accept());
  await sell.click();
  await expect(sell).toHaveCount(0);
  await expect(buy).toBeEnabled();
  await buy.click();
  await expect(sell).toBeDisabled();
  await expect(sales).toContainText("One sale per city");
});

test("exchange capitals and accept a museum counteroffer in diplomacy", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tab = (x: string) =>
      game.locator(".tabs").getByText(x, { exact: true }).click();
  const save = async () => {
    await tab("Game");
    const download = page.waitForEvent("download");
    await game.getByText("Download game", { exact: true }).click();
    return JSON.parse(await readFile(await (await download).path(), "utf8"));
  };
  const s = await save(),
    [n, o] = s.g.nations;
  firstContact(s.g, n.factionId, o.factionId, "intro");
  o.profile.behavior.trust = 100;
  o.profile.behavior.caution = 0;
  o.profile.style = "Cooperative";
  const at = o.cities[0].at,
    id = "manuscript" + at;
  n.gold = 1000;
  o.gold = 1000;
  s.g.heritage.works[id] = {
    title: "River Chronicles",
    role: "Prophet",
    creator: "Academy #" + at,
    era: 0,
    owner: 1,
    origin: 0,
    turn: 1,
    history: [],
  };
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "diplomacy.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  await tab("World");
  const panel = game.locator(".map-treaty");
  await panel.getByText("Exchange capitals", { exact: true }).click();
  await expect(panel).toContainText("charted");
  await panel
    .locator("summary")
    .filter({ hasText: "Trade Great Works" })
    .click();
  await panel
    .locator("label")
    .filter({ hasText: "River Chronicles" })
    .locator("input")
    .check();
  await panel.getByRole("button", { name: /Use counteroffer/ }).click();
  await panel.getByRole("button", { name: "Confirm trade" }).click();
  await expect(panel).toContainText("Trade completed");
  const copy = (await save()).g;
  expect(copy.nations[0].seen).toContain(at);
  expect(copy.heritage.works[id].owner).toBe(0);
  expect(copy.heritage.works[id].building).toBe("B13");
  expect(copy.nations[0].gold + copy.nations[1].gold).toBe(2000);
});

test("first spacecraft produces a terrain-only orbital chart", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tab = (x: string) =>
      game.locator(".tabs").getByText(x, { exact: true }).click();
  await tab("Game");
  const wait = page.waitForEvent("download");
  await game.getByText("Download game", { exact: true }).click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8")),
    n = s.g.nations[0],
    at = n.cities[0].at;
  n.gold = 20000;
  n.known = ["T24", "T25", "T105"];
  n.stock.Titanium = 5;
  n.stock.Silicon = 5;
  const j = at + 4;
  n.seen = n.seen.filter((i: number) => i !== j);
  s.world.tiles[j].resource = "Iron";
  s.id = mapId(s.world);
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "flight.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  await tab("Build");
  await game.getByRole("button", { name: "Units", exact: true }).click();
  const card = game
    .locator(".cards article")
    .filter({ hasText: "Cargo Spacecraft" })
    .first();
  await card.getByRole("button", { name: /Buy .*Gold/ }).click();
  await tab("World");
  await expect(game.locator(".global-history")).toContainText(
    "First spaceflight",
  );
  await expect(game.locator(".global-history")).toContainText(
    "Orbital charts active",
  );
  await tab("Map");
  const canvas = game.locator(".board > canvas"),
    rect = (await canvas.boundingBox())!;
  await canvas.click({
    position: { x: rect.width / 2 + 305, y: rect.height / 2 },
  });
  await expect(game.locator(".tile-info")).toContainText("Orbital chart");
  await expect(game.locator(".tile-info")).not.toContainText("Iron");
});

test("Machu Picchu report separates potential and active yields", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tab = (x: string) =>
      game.locator(".tabs").getByText(x, { exact: true }).click();
  await tab("Game");
  const wait = page.waitForEvent("download");
  await game.getByText("Download game", { exact: true }).click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8")),
    n = s.g.nations[0],
    at = n.cities[0].at;
  const c = n.cities[0];
  n.known.push("T35", "T24");
  c.border = 250;
  c.built.push("W14", "D3");
  c.sites.W14 = at + 2;
  c.sites.D3 = at + 1;
  for (const j of [at + 1, at + 2])
    Object.assign(s.world.tiles[j], {
      terrain: "Grassland",
      relief: j === at + 2 ? "Mountain" : "Flatland",
      features: [],
      resource: "",
      wonder: "",
    });
  s.id = mapId(s.world);
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "summit.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  await tab("Build");
  await game.getByRole("button", { name: "Wonders", exact: true }).click();
  const report = game
    .locator(".wonder-report")
    .filter({ hasText: "Machu Picchu" });
  await report.locator("summary").click();
  await expect(report.getByText("Potential", { exact: true })).toBeVisible();
  await expect(
    report.getByText("Current contribution / turn", { exact: true }),
  ).toBeVisible();
  await expect(report).toContainText(/Includes Commercial District \+\d+ Gold/);
  await expect(report).toContainText("visitors");
});

test("minimap navigates without changing zoom or selection and collapses for touch", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await page.goto("/");
    await page.locator(".game-start").click();
    const mini = page.locator(".mini-chart canvas"),
      toggle = page
        .locator(".game-mini")
        .getByRole("button", { name: "Minimap" }),
      mode = page.getByLabel("Minimap mode");
    await expect(mini).toBeVisible();
    const pin = page.locator(".mini-chart b"),
      box = page.locator(".mini-chart i").first();
    const selection = await pin.getAttribute("style"),
      zoom = (await box.boundingBox())!.width;
    for (const value of ["Exploration", "Resources", "Terrain", "Political"])
      await mode.selectOption(value);
    const rect = (await mini.boundingBox())!;
    await mini.click({
      position: { x: rect.width * 0.3, y: rect.height * 0.3 },
    });
    const first = (await box.boundingBox())!;
    await page.mouse.move(
      rect.x + rect.width * 0.3,
      rect.y + rect.height * 0.3,
    );
    await page.mouse.down();
    await page.mouse.move(
      rect.x + rect.width * 0.7,
      rect.y + rect.height * 0.6,
      { steps: 5 },
    );
    await page.mouse.up();
    await expect
      .poll(async () => (await box.boundingBox())!.x - first.x)
      .toBeGreaterThan(rect.width * 0.25);
    expect((await box.boundingBox())!.width).toBeCloseTo(zoom, 0);
    expect(await pin.getAttribute("style")).toBe(selection);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(mini).toBeHidden();
    await toggle.tap();
    await expect(mini).toBeVisible();
    const mobile = (await mini.boundingBox())!,
      buttons = (await page.locator(".magnify").boundingBox())!;
    expect(mobile.y + mobile.height).toBeLessThan(buttons.y);
    await page.touchscreen.tap(
      mobile.x + mobile.width * 0.32,
      mobile.y + mobile.height * 0.5,
    );
    await expect
      .poll(async () =>
        Math.abs(
          (await box.boundingBox())!.x +
            (await box.boundingBox())!.width / 2 -
            mobile.x -
            mobile.width * 0.32,
        ),
      )
      .toBeLessThan(4);
    await toggle.tap();
    await expect(mini).toBeHidden();
  } finally {
    await context.close();
  }
});

test("research navigation across large trees and victory continuation", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".game-start").click();
  const game = page.locator(".empires"),
    tab = (x: string) =>
      game.locator(".tabs").getByText(x, { exact: true }).click();
  await tab("Science");
  const tree = game.locator(".treeview"),
    zoom = game.locator(".tree-controls output");
  await expect(tree.locator("button")).toHaveCount(118);
  await tree.hover();
  await page.mouse.wheel(0, -120);
  await expect(zoom).not.toHaveText("90%");
  await game.getByText("Fit tree", { exact: true }).click();
  await expect
    .poll(() => tree.evaluate((el) => el.scrollWidth - el.clientWidth))
    .toBeLessThan(3);
  await game.getByText("Reset zoom").click();
  await expect(zoom).toHaveText("100%");
  await game.getByText("Current research").click();
  await expect(tree.locator(".sel")).toHaveAttribute("data-state", "Current");
  await game.getByText(/Next available/).click();
  await expect(tree.locator(".sel")).toHaveAttribute("data-state", "Available");
  await game.getByLabel("Research era").selectOption("7");
  await expect
    .poll(() => tree.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(900);
  await game.getByPlaceholder("Find an advance or unlock").fill("T118");
  await expect(tree.locator(".sel")).toHaveAttribute("data-tech", "T118");
  await tab("Culture");
  await game.getByLabel("Show future").check();
  await expect(tree.locator("button")).toHaveCount(58);
  await page.setViewportSize({ width: 390, height: 844 });
  await tree.scrollIntoViewIfNeeded();
  const rect = (await tree.boundingBox())!,
    x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2;
  const touch = await page.context().newCDPSession(page);
  await touch.send("Emulation.setTouchEmulationEnabled", {
    enabled: true,
    maxTouchPoints: 2,
  });
  const points = (d: number) => [
    { x: x - d, y, id: 1 },
    { x: x + d, y, id: 2 },
  ];
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: points(25),
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: points(65),
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(zoom).not.toHaveText("90%");
  await page.setViewportSize({ width: 1280, height: 820 });
  await tab("Game");
  const wait = page.waitForEvent("download");
  await game.getByText("Download game", { exact: true }).click();
  const s = JSON.parse(await readFile(await (await wait).path(), "utf8"));
  s.g.winner = s.g.nations[0].name + " \u00b7 Military";
  s.g.turn = 116;
  delete s.g.result;
  await game
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "win.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(s)),
    });
  const recap = game.locator(".victory-report");
  await expect(recap).toContainText("TURN 115");
  await recap.getByText("Continue Playing").click();
  await expect(recap).toBeHidden();
  await expect(game.getByText(/Turn 116/).first()).toBeEnabled();
  await game.getByText("Victory recap", { exact: true }).click();
  await expect(recap).toContainText("Military");
});
