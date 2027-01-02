import { field } from "./heritage";
import { extract, reserves, extractionAccess } from "./economy";
import { compatible, commodity } from "../engine/commodities";
import { capacityFor } from "./ledger";
import { spendCharge, discovered } from "./progression";
import { standard, type Book } from "./rules";
import { World, water } from "../engine/model";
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
        !!commodity(key) &&
          extractionAccess(w, g, n, u.at, true) &&
          (u.id === "U1" || commodity(key)?.name === "Fish") &&
          (!g.deposits[u.at] || compatible(key, g.tiles[u.at], water(t))) &&
          g.deposits[u.at]?.turn !== g.turn &&
          (n.stock[commodity(key)!.name] || 0) < capacityFor(g, key) &&
          (reserves(w, g, b, u.at).left > 0 || !g.economy.depletion),
        () => extract(w, g, b, n, u.at, true),
      );
    case "U9":
      return action("dig", u.charges > 0 && field(w, g, n, u.at), () => {
        if (!field(w, g, n, u.at, false, true)) return;
        spendCharge(n, u);
        n.points.Culture = (n.points.Culture || 0) + 40;
      });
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
        field(w, g, n, u.at, true),
        () => field(w, g, n, u.at, true, true),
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
