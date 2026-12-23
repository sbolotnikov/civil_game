import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { paintSvg } from "./accent";
import matrix from "../../public/assets/architecture.json";

it("replaces only marked artwork accents when explicitly provided", () => {
  const svg =
    '<svg fill="#5D8584" stroke="#5d8584"><path fill="#309589"/></svg>';
  for (const path of [
    "/assets/cities/example.svg",
    "/assets/districts/example.svg",
    "/game/Unit/Unit_pack/example.svg",
    "/game/city.svg",
    "/game/District/D1.svg",
  ]) {
    expect(paintSvg(svg, "#ab00fe", path)).toBe(
      svg.replaceAll(/#5d8584/gi, "#ab00fe"),
    );
  }
  expect(paintSvg(svg, "#ab00fe", "/assets/buildings/example.svg")).toBe(svg);
});

it("paints the current city and district matrix for different civilizations", () => {
  const paths = Object.values(matrix.entries).filter((x) =>
    /^\/assets\/(cities|districts)\//.test(x),
  );
  expect(paths.length).toBe(264);
  const missed = [];
  for (const url of [
    ...paths,
    "/game/city.svg",
    ...Array.from(
      { length: 21 },
      (_, i) => "/game/District/D" + (i + 1) + ".svg",
    ),
  ]) {
    const svg = readFileSync("public" + url, "utf8");
    if (
      !paintSvg(svg, "#aa12ef", url).includes("#aa12ef") ||
      !paintSvg(svg, "#33ee45", url).includes("#33ee45")
    )
      missed.push(url);
  }
  expect(missed).toEqual([]);
});
