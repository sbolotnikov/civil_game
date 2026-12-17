import { spendCharge, discovered } from "./progression";
import { standard, type Book } from "./rules";
import { World, forest, water } from "../engine/model";
import { getHexDistance } from "../engine/hex";
import { Game, Nation, Unit } from "./engine";
import { say } from "./text";
export function order(
  w: World,
  g: Game,
  n: Nation,
  u: Unit,
  b: Book = standard,
) {
  const t = w.tiles[u.at],
    key = discovered(b, n, t.resource) ? t.resource : "";
  function action(
    label: Parameters<typeof say>[0],
    enabled: boolean,
    apply: () => void,
    retire = false,
  ) {
    const ready = enabled && u.mp > 0 && !g.winner;
    return {
      label: say(label),
      ready,
      run() {
        if (!ready) return;
        apply();
        u.mp = 0;
        if (retire) n.units.splice(n.units.indexOf(u), 1);
      },
    };
  }
  switch (u.id) {
    case "U1":
    case "U49":
      return action(
        u.id === "U1" ? "gatherAction" : "harvest",
        u.id === "U1" ? !!key : key === "Fish",
        () => (n.stock[key] = (n.stock[key] || 0) + 1),
      );
    case "U9":
      return action(
        "dig",
        u.charges > 0 && /Site|Ruins|Shipwreck|Fossil|Settlement/.test(key),
        () => {
          spendCharge(n, u);
          n.points.Culture = (n.points.Culture || 0) + 40;
        },
      );
    case "U10":
      return action(
        "envoy",
        g.nations.some(
          (o, i) =>
            o !== n &&
            !n.war.includes(i) &&
            o.cities.some((c) => getHexDistance(w, t, w.tiles[c.at]) <= 1),
        ),
        () => (n.influence += 5),
      );
    case "U11":
      return action(
        "park",
        !!t.wonder || forest(t),
        () => (n.tourism += 75),
        true,
      );
    case "U12":
      return action(
        "restore",
        !water(t) && n.pollution > 0,
        () => (n.pollution = Math.max(0, n.pollution - 10)),
      );
    case "U14":
      return action(
        "settleSpace",
        n.known.includes("T112"),
        () => (n.points.Science = (n.points.Science || 0) + 500),
        true,
      );
    case "U51":
    case "U57":
      return action("tradeAction", t.terrain === "Coast", () => (n.gold += 10));
  }
}
