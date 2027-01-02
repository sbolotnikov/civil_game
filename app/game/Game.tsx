import {
  crewRule,
  workCost,
  advanced as engineeringProject,
} from "./construction";
import { AviationPanel } from "./AviationPanel";
import {
  airlift,
  mission,
  returnBase,
  landings,
  liftOptions,
} from "./aviation";
import { mountainEngineer, climbCost } from "./mountainAccess";
import { observeOrders } from "./motion";
import { VictoryReport } from "./VictoryReport";
import { WonderReport } from "./WonderReport";
import { atlas, milestones, voyageHint } from "./voyages";
import { purchase, quote, faithPermit, sell, sale, funds } from "./treasury";
import { retirementLock } from "./progression";
import { Finder, surveyDeposits } from "./Finder";
import { Captives } from "./CaptivesPanel";
import { personName } from "./heritage";
import { PersonOrders } from "./HeritagePanel";
import { Headquarters } from "./FormationPanel";

import { branch, difficult } from "./cavalry";
import { movement } from "./tactics";
import { travelCost } from "./routes";
import { weapons, battery } from "./tactical";
import { refit } from "./engine";
import { WorshipPanel } from "./WorshipPanel";
import { watchReligion } from "./worship";
import { Caravans } from "./TradePanel";
import { merchant } from "./tradeJourneys";
import { RecoveryPanel, UnitDamage } from "./RecoveryPanel";
import damageText from "../../public/locales/en/damage.json";
import { StaffMap } from "./StaffMap";
import { setWorker } from "./citizens";
import { GameIcon } from "./GameIcon";
import { ArchitectureGallery } from "./ArchitectureGallery";
import { SpiritualLife } from "./ReligionPanel";
import { reconcile } from "./heritage";
import { Heritage } from "./HeritagePanel";
import { Cities } from "./Cities";
import cityWords from "../../public/locales/en/cities.json";
import { FaithShare, Spread, followers } from "./Spread";
import F from "../../public/locales/en/spread.json";
import { Resources } from "./Resources";
import { canonical } from "../engine/commodities";
import { useLayers } from "./Layers";
import { spoils } from "./rewards";
import layerText from "../../public/locales/en/layers.json";
import { labelText } from "./text";
import { AppPanel } from "../pwa";
import { guide, say as tr } from "./text";
import { fabrication, recipe, materials, missing } from "./market";
import { Communities } from "./Frontier";
import { refreshLanes } from "./freight";
import { Diplomacy } from "./Embassy";
import { known as hasContact } from "./diplomacy";
import { build as executeBuild, previewBuild, workSite } from "./planner";
import { discover } from "./contacts";
import { Strategy } from "./Strategy";
import S from "../../public/locales/en/strategy.json";
import { classGuide, fires, line, restricted } from "./classes";
import names from "../../public/locales/en/classes.json";
import { restoreRoster } from "./rules";
import { allowance } from "./tactics";
import {
  condemn,
  condemnTarget,
  preview,
  military,
  pursuit,
  openStep,
} from "./battle";

import { order } from "./orders";
import cfg from "../../public/rules/cities.json";
import L from "../../public/locales/en/city.json";
import { Ladder } from "./Ladder";
import { CombatReport } from "./CombatReport";
import { level, promote, describe, terrain, percent } from "./tactics";
import combat from "../../public/rules/combat.json";
import { fight, posture } from "./battle";
import { alpineSites, alpineBuild, tunnelSites, tunnel } from "./tunnels";
import { reachable, itinerary, march, planRoute, issueMarch } from "./reach";
import { useState, useEffect, useMemo, useRef } from "react";
import Dexie, { Table } from "dexie";
import { World, water, peak } from "../engine/model";
import { FaithOrders, DebatePanel } from "./FaithOrders";
import { contest, debate, path, roleNote } from "./faith";
import { rim } from "./Colors";
import R from "../../public/locales/en/faithUnits.json";
import {
  Book,
  Rules,
  Def,
  standard,
  stats,
  tracks,
  plan as researchPlan,
  missingGoals,
} from "./rules";
import {
  Game,
  income,
  move,
  found,
  slots,
  price,
  reason,
  replacement,
  capacity,
  districtCount,
  choices,
  issue,
  recovery,
  contract,
  requirement,
  growth,
  era,
} from "./engine";
import { turn, simulate } from "./turn";
import { start as baseGame } from "./engine";
import { campaignStart as start } from "./communities";
import { Setup, Overview } from "./Profiles";
import { Board, icon } from "./Map";
import P from "../../public/locales/en/progression.json";
import {
  exploredWorld,
  discovered,
  closest,
  retire,
  successor,
  updatePolicies,
} from "./progression";
import { TileInfo, tileSite } from "./TileInfo";
import { Codex, Card, clean, download } from "./Codex";
import "./game.css";
import { readGame, upgradeGame } from "./save";
import {
  findMap,
  mapId,
  identity,
  embeddedWorld,
  compatibleGrid,
} from "./recovery";
import { worlds, snapshots } from "../storage";
type Session = { id: string; g: Game; r: Rules };
const db = new Dexie("EmpiresV1");
db.version(1).stores({ sessions: "id" });
function restoreRules(input: Rules) {
  const rules = restoreRoster(input);
  if (rules.balance.eras.some((x) => /[\u0400-\u04ff]/.test(x))) {
    rules.balance.eras = standard.balance.eras.slice();
    for (const d of rules.items) {
      const stock = standard.by[d.id];
      if (!stock) continue;
      if (/[\u0400-\u04ff]/.test(d.info)) d.info = stock.info;
      if (d.boost && /[\u0400-\u04ff]/.test(d.boost)) d.boost = stock.boost;
    }
  }
  return rules;
}
const saves = db.table("sessions") as Table<Session, string>;
async function* savedMaps() {
  for (const table of [worlds, snapshots]) {
    for (const id of await table.orderBy("updated").reverse().primaryKeys()) {
      const record = await table.get(id);
      if (record) yield record.w;
    }
  }
}
function LoadCampaign({
  w,
  onRestore,
}: {
  w: World;
  onRestore: (w: World, g: Game, b: Book) => Promise<void>;
}) {
  const [pending, hold] = useState<Session>(),
    [sessions, list] = useState<Session[]>([]),
    [candidate, offer] = useState<World>(),
    [message, report] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    saves
      .toArray()
      .then((rows) =>
        list(
          rows
            .filter((x) => !x.id.startsWith("backup/") && x.id !== mapId(w))
            .sort((a, b) => b.g.turn - a.g.turn),
        ),
      )
      .catch(() => report("Could not list local saves."));
  }, [w]);
  async function restore(
    a: Session & { world?: World },
    manual?: unknown,
    alternate?: World,
  ) {
    wait(true);
    report("Checking the campaign and matching its map…");
    try {
      const spec = identity(a.id);
      const b = restoreRules(a.r);
      const map =
        alternate ??
        (manual
          ? embeddedWorld(manual, a.id)
          : await findMap(
              a.id,
              w,
              a.world,
              savedMaps(),
              localStorage.getItem("preset") || undefined,
            ));
      if (!map) {
        hold(a);
        let similar = compatibleGrid(w, a.id) ? w : undefined;
        if (!similar)
          for await (const saved of savedMaps())
            if (compatibleGrid(saved, a.id)) {
              similar = saved;
              break;
            }
        offer(similar);
        report(
          "This older save needs map " +
            spec.seed +
            " (" +
            spec.width +
            " × " +
            spec.height +
            "). No exact match was found here. Try loading the save in the original browser and port, or choose its exported World JSON below.",
        );
        return;
      }
      const g = upgradeGame(readGame(a.g, map, b));
      if (alternate) {
        const blocked = g.nations
          .flatMap((o) => o.cities)
          .filter((c) => water(map.tiles[c.at]) || peak(map.tiles[c.at]));
        if (blocked.length)
          throw Error(
            "This map would place cities on water or mountains. Choose the original map.",
          );
        if (
          !confirm(
            "Recover turn " +
              g.turn +
              " on " +
              map.name +
              "? The seed and grid match, but terrain, resources or improvements may differ. The existing game on this map will be backed up.",
          )
        )
          return;
      }
      await onRestore(map, g, b);
      hold(undefined);
      report("");
    } catch (e) {
      report(
        e instanceof Error
          ? e.message.slice(0, 350)
          : "Could not load this game.",
      );
    } finally {
      wait(false);
    }
  }
  async function read(file: File, manual = false) {
    wait(true);
    try {
      const text = file.name.endsWith(".gz")
        ? await new Response(
            file.stream().pipeThrough(new DecompressionStream("gzip")),
          ).text()
        : await file.text();
      const data = JSON.parse(text);
      if (manual && pending) await restore(pending, data);
      else {
        hold(undefined);
        await restore(data);
      }
    } catch {
      report("Choose a valid Empires game or World JSON file.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <label>
        {labelText("Load game")}
        <input
          hidden
          type="file"
          disabled={busy}
          accept=".json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void read(file);
          }}
        />
      </label>
      <button
        disabled={busy}
        onClick={async () => {
          const a = await saves.get("backup/" + mapId(w));
          if (a) await restore({ ...a, id: mapId(w) });
          else report("No pre-import backup for this map yet.");
        }}
      >
        Restore previous game
      </button>
      {!!sessions.length && (
        <details>
          <summary>Recover local games ({sessions.length})</summary>
          {sessions.map((s) => (
            <button
              disabled={busy}
              key={s.id}
              onClick={() => {
                hold(undefined);
                void restore(s);
              }}
            >
              Turn {s.g.turn} · {s.g.nations[0]?.cities[0]?.name} ·{" "}
              {s.id.split("/")[0]}
            </button>
          ))}
        </details>
      )}
      {message && <p role="status">{message}</p>}
      {pending && candidate && (
        <button
          disabled={busy}
          onClick={() => restore(pending, undefined, candidate)}
        >
          Recover turn {pending.g.turn} on similar map · {candidate.name}
        </button>
      )}
      {pending && (
        <label>
          Choose matching World JSON
          <input
            hidden
            type="file"
            accept=".json,.gz"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void read(file, true);
            }}
          />
        </label>
      )}
    </>
  );
}
const tabs = [
  "Map",
  "Build",
  "Tech",
  "Civic",
  "Religion",
  "Cities",
  "Heritage",
  "Empire",
  "World",
  "Trade",
  "Resources",
  "Architecture",
  "Atlas",
  "Balance",
  "Simulate",
  "Game",
];
const titles = [
  labelText("Map"),
  labelText("Build"),
  labelText("Science"),
  labelText("Culture"),
  labelText("Faith"),
  cityWords.title,
  "Heritage",
  labelText("Empire"),
  labelText("World"),
  "Trade",
  labelText("Resources"),
  "Architecture",
  labelText("Atlas"),
  labelText("Balance"),
  labelText("Simulate"),
  labelText("Game"),
];
const labels = [
  labelText("Food"),
  labelText("Production"),
  labelText("Gold"),
  labelText("Science"),
  labelText("Culture"),
  labelText("Faith"),
  labelText("Housing"),
  labelText("Health"),
  labelText("Happiness"),
  labelText("Energy"),
  labelText("Pollution"),
  labelText("Influence"),
  labelText("Logistics"),
  labelText("Tourism"),
  labelText("Stability"),
];
const art = ["leaf", "gear", "gold", "atom", "book", "faith"];
const fmt = (v: number) => Number(v.toFixed(1));
export function Campaign({
  setup = false,
  w,
  close,
  switchWorld,
}: {
  setup?: boolean;
  w: World;
  close: () => void;
  switchWorld: (w: World) => void;
}) {
  const [custom, showSetup] = useState(setup),
    [speed, pace] = useState("Standard"),
    [replace, existing] = useState(false);
  const [session, set] = useState<{ g: Game; b: Book; id: string }>(),
    [error, warn] = useState("");
  useEffect(() => {
    let alive = true;
    function stop(e: KeyboardEvent) {
      e.stopPropagation();
    }
    window.addEventListener("keydown", stop, true);
    const id = mapId(w);
    saves
      .get(id)
      .then((s) => {
        const b = s ? restoreRules(s.r) : standard;
        if (alive) existing(!!s);
        if (alive)
          set({
            id,
            b,
            g: s
              ? upgradeGame(readGame(s.g, w, b))
              : setup
                ? baseGame(w, b)
                : start(w, b),
          });
      })
      .catch((e) => warn(String(e)));
    return () => {
      alive = false;
      window.removeEventListener("keydown", stop, true);
    };
  }, [w]);
  return (
    <div className="empires">
      {session && custom ? (
        <div className="newCampaign">
          <div className="lineup">
            <button onClick={close}>Back</button>
            <h2>New game</h2>
            <label>
              Game speed{" "}
              <select value={speed} onChange={(e) => pace(e.target.value)}>
                {Object.keys(session.b.balance.speeds).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
          <Setup
            fresh
            replace={replace}
            w={w}
            g={session.g}
            b={session.b}
            speed={speed}
            reset={(g) => {
              set({ ...session, g });
              showSetup(false);
            }}
          />
        </div>
      ) : session ? (
        <Match {...session} w={w} close={close} switchWorld={switchWorld} />
      ) : (
        <div>
          {error || "Loading empires…"}
          <button onClick={close}>{labelText("Back")}</button>
        </div>
      )}
    </div>
  );
}
function Match({
  switchWorld,
  g: initial,
  b: rules,
  id,
  w,
  close,
}: {
  switchWorld: (w: World) => void;
  g: Game;
  b: Book;
  id: string;
  w: World;
  close: () => void;
}) {
  const turnDialog = useRef<HTMLDialogElement>(null);
  const reportDialog = useRef<HTMLDialogElement>(null);
  type Task = import("./engine").Unit | import("./engine").City;
  const [skipped, skip] = useState<Task[]>([]);
  const [review, reviewing] = useState(false);
  const [current, mark] = useState<Task>();
  const [g, set] = useState(() => {
      const next = structuredClone(initial);
      for (const nation of next.nations) {
        const order: string[] = [];
        for (const id of nation.queue)
          if (rules.by[id] && !rules.by[id].disabled)
            researchPlan(rules, id, nation.known, order);
        nation.queue = order;
        updatePolicies(rules, nation);
        nation.units = nation.units.filter(
          (x) => !rules.by[x.id]?.charges || x.charges > 0,
        );
      }
      return next;
    }),
    [b, book] = useState(rules),
    [tab, open] = useState("Map"),
    [worksView, showWorks] = useState(false),
    [ci, city] = useState(0),
    [ui, pick] = useState(-1),
    [placing, place] = useState<{ d: Def; j: number }>(),
    [details, showTile] = useState(false),
    [target, aim] = useState(initial.nations[0].cities[0]?.at ?? 0),
    [focus, center] = useState([target]),
    [msg, say] = useState(""),
    [speed, pace] = useState(g.speed),
    [scale, size] = useState(1),
    [reward, notifyReward] = useState(""),
    [kind, group] = useState("Building"),
    [q, search] = useState(""),
    [metric, inspect] = useState(""),
    [report, show] = useState<ReturnType<typeof simulate>>(),
    [count, length] = useState(250),
    [future, showFuture] = useState(false),
    [saved, status] = useState("");
  useEffect(() => {
    status("…");
    saves
      .put({ id, g, r: clean(b) })
      .then(() => status("✓"))
      .catch(() => status(labelText("Save failed")));
  }, [g, b, id]);
  const { layers, update } = useLayers(),
    faithMap = layers.faith;
  function viewFaith(faith: boolean) {
    update({ ...layers, faith });
  }
  const n = g.nations[0],
    c = n.cities[ci] || n.cities[0],
    u = n.units[ui],
    visibleWorld = useMemo(
      () => exploredWorld(w, b, n),
      [w, b, n.known.join(",")],
    ),
    t = visibleWorld.tiles[target],
    nearest = u && !u.person ? closest(w, n, u) : undefined,
    canJoin = nearest && income(w, g, b, n, nearest).y.Housing > nearest.pop;
  const futureSwitch = (
    <label>
      <input
        type="checkbox"
        checked={future}
        onChange={(e) => showFuture(e.target.checked)}
      />{" "}
      {P.future}
    </label>
  );
  function dismiss(join: boolean) {
    if (!u || g.winner || retirementLock(u, b.by[u.id]) || (join && !canJoin))
      return;
    const text =
      b.by[u.id].name +
      " / " +
      (join
        ? P.join + " " + nearest!.name + " (" + P.citizen + ")"
        : P.disband + " / No refund. Active orders will be cancelled.");
    const warning =
      !join &&
      military(b.by[u.id]) &&
      n.units.some((x) => x.at === u.at && x.id === "U91") &&
      !n.units.some((x) => x !== u && x.at === u.at && military(b.by[x.id]))
        ? " This leaves a General unguarded."
        : "";
    if (!confirm(text + warning + "\n" + P.irreversible)) return;
    play((v) => {
      const a = v.nations[0];
      retire(
        v,
        a,
        a.units[ui],
        b.by[u.id],
        join ? a.cities[n.cities.indexOf(nearest!)] : undefined,
      );
    });
    pick(-1);
    showTile(false);
  }
  const tiles = useMemo(
    () => reachable(w, g, b, tab === "Map" && !u?.caravan ? u : undefined),
    [w, g, b, u, tab],
  );
  const ongoing = useMemo(
    () =>
      tab === "Map" && u?.journey
        ? planRoute(w, g, b, n, u, u.journey.to)
        : undefined,
    [w, g, b, u, tab],
  );
  const route = useMemo(
    () =>
      tab === "Map" &&
      details &&
      u &&
      !u.caravan &&
      target !== u.at &&
      !tiles.has(target)
        ? target === u.journey?.to
          ? ongoing
          : planRoute(w, g, b, n, u, target)
        : undefined,
    [tab, details, w, g, b, u, target, tiles, ongoing],
  );
  const movePath = useMemo(
    () =>
      details
        ? (route?.path ?? itinerary(tiles, target))
        : (ongoing?.path ?? []),
    [details, route, tiles, target, ongoing],
  );
  function sendTo(j: number) {
    if (!u) return;
    act((a, c, v) => {
      const mover = a.units[ui];
      if (issueMarch(w, v, b, a, mover, j)) {
        jump(mover.at);
        say(mover.journey ? "Heading to #" + j : "Arrived at #" + j);
      } else say(planRoute(w, v, b, a, mover, j).reason);
    });
  }
  const units = n.units.filter(
    (x) =>
      !x.caravan &&
      (!x.journey || !!x.journey.paused) &&
      x.mp > 0 &&
      x.stance === "ready" &&
      !skipped.includes(x),
  );
  const cities = n.cities.filter(
    (x) => !x.queue.length && !x.repair && !skipped.includes(x),
  );
  const tasks: Task[] = [...units, ...cities];
  const previous = useRef({ turn: g.turn, count: tasks.length });
  useEffect(() => {
    const last = previous.current;
    previous.current = { turn: g.turn, count: tasks.length };
    if (g.winner || !c || placing) return;
    if (!tasks.length) {
      if (review || (last.turn === g.turn && last.count > 0)) {
        reviewing(false);
        mark(undefined);
        turnDialog.current?.showModal();
      }
      return;
    }
    if (!review || (current && tasks.includes(current))) return;
    const next = tasks[0];
    mark(next);
    if ("mp" in next) {
      pick(n.units.indexOf(next));
      jump(next.at);
    } else {
      city(n.cities.indexOf(next));
      pick(-1);
      group("Building");
      go("Build");
    }
  }, [g, review, skipped, placing, current]);
  const journal = useMemo(() => {
    const hidden = g.nations
      .filter((o) => !hasContact(g, n.factionId, o.factionId))
      .flatMap((o) => [o.name, o.religion, ...o.cities.map((c) => c.name)])
      .filter(Boolean);
    return hidden.length
      ? g.log.map((line) =>
          hidden.some((k) => line.includes(k))
            ? labelText("Unknown faction")
            : line,
        )
      : g.log;
  }, [g, n]);
  const recap = g.recap;
  const entries = recap
    ? journal
        .slice(recap.start, recap.end)
        .map((line, i) => ({ line, d: b.by[recap.completed[recap.start + i]] }))
    : [];
  const completed = entries.filter((x) => x.d);
  function play(fn: (v: Game) => void) {
    // Clone together so a removed unit cannot pass its skipped order to another.
    const { v, held, task } = structuredClone({
      v: g,
      held: skipped,
      task: current,
    });
    say("");
    const active = v.nations[0].units[ui];
    const recordMotion = observeOrders(v);
    try {
      fn(v);
      if (g.turn === v.turn && !g.winner && !v.winner) watchReligion(g, b)(v);
      reconcile(v);
      if (g.turn === v.turn && !g.winner) {
        discover(w, v, b);
        refreshLanes(w, v, b);
      }
    } catch (error) {
      say(
        "Action stopped. " +
          (error instanceof Error ? error.message : "Game state unchanged."),
      );
      return;
    }
    recordMotion();
    skip(v.turn === g.turn ? held : []);
    mark(v.turn === g.turn ? task : undefined);
    if (v.turn !== g.turn) reviewing(false);
    if (active && !v.nations[0].units.includes(active)) pick(-1);
    const news = v.log
      .slice(g.log.length)
      .filter((line) => line.startsWith("World history /"));
    if (news.length) say(news.join(" | "));
    set(v);
  }
  function reset(v: Game) {
    previous.current = { turn: v.turn, count: 0 };
    reviewing(false);
    skip([]);
    mark(undefined);
    notifyReward("");
    search("");
    showTile(false);
    set(v);
    city(0);
    pick(-1);
    const j = v.nations[0].cities[0]?.at ?? 0;
    aim(j);
    center([j]);
    open("Map");
    say("");
  }
  function save(r: Book) {
    if (
      !r.balance.speeds[g.speed] ||
      b.items.some((a) => !r.by[a.id] || r.by[a.id].kind !== a.kind)
    )
      throw Error("Keep the original ID and types of the active ruleset");
    book(r);
  }
  function go(k: string) {
    if (k !== "Map") showTile(false);
    if (k !== tab) showFuture(false);
    if (k === "Build") search("");
    open(k);
    inspect("");
    say("");
  }
  function toggleFaith() {
    viewFaith(!faithMap);
  }
  function jump(j: number) {
    showTile(false);
    center([j]);
    aim(j);
    go("Map");
  }
  const [resource, chooseResource] = useState("");
  const deposits = useMemo(() => surveyDeposits(w, g, b), [w, g, b]);
  const landing = useMemo(
    () => (u?.flight && tab === "Map" ? landings(w, g, b, n, u, tiles) : []),
    [w, g, b, n, u, tiles, tab],
  );
  const lift = useMemo(
    () => (u && !u.flight ? liftOptions(w, g, b, n, u) : undefined),
    [w, g, b, n, u],
  );
  const highlights = useMemo(
    () =>
      new Set([
        ...(deposits.get(resource)?.map((x) => x.j) ?? []),
        ...landing.map((x) => x.at),
        ...(lift?.options.filter((x) => !x.reason).map((x) => x.y.at) ?? []),
      ]),
    [deposits, resource, landing, lift],
  );
  const accounts = useMemo(
    () => n.cities.map((o) => income(w, g, b, n, o)),
    [w, g, b, n],
  );
  if (!c)
    return (
      <div>
        <VictoryReport g={g} play={play} />
        <h2>{labelText("Capital lost")}</h2>
        <button onClick={() => reset(start(w, b, g.speed))}>
          {labelText("New game")}
        </button>
        <button onClick={close}>{labelText("Editor")}</button>
      </div>
    );
  const { y, worked, land, sources, tags } = accounts[ci] || accounts[0],
    all = accounts.map((a) => a.y),
    total = (k: string) => all.reduce((v, a) => v + a[k], 0);
  function act(
    fn: (
      n: (typeof g.nations)[number],
      c: (typeof g.nations)[number]["cities"][number],
      v: Game,
    ) => void,
  ) {
    play((v) => {
      const a = v.nations[0];
      fn(a, a.cities[ci] || a.cities[0], v);
    });
  }
  function captured(a: typeof n) {
    const s = a.cities.at(-1)!;
    city(a.cities.length - 1);
    notifyReward(s.name + " / " + s.history.at(-1));
  }
  const heretic = u && condemnTarget(g, b, n, u),
    special = u && order(w, g, n, u, b),
    challenge = u && debate(w, g, b, n, u, target),
    battle = u && preview(w, g, b, n, u, target);
  function select(j: number, execute = false) {
    aim(j);
    say("");
    if (!u || u.at === j) {
      pick(-1);
      showTile(true);
      const site = tileSite(g, j);
      if (site?.owner === n) city(n.cities.indexOf(site.city));
      return;
    }
    if (!execute) {
      showTile(!preview(w, g, b, n, u, j) && !debate(w, g, b, n, u, j));
      return;
    }
    showTile(false);
    if (preview(w, g, b, n, u, j) || debate(w, g, b, n, u, j)) return;
    if (u && u.at !== j) {
      act((a, c, v) => {
        if (!a.units[ui].mp) {
          say(
            "No movement remaining. Wait for the next turn or set a destination.",
          );
          return;
        }
        if (march(w, v, b, a.units[ui], itinerary(tiles, j))) {
          aim(j);
          if (j !== target && tiles.get(j)?.from !== u.at) center([j]);
        } else
          say(
            b.by[u.id].domain === "Faith"
              ? v.nations.some(
                  (o) =>
                    o !== a &&
                    o.units.some(
                      (x) => x.at === j && b.by[x.id].domain === "Faith",
                    ),
                )
                ? R.blocked
                : tr("blocked")
              : v.nations.some(
                    (o, k) =>
                      k > 0 &&
                      !a.war.includes(k) &&
                      (o.units.some(
                        (x) => x.at === j && b.by[x.id].domain !== "Faith",
                      ) ||
                        o.cities.some((x) => x.at === j)),
                  )
                ? tr("peace")
                : tr("blocked"),
          );
      });
      return;
    }
  }
  const list = (k: string) =>
    b.items.filter(
      (d) =>
        (k === "Clergy" ? d.domain === "Faith" : d.kind === k) && !d.disabled,
    );
  const available = (d: Def) => d.requires.every((i) => n.known.includes(i));
  const shown = (d: Def) =>
    !(d.kind === "Wonder" && c.built.includes(d.id)) &&
    !/^U(22|9[1-9])$/.test(d.id) &&
    !replacement(w, g, b, n, c, d) &&
    (future ||
      (d.era <= era(b, n) &&
        d.requires.every((i) => n.known.includes(i) || c.built.includes(i))));
  function policy(i: string) {
    if (successor(b, n, i)) return;
    const cards = n.cards.includes(i)
      ? n.cards.filter((x) => x !== i)
      : [...n.cards, i];
    if (slots(b, n, cards)[5] < 0) {
      say(labelText("No free slot"));
      return;
    }
    act((a) => (a.cards = cards));
  }
  const cost = (d: Def) => price(w, g, b, n, d);
  function plan(d: Def) {
    const j = choices(w, g, c, d, b)[0]?.j;
    if (j != null) {
      center([c.at]);
      place({ d, j });
    }
  }
  const constructionSite =
    u && crewRule(u.id) ? workSite(w, g, n, u.at) : undefined;
  if (placing) {
    const { d, j } = placing,
      sites = choices(w, g, c, d, b),
      problem = issue(w, g, c, d, j, undefined, b),
      selected = sites.find((x) => x.j === j);
    return (
      <div className="field" style={{ height: "100%" }}>
        <Board
          w={visibleWorld}
          b={b}
          g={g}
          inspect={() => {}}
          sites={sites.map((x) => x.j)}
          target={j}
          select={(j) => place({ ...placing, j })}
          focus={focus}
        />
        <section className="sidebar">
          <h2>
            <GameIcon alt="" src={icon(d)} />
            {d.name}
          </h2>
          <b>
            {c.name} / {L.place}
          </b>
          <p>
            {requirement(d)} {L.rank}
          </p>
          <div className="unit-guide">
            <b>
              {L.tile} #{j} {n.seen.includes(j) && w.tiles[j].terrain}
            </b>
            <p>{problem || L.score + " +" + selected?.score}</p>
            <button
              className="primary"
              disabled={!!problem}
              onClick={() => {
                act((a, s) => {
                  s.plans[d.id] = j;
                  s.queue.push(d.id);
                });
                place(undefined);
                pick(-1);
                jump(j);
              }}
            >
              {L.confirm}
            </button>
            <button onClick={() => place(undefined)}>{L.cancel}</button>
          </div>
          {sites.slice(0, 3).map(({ j: i, score }, k) => (
            <button
              key={i}
              className="project"
              onClick={() => {
                place({ ...placing, j: i });
                center([i]);
              }}
            >
              {k + 1}. {w.tiles[i].terrain} #{i} / +{score}
            </button>
          ))}
          <small>{L.hint}</small>
        </section>
      </div>
    );
  }
  const project = b.by[c.queue[0]];
  const rates = ["Science", "Culture", "Faith"];
  const needed = missingGoals(b, n).filter(
    (k) => k !== "Religion" || g.spirit.rules.mode !== "Disabled",
  );
  return (
    <div
      className="play"
      style={
        {
          fontSize: 14 * scale,
          "--unit-rim": g.diplomacy.factions[n.factionId].color,
        } as React.CSSProperties
      }
    >
      <div className="crown">
        <button onClick={close}>{labelText("← Editor")}</button>
        <strong>{labelText("EMPIRES")}</strong>
        {stats.slice(0, 6).map((k, i) => (
          <button
            key={k}
            title={labels[i]}
            onClick={() => {
              go("Income");
              inspect(k);
            }}
          >
            <img alt="" src={"/game/" + art[i] + ".svg"} />
            {k === "Gold" ? fmt(n.gold) + " · " : ""}
            {total(k) >= 0 ? "+" : ""}
            {fmt(total(k))}
          </button>
        ))}
        <button
          className="primary"
          disabled={!!g.winner}
          aria-haspopup="dialog"
          onClick={() => turnDialog.current?.showModal()}
        >
          {labelText("Turn")} {g.turn} →
        </button>
      </div>
      <dialog
        className="turn-confirm"
        ref={turnDialog}
        aria-labelledby="turn-question"
      >
        <h2 id="turn-question">
          {needed.length
            ? tr("chooseGoals")
            : tr("endQuestion", { turn: g.turn })}
        </h2>
        {needed.length > 0 ? (
          <section className="required-goals">
            <p>{tr("goalNote")}</p>
            {needed.map((k) => {
              const i = tracks.indexOf(k);
              return (
                <button
                  key={k}
                  onClick={() => {
                    turnDialog.current?.close();
                    go(k);
                  }}
                >
                  <img alt="" src={"/game/" + art[i + 3] + ".svg"} />
                  {titles[i + 2]} →
                </button>
              );
            })}
          </section>
        ) : (
          <>
            {!!tasks.length && (
              <p>
                {tr("pendingOrders", {
                  units: units.length,
                  cities: cities.length,
                })}
              </p>
            )}
            <p>{tr("endNote", { next: g.turn + 1 })}</p>
          </>
        )}
        <div>
          <button onClick={() => turnDialog.current?.close()}>
            {tr("cancel")}
          </button>
          {!needed.length && (
            <button
              className="primary"
              onClick={() => {
                if (!turnDialog.current?.open || g.winner || needed.length)
                  return;
                if (
                  g.diplomacy.office.settings.pause &&
                  g.diplomacy.intentions.some(
                    (p) =>
                      p.target === n.factionId &&
                      p.status === "pending" &&
                      p.priority >= 90 &&
                      p.expires > g.turn,
                  ) &&
                  !confirm(
                    "Important diplomatic proposals are pending in World. End turn anyway?",
                  )
                )
                  return;
                turnDialog.current.close();
                play((v) => turn(w, v, b));
                pick(-1);
              }}
            >
              {tr("endTurn")}
            </button>
          )}
        </div>
      </dialog>
      <div className="tabs">
        {tabs.map((k, i) => (
          <button
            key={k}
            className={k === tab ? "sel" : ""}
            onClick={() => go(k)}
          >
            {titles[i]}
          </button>
        ))}
      </div>
      {tab === "Map" ? (
        <div className="field">
          {details && (
            <TileInfo
              active={u}
              approach={movePath.at(-2)}
              play={play}
              action={
                battle || challenge ? (
                  <button className="primary" onClick={() => showTile(false)}>
                    {challenge ? R.battle : tr("preview")}
                  </button>
                ) : u && tiles.has(target) ? (
                  <button
                    className="primary march-order"
                    onClick={() => select(target, true)}
                  >
                    {tr("tileMove")} / {b.by[u.id].name}
                    {branch(u.id) && (
                      <small>
                        {movePath
                          .map((j, i) => {
                            const at = movePath[i - 1] ?? u.at,
                              edge = movement(w, g, b, { ...u, at }, j);
                            const surface =
                              travelCost(g, b, at, j) === edge.cost
                                ? "Road"
                                : edge.route === "bank"
                                  ? "River bank"
                                  : difficult(w.tiles[j])
                                    ? "Rough"
                                    : "Open";
                            return (
                              surface +
                              " " +
                              edge.cost +
                              (edge.route === "crossing"
                                ? " (river crossing)"
                                : "")
                            );
                          })
                          .join(" / ")}
                      </small>
                    )}
                    <small>
                      {tr("trip", {
                        tiles: movePath.length,
                        cost: Math.min(u.mp, tiles.get(target)!.cost),
                        left: Math.max(
                          0,
                          Math.round((u.mp - tiles.get(target)!.cost) * 100) /
                            100,
                        ),
                      })}
                    </small>
                  </button>
                ) : u && route ? (
                  route.reason ? (
                    <small role="status">{route.reason}</small>
                  ) : (
                    <button
                      className="primary march-order"
                      onClick={() => sendTo(target)}
                    >
                      {u.journey ? "Change destination" : "Set destination"} #
                      {target}
                      <small>
                        {movePath.length} hexes / ETA turn{" "}
                        {g.turn + route.stops.length} /{" "}
                        {route.turns - (u.mp ? 0 : 1)} movement turns
                      </small>
                    </button>
                  )
                ) : null
              }
              improve={(id) =>
                play((v) => contract(visibleWorld, v, b, target, id))
              }
              key={target}
              w={visibleWorld}
              g={g}
              b={b}
              j={target}
              close={() => showTile(false)}
              choose={(i) => {
                pick(i);
                jump(target);
              }}
              visit={(j) => {
                pick(-1);
                aim(j);
                showTile(true);
                center([j]);
              }}
              build={(i, d) => {
                city(i);
                group(d.kind);
                go("Build");
                search(d.name);
              }}
            />
          )}
          {!details && challenge && u && (
            <DebatePanel
              w={w}
              b={b}
              g={g}
              ui={ui}
              p={challenge}
              inspect={() => showTile(true)}
              cancel={() => aim(u.at)}
              confirm={() =>
                act((a, c, v) => {
                  contest(w, v, b, a, a.units[ui], target);
                  jump(a.units[ui].at);
                })
              }
            />
          )}
          {!details && battle?.seize && u && (
            <div
              className="battle"
              role="dialog"
              aria-label="Capture civilians"
            >
              <h3>Capture / {battle.enemy.name}</h3>
              {battle.captives.map((v, i) => (
                <div className="lineup" key={i}>
                  <GameIcon src={icon(b.by[v.id], v.person)} alt="" />
                  {personName(b, v)}
                </div>
              ))}
              <p>
                Enter the tile and end movement. Keep the units or negotiate
                ransom in the sidebar.
              </p>
              <button
                className="primary"
                onClick={() =>
                  act((a, c, v) => {
                    if (move(w, v, b, a, a.units[ui], target)) pick(-1);
                  })
                }
              >
                Capture civilians
              </button>
              <button onClick={() => aim(u.at)}>{tr("cancel")}</button>
            </div>
          )}
          {!details && battle && !battle.seize && u && (
            <div className="battle" role="dialog" aria-label={tr("preview")}>
              <h3>
                {tr("preview")} · {battle.enemy.name}
              </h3>
              <button onClick={() => showTile(true)}>
                {tr("inspectTarget")}
              </button>
              <small>
                {tr("attackPower")} {fmt(battle.power)} / {tr("defense")}{" "}
                {fmt(battle.resistance)}
              </small>
              <div className="lineup">
                <GameIcon src={icon(b.by[u.id], u.person)} alt="" />
                <span>
                  <small>
                    {n.name} · {tr("loss")} {battle.counter}
                  </small>
                  {b.by[u.id].name} · ♥ {u.hp} → {u.hp - battle.counter}
                </span>
              </div>
              <div className="lineup">
                <GameIcon
                  style={rim(
                    g.nations.indexOf(battle.enemy),
                    g.diplomacy.factions[battle.enemy.factionId]?.color,
                  )}
                  src={
                    battle.defender
                      ? icon(b.by[battle.defender.id])
                      : "/game/city.svg"
                  }
                  alt=""
                />
                <span>
                  <small>
                    {battle.enemy.name} · {tr("damage")} {battle.damage}
                  </small>
                  {battle.name} · ♥ {battle.hp} → {battle.hp - battle.damage}
                </span>
              </div>
              {!battle.defender && (
                <>
                  {battle.city && battle.occupy && (
                    <div className="capture-loot">
                      <b>{layerText.reward}</b>
                      {battle.captives.length > 0 && (
                        <p>
                          Capture /{" "}
                          {battle.captives
                            .map((x) => personName(b, x))
                            .join(", ")}
                        </p>
                      )}
                      <p>{spoils(g, b, n, battle.enemy, battle.city).text}</p>
                      <small>{layerText.once}</small>
                    </div>
                  )}
                  <strong>
                    {L.militia} / {L.unrest} {cfg.siege}%
                  </strong>
                  {battle.occupy && (
                    <div className="unit-guide">
                      <small>{L.note}</small>
                      <button
                        onClick={() =>
                          act((a, c, v) => {
                            if (fight(w, v, b, a, a.units[ui], target, true)) {
                              captured(a);
                              pick(-1);
                            }
                          })
                        }
                      >
                        {L.occupy} / {L.unrest} {cfg.occupation}%
                      </button>
                    </div>
                  )}
                </>
              )}
              <CombatReport p={battle} u={u} b={b} />
              {fires(b.by[u.id]) && <small>{names.rangedNote}</small>}
              {battle.retreat > 0 && (
                <small>
                  After firing: {battle.retreat} MP for withdrawal only
                </small>
              )}
              {!battle.defender && !battle.capture && (
                <small>{names.capture}</small>
              )}
              <div className="battle-actions">
                <button
                  className="primary"
                  onClick={() =>
                    act((a, c, v) => {
                      move(w, v, b, a, a.units[ui], target);
                      if (a.cities.length > n.cities.length) captured(a);
                      pick(-1);
                    })
                  }
                >
                  {battle.defender ? tr("confirm") : L.attack}
                </button>
                <button onClick={() => aim(u.at)}>{tr("cancel")}</button>
              </div>
            </div>
          )}
          <Board
            layers={layers}
            update={update}
            toggleFaith={toggleFaith}
            inspect={() => {
              pick(-1);
              showTile(false);
              say(tr("inspectHint"));
            }}
            w={visibleWorld}
            g={g}
            b={b}
            active={u}
            highlights={highlights}
            tiles={tiles}
            path={movePath}
            stops={details ? route?.stops : ongoing?.stops}
            quick={(j) => {
              if (tiles.has(j)) select(j, true);
              else if (
                u &&
                u.at !== j &&
                !preview(w, g, b, n, u, j) &&
                !debate(w, g, b, n, u, j)
              )
                sendTo(j);
              else select(j);
            }}
            target={target}
            focus={focus}
            select={select}
          />
          <section className="sidebar" key={ui + "-" + faithMap}>
            <Finder
              rows={deposits}
              resource={resource}
              choose={chooseResource}
              jump={jump}
              target={target}
            />
            <Captives {...{ w, g, b, play }} />
            {reward && (
              <div className="capture-loot" role="status">
                <button
                  aria-label={layerText.dismiss}
                  onClick={() => notifyReward("")}
                >
                  &#215;
                </button>
                <b>{layerText.reward}</b>
                <p>{reward}</p>
              </div>
            )}
            {faithMap && !u && (
              <Spread
                w={w}
                g={g}
                research={() => go("Religion")}
                visit={(s) => {
                  const i = n.cities.indexOf(s);
                  if (i >= 0) city(i);
                  jump(s.at);
                  showTile(true);
                }}
              />
            )}{" "}
            {u && (
              <>
                {u.journey && ongoing && (
                  <div className="unit-guide">
                    <strong>
                      {u.journey.paused ? "Paused" : "Destination"} #
                      {u.journey.to}
                    </strong>
                    <small>
                      {ongoing.reason ||
                        "ETA turn " +
                          (g.turn + ongoing.stops.length) +
                          " / " +
                          ongoing.path.length +
                          " hexes left / " +
                          (ongoing.turns - (u.mp ? 0 : 1)) +
                          " movement turns remaining"}
                    </small>
                    {u.journey.paused && (
                      <button
                        disabled={!!ongoing.reason}
                        onClick={() => sendTo(u.journey!.to)}
                      >
                        Resume march
                      </button>
                    )}
                    <button
                      onClick={() => {
                        jump(u.at);
                        say("Select a new destination on the map.");
                      }}
                    >
                      Change destination
                    </button>
                    <button
                      onClick={() =>
                        act((a) => {
                          a.units[ui].journey = undefined;
                        })
                      }
                    >
                      Cancel order
                    </button>
                  </div>
                )}
                <div className="unit-guide">
                  <div className="lineup">
                    <GameIcon src={icon(b.by[u.id], u.person)} alt="" />
                    <strong>{b.by[u.id].name}</strong>
                  </div>
                  {b.by[u.id].domain === "Sea" && (
                    <small>{voyageHint(w, g, n, u)}</small>
                  )}
                  <small>
                    ♥ {u.hp}/100 · {tr("movement")} {u.mp}/
                    {allowance(b.by[u.id], n)} {labelText("· XP")} {u.xp}{" "}
                    {b.by[u.id].charges
                      ? " · " + tr("charges") + " " + u.charges
                      : ""}
                  </small>
                  {military(b.by[u.id]) && (
                    <small>
                      {tr("power")} {b.by[u.id].ranged || b.by[u.id].str} ·{" "}
                      {tr("range")} {b.by[u.id].range || 1}
                      <br />
                      {u.struck && <strong>Withdrawal only / </strong>}
                      {branch(u.id) && (
                        <small>
                          Defense {b.by[u.id].str} /{" "}
                          {materials(b.by[u.id]).join(" + ")}
                        </small>
                      )}
                      {weapons(b.by[u.id])?.name} / {classGuide(b.by[u.id])}
                      {b.by[u.id].domain === "Land" && (
                        <details>
                          <summary>Positioning and support</summary>
                          <small>
                            Threaten an enemy from separate adjacent hexes with
                            ready melee troops. Cavalry flanks best on clear
                            approaches. Fortification and guards prevent flanks.
                            Keep melee reserves beside defenders. Ranged units
                            with a clear shot assist automatically.
                          </small>
                        </details>
                      )}{" "}
                      {battery(b.by[u.id]) && (
                        <small>
                          Supporting fire /{" "}
                          {u.supportTurn === g.turn
                            ? "Spent this turn"
                            : !u.mp || u.struck || u.stance !== "ready"
                              ? "Unavailable"
                              : "Ready"}{" "}
                          / One automatic assist per turn before your direct
                          attack. Peaks block fire. Hills and woods block low
                          ground.
                        </small>
                      )}
                      {replacement(w, g, b, n, c, b.by[u.id]) && (
                        <small>
                          Retired from production. This veteran can remain in
                          service.
                        </small>
                      )}
                      {b.by[u.id].upgrade && (
                        <details>
                          <summary>{names.line}</summary>
                          {line(b, b.by[u.id])}
                        </details>
                      )}
                    </small>
                  )}
                  <p>
                    {u.caravan
                      ? "Automatic journey"
                      : u.mp
                        ? tr("move")
                        : tr("empty")}{" "}
                    {tr(
                      b.by[u.id].domain === "Sea"
                        ? "sea"
                        : b.by[u.id].domain === "Air"
                          ? "air"
                          : "land",
                    )}
                  </p>
                  <p>
                    {u.person || b.by[u.id].domain === "Faith"
                      ? null
                      : b.by[u.id].charges && !u.charges
                        ? tr("exhausted")
                        : military(b.by[u.id]) && n.war.length
                          ? tr("battle")
                          : guide(b.by[u.id])}
                  </p>
                  <PersonOrders
                    key={u.person}
                    {...{ w, g, b, ui, play }}
                    found={() => go("Religion")}
                    center={(j) => center([j])}
                  />
                  <Headquarters
                    w={w}
                    g={g}
                    b={b}
                    ui={ui}
                    at={c?.at ?? -1}
                    play={play}
                  />
                  {b.by[u.id].domain === "Faith" && (
                    <FaithOrders
                      w={w}
                      g={g}
                      b={b}
                      ui={ui}
                      play={play}
                      select={select}
                    />
                  )}
                  {military(b.by[u.id]) && (
                    <div className="stance-panel">
                      <Ladder
                        u={u}
                        choose={(s) =>
                          act((a, c, v) => {
                            if (!v.winner) promote(a.units[ui], s);
                          })
                        }
                      />
                      {u.stance !== "ready" && <strong>{tr(u.stance)}</strong>}
                      {b.by[u.id].domain === "Land" &&
                        !water(w.tiles[u.at]) && (
                          <>
                            <small>
                              {tr("defense")} /{" "}
                              {describe(terrain(w.tiles[u.at]))}
                              {u.stance === "fortified" &&
                                " / " +
                                  tr("fortified") +
                                  " " +
                                  percent(combat.fortify)}
                            </small>
                            <button
                              disabled={
                                !u.mp || u.stance === "fortified" || !!g.winner
                              }
                              onClick={() =>
                                act((a, c, v) =>
                                  posture(w, v, b, a.units[ui], "fortified"),
                                )
                              }
                            >
                              &#9820; {tr("fortify")} {percent(combat.fortify)}
                            </button>
                          </>
                        )}
                      <button
                        disabled={
                          !!u.caravan || !u.mp || u.hp >= 100 || !!g.winner
                        }
                        onClick={() =>
                          act((a, c, v) =>
                            posture(w, v, b, a.units[ui], "resting"),
                          )
                        }
                      >
                        &#10010; {tr("rest")} +
                        {Math.min(combat.rest, 100 - u.hp)} HP
                      </button>
                      <small>{tr("stanceHint", { hp: combat.rest })}</small>
                    </div>
                  )}
                  {u.mp > 0 &&
                    b.by[u.id].domain !== "Air" &&
                    b.by[u.id].domain !== "Sea" && (
                      <small>
                        {tr("moveCost")}{" "}
                        {tr("riverHint", {
                          cost: combat.riverMove,
                          penalty: combat.crossing,
                        })}
                      </small>
                    )}
                  {special && (
                    <button
                      className="primary"
                      disabled={!special.ready}
                      onClick={() =>
                        act((a, c, v) => {
                          order(w, v, a, a.units[ui], b)?.run();
                          if (a.units.length < n.units.length) pick(-1);
                          say(tr("fulfill"));
                        })
                      }
                    >
                      {special.label}
                    </button>
                  )}
                  {merchant(u) && (
                    <button className="project" onClick={() => go("Trade")}>
                      {u.caravan
                        ? "Inspect route #" + u.caravan
                        : "Establish Trade Route"}
                    </button>
                  )}
                  <UnitDamage w={w} g={g} b={b} u={u} play={play} />
                  {heretic && (
                    <button
                      title={R.condemnHint}
                      onClick={() =>
                        act((a, c, v) => condemn(v, b, a, a.units[ui]))
                      }
                    >
                      {R.condemn} / {heretic.enemy.name} /{" "}
                      {b.by[heretic.rival.id].name}
                    </button>
                  )}
                  {military(b.by[u.id]) &&
                    n.war.length > 0 &&
                    b.by[u.id].domain !== "Air" && (
                      <small>{R.condemnHint}</small>
                    )}
                  {military(b.by[u.id]) && n.war.length > 0 && u.mp > 0 && (
                    <button
                      onClick={() => {
                        act((a, c, v) => {
                          const x = a.units[ui],
                            visited = new Set<number>();
                          while (
                            x.mp > 0 &&
                            !visited.has(x.at) &&
                            !condemnTarget(v, b, a, x)
                          ) {
                            visited.add(x.at);
                            const j = pursuit(w, v, b, a, x);
                            if (j < 0 || visited.has(j)) break;
                            if (preview(w, v, b, a, x, j)) {
                              center([x.at]);
                              aim(j);
                              showTile(false);
                              return;
                            }
                            if (
                              !openStep(w, v, b, a, x, j) ||
                              !move(w, v, b, a, x, j)
                            )
                              break;
                          }
                          if (x.at === u.at) say(tr("noPath"));
                          else jump(x.at);
                        });
                      }}
                    >
                      {tr("next")}
                    </button>
                  )}
                  {military(b.by[u.id]) && !n.war.length && (
                    <button onClick={() => go("World")}>
                      {labelText("World →")}
                    </button>
                  )}
                  {crewRule(u.id) && !n.known.includes("T07") && (
                    <small>{tr("workerLocked")}</small>
                  )}
                </div>
                {u.id === "U4" && (
                  <button
                    disabled={!u.mp}
                    onClick={() =>
                      act((a, c, v) => {
                        if (found(w, v, a, a.units[ui])) {
                          pick(-1);
                          city(a.cities.length - 1);
                        } else
                          say(
                            labelText(
                              "Select land at least three tiles from any city",
                            ),
                          );
                      })
                    }
                  >
                    {labelText("Found city")}
                  </button>
                )}
                <AviationPanel
                  {...{ w, g, n, b, u, landing, lift }}
                  choose={(mode, j) =>
                    act((a, c, v) => {
                      const x = a.units[ui];
                      if (mode === "Airlift") airlift(w, v, b, a, x, j!);
                      else if (mode === "Land") returnBase(w, v, b, a, x, j);
                      else mission(w, v, a, x, mode);
                    })
                  }
                />
                {constructionSite && (
                  <div className="lineup">
                    <small>
                      Construction and repair / {crewRule(u.id)?.efficiency}% /
                      Instant work for up to {workCost(u.id)} MP /{" "}
                      {crewRule(u.id)?.charge ? "1 charge" : "Unlimited uses"}
                    </small>
                    <small>
                      {tr("routeHint")}{" "}
                      <a href="/outposts.html" target="_blank" rel="noreferrer">
                        Borders and outposts guide
                      </a>
                    </small>
                    {alpineSites(w, g, b, n, u).map(
                      ({ j, d, bonus, locked }) => (
                        <button
                          key={d.id + "-" + j}
                          disabled={locked}
                          onClick={() =>
                            act((a, c, v) => {
                              alpineBuild(w, v, b, a, a.units[ui], j, d.id);
                            })
                          }
                        >
                          <img alt="" width="32" height="32" src={icon(d)} />
                          {d.name} #{j}
                          <small>
                            {d.mods
                              .map((m) => "+" + m.value + " " + m.key)
                              .join(" / ")}
                            {bonus ? " / +" + bonus + " adjacency Food" : ""}
                            {d.cost ? " / " + d.cost + " gold" : ""}
                          </small>
                        </button>
                      ),
                    )}
                    {mountainEngineer(u.id) && (
                      <small>
                        Mountain access / {climbCost} MP to climb a peak without
                        a working tunnel. Stand on a surveyed pass to build or
                        repair after Railroads. Connect segments for rail
                        travel, supply and trade.
                        {u.id === "U13" ? " Costs one charge." : ""}
                      </small>
                    )}
                    {tunnelSites(w, g, b, n, u).map((site) => (
                      <button
                        key={site.j}
                        disabled={site.locked}
                        onClick={() =>
                          act((a, c, v) => {
                            tunnel(w, v, b, a, a.units[ui], site.j);
                          })
                        }
                      >
                        <img
                          width="32"
                          height="32"
                          alt=""
                          src="/game/Improvement/mountain_tunnel.svg"
                        />
                        {site.repair ? "Repair" : "Build"} Mountain Tunnel #
                        {site.j} / {site.cost} gold{" "}
                        {site.repair ? "" : materials(b.by.A5).join(" + ")}
                        <small>
                          {site.reason ||
                            "Ready (0/1) / completes immediately and ends movement"}
                        </small>
                      </button>
                    ))}
                    {constructionSite.foreign && (
                      <small>
                        Foreign territory. Construction requires a friendly or
                        unclaimed site.
                      </small>
                    )}
                    {[...list("Improvement"), ...list("Road")]
                      .map((d) => ({
                        d,
                        plan: previewBuild(
                          w,
                          g,
                          b,
                          n,
                          u,
                          d,
                          u.at,
                          constructionSite,
                        ),
                      }))
                      .filter(
                        ({ d, plan }) =>
                          !plan.blocked &&
                          (available(d) || future || d.id === "I26"),
                      )
                      .sort(
                        (x, y) =>
                          Number(!!x.plan.reason) - Number(!!y.plan.reason),
                      )
                      .map(({ d, plan }) => (
                        <button
                          key={d.id}
                          disabled={!!plan.reason}
                          onClick={() =>
                            act((a, c, v) => {
                              if (
                                executeBuild(w, v, b, a, a.units[ui], d) ===
                                "spent"
                              )
                                say(P.spent);
                            })
                          }
                        >
                          {d.kind === "Road" && g.roads[u.at]
                            ? tr("routeUpgrade") + " "
                            : ""}
                          {!plan.local && d.kind === "Improvement"
                            ? "Claim outpost / "
                            : ""}
                          {d.name} / {plan.cost} {tr("routeGold")}
                          <small>
                            {engineeringProject(d.id) ? "Engineering / " : ""}
                            {d.requires
                              .map((k) => b.by[k]?.name)
                              .join(", ")}{" "}
                            {plan.reason && " / " + plan.reason}
                            {d.id === "I26" &&
                              " / Landing automatically restores flight endurance."}
                          </small>
                          {d.kind === "Road" && (
                            <small>
                              {tr("movement")} {d.move}{" "}
                              {materials(d)
                                .map((k) => (discovered(b, n, k) ? k : "?"))
                                .join(" + ")}
                            </small>
                          )}
                        </button>
                      ))}
                  </div>
                )}
                {b.by[u.id].upgrade &&
                  (() => {
                    const d = b.by[b.by[u.id].upgrade!];
                    if (!d) return null;
                    const gold = Math.max(0, cost(d) - cost(b.by[u.id])) * 2;
                    return (
                      <button
                        disabled={
                          !!u.caravan ||
                          !!reason(w, g, b, n, c, d, true) ||
                          restricted(d, w.tiles[u.at]) ||
                          n.gold < gold
                        }
                        onClick={() =>
                          act((a, town, v) => {
                            refit(w, v, b, a, town, a.units[ui]);
                          })
                        }
                      >
                        ↑ {d.name} · {gold}{" "}
                        {materials(d)
                          .map((k) => (discovered(b, n, k) ? k : "?"))
                          .join(" + ")}{" "}
                        ◉
                      </button>
                    );
                  })()}
                <div className="lineup">
                  <button
                    disabled={!!g.winner || !!retirementLock(u, b.by[u.id])}
                    onClick={() => dismiss(false)}
                  >
                    {P.disband}
                  </button>
                  <button
                    disabled={
                      !!g.winner || !!retirementLock(u, b.by[u.id]) || !canJoin
                    }
                    onClick={() => dismiss(true)}
                  >
                    {P.join} {nearest?.name} / {P.citizen}
                  </button>
                  <small>
                    {retirementLock(u, b.by[u.id]) ||
                      "Disband permanently / No refund / Upkeep saved " +
                        fmt(
                          (b.by[u.id].maintenance || 0) *
                            (n.cards.includes("P15") ? 0.85 : 1),
                        ) +
                        " Gold per turn"}
                  </small>
                  <small>{P.home}</small>
                </div>
                <button onClick={() => pick(-1)}>
                  {labelText("Deselect")}
                </button>
              </>
            )}
            <small>
              {n.name} / {b.balance.eras[era(b, n)]} · {g.speed} {saved}
            </small>
            <h2>
              <GameIcon alt="" src="/game/city.svg" />
              <select
                value={ci}
                onChange={(e) => {
                  const i = +e.target.value;
                  city(i);
                  pick(-1);
                  jump(n.cities[i].at);
                }}
              >
                {n.cities.map((o, i) => (
                  <option key={i} value={i}>
                    {o.name} · {o.pop}{" "}
                    {o.unrest > 0 && " / " + L.unrest + " " + o.unrest + "%"}
                  </option>
                ))}
              </select>
              <button
                onClick={() => {
                  pick(-1);
                  jump(c.at);
                }}
              >
                ◎
              </button>
            </h2>
            <FaithShare g={g} c={c} />
            <div className="lineup">
              {labelText("Growth")} {fmt(c.food)} / {growth(b, c.pop)}{" "}
              {labelText("· Housing")} {y.Housing}
            </div>
            <small>
              {damageText.hp} {Math.floor(c.hp)}/100
            </small>
            {c.unrest > 0 && (
              <div className="unit-guide">
                <strong>
                  {L.unrest} {c.unrest}%
                </strong>
                <progress max={100} value={c.unrest} />
                <small>
                  {L.production} -{Math.ceil(c.unrest / 2)}% / {L.stability} -
                  {c.unrest}
                </small>
                <p>
                  {L.recovery}: {recovery(n, c, b)}. {L.guard}
                </p>
                <button
                  disabled={n.gold < cfg.aid}
                  onClick={() =>
                    act((a, s) => {
                      a.gold -= cfg.aid;
                      s.unrest = Math.max(0, s.unrest - cfg.relief);
                    })
                  }
                >
                  {L.aid} -{cfg.relief}% / {cfg.aid} &#9673;
                </button>
              </div>
            )}
            <button
              onClick={() => {
                group("District");
                search("");
                go("Build");
              }}
            >
              {L.slots} {districtCount(c.sites) + districtCount(c.plans)}/
              {capacity(c)} / {L.border} {fmt(c.border)}
              {c.border < 250 ? " / " + (c.border < 40 ? 40 : 250) : ""}
            </button>
            <progress max={growth(b, c.pop)} value={c.food} />
            <button className="project" onClick={() => go("Build")}>
              <GameIcon
                src={project ? icon(project) : "/game/gear.svg"}
                alt=""
              />
              {project
                ? project.name + " · " + fmt(c.work) + "/" + cost(project)
                : labelText("Choose production")}{" "}
              ›
            </button>
            {tracks.map((k, i) => {
              const a = b.by[n.queue.find((id) => b.by[id].kind === k) || ""];
              return (
                <button className="project" key={k} onClick={() => go(k)}>
                  <img src={"/game/" + art[i + 3] + ".svg"} alt="" />
                  <span>
                    {a?.name || titles[i + 2]}
                    {a && (
                      <progress
                        max={cost(a) || 1}
                        value={n.points[rates[i]] || 0}
                      />
                    )}
                  </span>
                </button>
              );
            })}
            <h3>
              {labelText("Units ·")} {n.units.length}
            </h3>
            {!u && (
              <Headquarters
                w={w}
                g={g}
                b={b}
                ui={-1}
                at={c?.at ?? -1}
                play={play}
              />
            )}
            {!u && <small>{tr("choose")}</small>}
            <div className="lineup">
              {n.units.map((x, i) => (
                <button
                  title={x.person ? personName(b, x) : guide(b.by[x.id])}
                  className={i === ui ? "sel" : ""}
                  key={i}
                  onClick={() => {
                    pick(ui === i ? -1 : i);
                    jump(x.at);
                  }}
                >
                  <GameIcon src={icon(b.by[x.id], x.person)} alt="" />
                  {x.journey
                    ? x.journey.paused
                      ? "Paused / "
                      : "To #" + x.journey.to + " / "
                    : ""}
                  {personName(b, x)} · {x.mp}/{allowance(b.by[x.id], n)}{" "}
                  {military(b.by[x.id]) &&
                    level(x) > x.promotions.length + Number(!!x.training) &&
                    tr("skill")}{" "}
                  {x.stance !== "ready" && tr(x.stance)}
                </button>
              ))}
            </div>
            {n.seen.includes(target) && (
              <>
                <h3>
                  {t.terrain} · {t.relief} · {target}
                </h3>
                {t.resource && (
                  <div className="lineup">
                    <img
                      alt=""
                      src={
                        "/resources/" + encodeURIComponent(t.resource) + ".svg"
                      }
                    />
                    {t.resource} · {n.stock[canonical(t.resource)] || 0}
                  </div>
                )}
                {land.includes(target) &&
                  g.tiles[target] !== "I19" &&
                  target !== c.at && (
                    <button
                      disabled={
                        !c.manual.includes(target) &&
                        c.specialists + c.pins.length >= c.pop
                      }
                      onClick={() => act((a, s) => setWorker(s, target))}
                    >
                      {c.manual.includes(target)
                        ? labelText("Remove priority")
                        : worked.includes(target)
                          ? labelText("Pin citizen")
                          : labelText("Assign citizen")}
                    </button>
                  )}
              </>
            )}
            <button onClick={() => go("Income")}>
              {labelText("City and yields ›")}
            </button>
          </section>
        </div>
      ) : (
        <div className="sheet">
          <div className="lineup">
            <h2>{titles[tabs.indexOf(tab)] || "City management"}</h2>
            <button onClick={() => go("Map")}>
              {labelText("× Back to map")}
            </button>
          </div>
          {tab === "Civic" && (
            <div className="lineup">
              <button
                className={!worksView ? "sel" : ""}
                onClick={() => showWorks(false)}
              >
                Civics
              </button>
              <button
                className={worksView ? "sel" : ""}
                onClick={() => showWorks(true)}
              >
                Great Works
              </button>
            </div>
          )}
          {(tab === "Heritage" || (tab === "Civic" && worksView)) && (
            <Heritage
              key={tab}
              worksOnly={tab === "Civic"}
              focus={(i) => {
                if (i >= 0) {
                  jump(n.units[i].at);
                  pick(i);
                }
              }}
              {...{ g, b, w, play, jump }}
            />
          )}
          {tab === "Architecture" && <ArchitectureGallery w={w} g={g} b={b} />}
          {tab === "Cities" && (
            <Cities
              play={play}
              initialCity={ci}
              g={g}
              w={w}
              b={b}
              accounts={accounts}
              visit={(i, k, metric) => {
                city(i);
                pick(-1);
                center([n.cities[i].at]);
                aim(n.cities[i].at);
                if (k === "Build")
                  group(b.by[n.cities[i].queue[0]]?.kind || "Building");
                go(k);
                if (metric) inspect(metric);
              }}
            />
          )}
          {tab === "Religion" && (
            <SpiritualLife preferred={u?.person} {...{ w, g, b, play, jump }} />
          )}
          {tab === "Religion" && (
            <div className="faith-link">
              <button
                onClick={() => {
                  group("Clergy");
                  go("Build");
                }}
              >
                {R.title} / {fmt(n.points.Faith || 0)} &#10022;
              </button>
              <button
                onClick={() => {
                  viewFaith(true);
                  pick(-1);
                  jump(c.at);
                }}
              >
                {n.symbol} {F.map}
              </button>
              <span>
                {n.religion} / {F.followers}{" "}
                {g.nations
                  .flatMap((o) => o.cities)
                  .filter((s) => n.seen.includes(s.at))
                  .reduce((a, s) => a + followers(s), 0)}
              </span>
              {!n.known.includes("R3") && <small>{F.unlock}</small>}
            </div>
          )}
          {!(tab === "Civic" && worksView) &&
            [...tracks, "Balance", "Atlas"].includes(tab) && (
              <Codex
                city={c}
                key={tab}
                w={w}
                g={g}
                b={b}
                tab={tab}
                play={play}
                rate={total(rates[tracks.indexOf(tab)])}
                save={save}
                reset={() => {
                  if (confirm(labelText("Reset rules and restart?"))) {
                    book(standard);
                    reset(start(w, standard));
                  }
                }}
              />
            )}
          {tab === "Build" && (
            <>
              <div className="lineup build-filters">
                {futureSwitch}
                {["Building", "District", "Unit", "Clergy", "Wonder"].map(
                  (k, i) => (
                    <button
                      className={k === kind ? "sel" : ""}
                      key={k}
                      onClick={() => {
                        group(k);
                        search("");
                      }}
                    >
                      {
                        [
                          labelText("Buildings"),
                          labelText("Districts"),
                          labelText("Units"),
                          R.title,
                          labelText("Wonders"),
                        ][i]
                      }
                    </button>
                  ),
                )}
                <input
                  placeholder={labelText("Search")}
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
                {q && <button onClick={() => search("")}>{F.clear}</button>}
              </div>
              <h3>
                {c.name} · {fmt(c.work)} {labelText("⚙ · queue")}
              </h3>
              <div className="lineup city-funds">
                <strong>{fmt(n.gold)} Gold</strong>
                <b>{fmt(n.points.Faith || 0)} Faith</b>
                <small>
                  Instant purchases cost full price. Production stays in the
                  city.
                </small>
              </div>
              {kind === "Wonder" &&
                c.built
                  .filter((id) => b.by[id].kind === "Wonder")
                  .map((id) => (
                    <WonderReport
                      key={id}
                      w={w}
                      g={g}
                      b={b}
                      n={n}
                      d={b.by[id]}
                    />
                  ))}
              {kind === "Building" && (
                <details className="building-sales">
                  <summary>Sell buildings / {c.name}</summary>
                  <small>
                    One sale per turn. Refund 25% of Gold value. Relocate Great
                    Works first.
                  </small>
                  {c.built
                    .filter((id) => b.by[id].kind === "Building")
                    .map((id) => {
                      const { refund, lock } = sale(w, g, b, n, c, id);
                      return (
                        <div className="lineup" key={id}>
                          <button
                            disabled={!!lock}
                            onClick={() => {
                              if (
                                confirm(
                                  "Sell " +
                                    b.by[id].name +
                                    " in " +
                                    c.name +
                                    " for " +
                                    refund +
                                    " Gold? Its benefits and slots will be removed.",
                                )
                              )
                                act((a, s, v) => {
                                  sell(w, v, b, a, s, id);
                                });
                            }}
                          >
                            {b.by[id].name}
                            {refund > 0 ? " / +" + refund + " Gold" : ""}
                          </button>
                          {lock && <small>{lock}</small>}
                        </div>
                      );
                    })}
                </details>
              )}
              {["Clergy", "Building", "District"].includes(kind) && (
                <WorshipPanel w={w} g={g} b={b} c={c} />
              )}
              {kind === "Clergy" && (
                <div className="faith-path">
                  <strong>
                    {R.path} / {fmt(n.points.Faith || 0)} &#10022;
                  </strong>
                  <small>
                    {R.info} {R.xp} {R.rules}
                  </small>
                </div>
              )}
              {project?.id === "U4" && c.pop < 2 && <p>{P.waiting}</p>}
              {project && missing(n, project).length > 0 && (
                <p className="supply-line">
                  {S.hold} /{" "}
                  {missing(n, project)
                    .map((k) => (discovered(b, n, k) ? k : "?"))
                    .join(", ")}
                </p>
              )}
              {c.queue.map((x, i) => (
                <button
                  key={i}
                  onClick={() =>
                    act((n, c) => {
                      delete c.plans[x];
                      c.queue.splice(i, 1);
                    })
                  }
                >
                  {b.by[x].name} {c.plans[x] != null && "#" + c.plans[x]} ×
                </button>
              ))}
              <div className="cards">
                {!list(kind).some(shown) && <p>{P.none}</p>}
                {list(kind)
                  .filter(shown)
                  .filter((d) =>
                    (d.name + " " + (d.role ? names[d.role][0] : ""))
                      .toLowerCase()
                      .includes(q.toLowerCase()),
                  )
                  .map((d) => ({ d, lock: reason(w, g, b, n, c, d) }))
                  .sort((a, b) => +!!a.lock - +!!b.lock || a.d.cost - b.d.cost)
                  .map(({ d, lock }) => {
                    const faith = d.domain === "Faith";
                    return (
                      <article key={d.id}>
                        <div className="lineup">
                          <Card d={d} />
                        </div>
                        <p>
                          {faith
                            ? roleNote(d.id)
                            : d.kind === "Unit"
                              ? d.role
                                ? classGuide(d)
                                : guide(d)
                              : d.kind === "Wonder"
                                ? null
                                : d.info}
                        </p>
                        {faith && (
                          <>
                            <small>
                              {R.power} {d.str} / {R.remaining} {d.charges}
                            </small>
                            {!!path(d.id)?.next.length && (
                              <small>
                                {R.advance} ({path(d.id).xp} XP) /{" "}
                                {path(d.id)
                                  .next.map((id) => b.by[id]?.name)
                                  .join(", ")}
                              </small>
                            )}
                          </>
                        )}
                        {d.kind === "Wonder" && (
                          <>
                            <small>{requirement(d)}</small>
                            <WonderReport w={w} g={g} b={b} n={n} d={d} />
                          </>
                        )}
                        {d.id === "U4" && <small>{P.settler}</small>}
                        {d.kind === "Unit" && (
                          <small>
                            {tr("movement")} {allowance(d, n)}
                            {branch(d.id) && (
                              <>
                                {" "}
                                / {cost(d)} production /{" "}
                                {(accounts[ci] || accounts[0]).economy
                                  .production > 0
                                  ? Math.ceil(
                                      cost(d) /
                                        (accounts[ci] || accounts[0]).economy
                                          .production,
                                    ) + " turns from scratch"
                                  : "Production paused"}
                                <br />
                                {d.requires
                                  .map((id) => b.by[id].name)
                                  .join(" + ")}
                                {d.role === "mounted" &&
                                  " / Stable training optional"}
                              </>
                            )}
                          </small>
                        )}
                        {fabrication(n, d) ? (
                          <small>{S.fabrication}</small>
                        ) : (
                          materials(d).length > 0 && (
                            <small className="supply-line">
                              {S.needs} /{" "}
                              {Object.entries(recipe(n, materials(d))).map(
                                ([x, qty]) =>
                                  !discovered(b, n, x) ? (
                                    <span key={x}>?</span>
                                  ) : (
                                    <span key={x}>
                                      <img
                                        alt=""
                                        src={
                                          "/resources/" +
                                          encodeURIComponent(x) +
                                          ".svg"
                                        }
                                      />
                                      {qty} x {x} ({n.stock[x] || 0}){" "}
                                    </span>
                                  ),
                              )}
                            </small>
                          )
                        )}
                        {d.role && (
                          <>
                            <small>
                              {tr("power")} {d.ranged || d.str} /{" "}
                              {tr("defense")} {d.str} / {tr("range")}{" "}
                              {d.range || 1}
                            </small>
                            {d.upgrade && (
                              <details>
                                <summary>{names.line}</summary>
                                {line(b, d)}
                              </details>
                            )}
                          </>
                        )}
                        {(d.kind === "Building" || d.kind === "Unit") &&
                          !c.built.includes(d.id) && (
                            <>
                              <small>{cost(d)} Production equivalent</small>
                              {(["Gold", "Faith"] as const)
                                .filter((k) =>
                                  k === "Gold" ? !faith : !!faithPermit(d),
                                )
                                .map((k) => {
                                  const offer = quote(w, g, b, n, c, d.id, k);
                                  return (
                                    <div key={k} className={"instant " + k}>
                                      <button
                                        disabled={!!offer.lock}
                                        title={"Available " + fmt(funds(n, k))}
                                        onClick={() =>
                                          act((a, s, v) => {
                                            purchase(w, v, b, a, s, d.id, k);
                                          })
                                        }
                                      >
                                        Buy / {offer.amount} {k}
                                      </button>
                                      {offer.lock && offer.lock !== lock && (
                                        <small>{offer.lock}</small>
                                      )}
                                    </div>
                                  );
                                })}
                            </>
                          )}
                        {!lock && c.queue.includes(d.id) && kind !== "Unit" && (
                          <small>Already in the production queue.</small>
                        )}
                        {lock ? (
                          <small>◇ {lock}</small>
                        ) : (
                          <>
                            {!faith && (
                              <button
                                disabled={
                                  c.queue.includes(d.id) && kind !== "Unit"
                                }
                                onClick={() =>
                                  kind === "District" || kind === "Wonder"
                                    ? plan(d)
                                    : act((a, s) => s.queue.push(d.id))
                                }
                              >
                                ＋ {cost(d)} ⚙{" "}
                                {(kind === "District" || kind === "Wonder") &&
                                  L.place}
                              </button>
                            )}
                          </>
                        )}
                      </article>
                    );
                  })}
              </div>
            </>
          )}
          {tab === "Income" && (
            <>
              <RecoveryPanel w={w} g={g} b={b} c={c} play={play} y={y} />
              <StaffMap
                key={c.at}
                w={w}
                b={b}
                g={g}
                c={c}
                account={accounts[ci] || accounts[0]}
                edit={(fn) => act((a, s) => fn(s))}
              />
              <div className="cards">
                {stats.map((k, i) => (
                  <button
                    key={k}
                    className={metric === k ? "sel" : ""}
                    onClick={() => inspect(k)}
                  >
                    {labels[i]} &middot;{" "}
                    {fmt(
                      k === "Production"
                        ? (accounts[ci] || accounts[0]).economy.production
                        : y[k],
                    )}
                  </button>
                ))}
              </div>
              {metric && (
                <article>
                  {labelText("Base")} {b.balance.base[metric]}
                  {sources
                    .filter(
                      (s) =>
                        s.m.key === metric ||
                        (metric === "Gold" && s.m.key === "Maintenance"),
                    )
                    .map(({ name, m }, i) => (
                      <p key={i}>
                        {name} · {m.key}{" "}
                        {m.op === "%" ? m.value + "%" : m.op + m.value}{" "}
                        {m.condition && !tags.includes(m.condition)
                          ? "inactive"
                          : ""}
                      </p>
                    ))}
                  {metric === "Production" && (
                    <p>
                      Efficiency /{" "}
                      {fmt(
                        (accounts[ci] || accounts[0]).economy.efficiency * 100,
                      )}
                      %
                    </p>
                  )}
                  {labelText("Total")}{" "}
                  {fmt(
                    metric === "Production"
                      ? (accounts[ci] || accounts[0]).economy.production
                      : y[metric],
                  )}
                </article>
              )}
              <h3>{labelText("Citizens and faith")}</h3>
              <FaithShare g={g} c={c} />
              <button
                onClick={() => {
                  viewFaith(true);
                  pick(-1);
                  jump(c.at);
                }}
              >
                {F.map}
              </button>
              <p>
                {labelText("Worked tiles")} {worked.join(", ")}
              </p>
              <p>{c.history.join(" · ")}</p>
            </>
          )}
          {tab === "Empire" && (
            <>
              {futureSwitch}
              <h3>
                {labelText(
                  "Government · changing government removes all policies",
                )}
              </h3>
              <div className="lineup">
                {list("Government")
                  .filter((d) => future || available(d) || d.id === n.gov)
                  .map((d) => (
                    <button
                      key={d.id}
                      className={d.id === n.gov ? "sel" : ""}
                      disabled={!available(d)}
                      title={d.info + " " + d.requires.join()}
                      onClick={() =>
                        act((a) => {
                          a.gov = d.id;
                          a.cards = [];
                        })
                      }
                    >
                      {d.name}
                    </button>
                  ))}
              </div>
              <article
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  const id = e.dataTransfer.getData("text");
                  if (b.by[id]?.kind === "Policy" && available(b.by[id]))
                    policy(id);
                }}
              >
                {b.by[n.gov].info} {labelText("· Available slots")}{" "}
                {slots(b, n, n.cards)
                  .map(
                    (s, i) =>
                      [
                        labelText("Military"),
                        labelText("Economic"),
                        labelText("Diplomatic"),
                        labelText("Social"),
                        labelText("Faith"),
                        labelText("Wildcard"),
                      ][i] +
                      " " +
                      s,
                  )
                  .join(" · ")}
                <p>
                  {n.cards.map((i) => b.by[i].name).join(" · ") ||
                    "Drop a policy here"}
                </p>
              </article>
              <div className="cards">
                {!future && !list("Policy").some(available) && <p>{P.none}</p>}
                {list("Policy")
                  .filter(
                    (d) => !successor(b, n, d.id) && (future || available(d)),
                  )
                  .map((d) => (
                    <button
                      draggable={available(d)}
                      onDragStart={(e) => e.dataTransfer.setData("text", d.id)}
                      key={d.id}
                      disabled={!available(d)}
                      className={n.cards.includes(d.id) ? "sel" : ""}
                      onClick={() => policy(d.id)}
                    >
                      <span>
                        {d.name}
                        <small>
                          {d.info} · {d.requires.join()}
                        </small>
                      </span>
                    </button>
                  ))}
              </div>
              <h3>{labelText("Social")}</h3>
              {[
                "Authority / Liberty",
                "Tradition / Progress",
                "Collective / Individual",
                "Isolation / Openness",
                "Religion / Secularism",
              ].map((k, i) => (
                <p key={i}>
                  {k} ·{" "}
                  {n.known.reduce(
                    (v, id) =>
                      v + (b.by[id].axis === i ? b.by[id].shift || 0 : 0),
                    0,
                  )}
                </p>
              ))}
              <button onClick={() => go("Religion")}>Faith and beliefs</button>
            </>
          )}
          {tab === "Resources" && (
            <Resources g={g} w={w} b={b} play={play} jump={jump} />
          )}
          {tab === "Trade" && (
            <Caravans
              w={w}
              g={g}
              b={b}
              play={play}
              selected={ui}
              go={go}
              focus={(j) => {
                update({ ...layers, freight: true });
                jump(j);
              }}
            />
          )}
          {tab === "World" && (
            <>
              <article className="global-history">
                <h3>World exploration</h3>
                <p>
                  {w.wrapX
                    ? "Circumnavigation / Complete a continuous ocean loop with one ship."
                    : "Circumnavigation unavailable on this unwrapped map."}
                </p>
                <p>
                  {atlas(g)
                    ? "Orbital charts active / Explore locally for resources and intelligence."
                    : "First spaceflight / Complete a Cargo Spacecraft, Orbital Explorer or Colony Ship to chart the world."}
                </p>
                {milestones(g).map((x) => (
                  <div className="lineup" key={x.title + x.by}>
                    <GameIcon
                      src={icon(
                        b.by[x.title === "First spaceflight" ? "U65" : "U54"],
                      )}
                      alt=""
                    />
                    <strong>{x.title}</strong> Turn {x.turn} /{" "}
                    {hasContact(g, n.factionId, x.by)
                      ? g.diplomacy.factions[x.by]?.name
                      : "Unmet civilization"}{" "}
                    / {x.reward}
                  </div>
                ))}
              </article>
              <Strategy g={g} b={b} />
              <Overview w={w} g={g} b={b} />
              <Communities g={g} w={w} b={b} play={play} />
              <Diplomacy w={w} jump={jump} g={g} b={b} play={play} />
              <button onClick={() => go("Resources")}>
                {labelText("Inventory")} / {labelText("Resources")}
              </button>
              <div className="lineup">
                {Object.entries(n.stock)
                  .filter(([k]) => discovered(b, n, k))
                  .map(([k, v]) => (
                    <span key={k}>
                      <img
                        alt=""
                        src={"/resources/" + encodeURIComponent(k) + ".svg"}
                      />
                      {k} × {v}
                    </span>
                  ))}
              </div>
              <details className="world-history">
                <summary>
                  {labelText("Chronicle")} ({journal.length})
                </summary>
                {journal
                  .slice()
                  .reverse()
                  .map((s, i) => (
                    <p key={i}>{s}</p>
                  ))}
              </details>
            </>
          )}
          {tab === "Simulate" && (
            <>
              <p>{labelText("The simulation runs on a copy of your game.")}</p>
              <input
                type="number"
                min={1}
                max={1000}
                value={count}
                onChange={(e) => length(Math.min(1000, +e.target.value))}
              />
              <button
                className="primary"
                onClick={() => show(simulate(w, g, b, count))}
              >
                {labelText("Run simulation")}
              </button>
              {report && (
                <>
                  <p>
                    {report.winner} {report.issues.join(", ")}
                  </p>
                  <div className="cards">
                    {(
                      [
                        "pop",
                        "gold",
                        "tech",
                        "era",
                        "score",
                        "resources",
                        "faith",
                      ] as const
                    ).map((k) => {
                      const data = report.rows.map((r) => r[k]),
                        max = Math.max(1, ...data),
                        min = Math.min(0, ...data);
                      return (
                        <article key={k}>
                          {k} · {data.at(-1)}
                          <svg viewBox="0 0 200 100">
                            <polyline
                              points={data
                                .map(
                                  (v, i) =>
                                    (i * 200) / data.length +
                                    "," +
                                    (96 - ((v - min) * 90) / (max - min)),
                                )
                                .join(" ")}
                              fill="none"
                              stroke="#70dfc8"
                              strokeWidth="2"
                            />
                          </svg>
                        </article>
                      );
                    })}
                  </div>
                  <button onClick={() => download("simulation.json", report)}>
                    {labelText("Download report")}
                  </button>
                </>
              )}
            </>
          )}
          {tab === "Game" && (
            <>
              <AppPanel w={w} />
              <p>
                {w.name} · {g.speed} {labelText("· Turn")} {g.turn} / Unlimited
                turns {labelText("· Autosave")} {saved}
              </p>
              <p>{labelText("Text size")}</p>
              <input
                type="range"
                min=".85"
                max="1.4"
                step=".05"
                value={scale}
                onChange={(e) => size(+e.target.value)}
              />
              <div className="lineup">
                <button
                  onClick={() =>
                    download("empires.json", { id, g, r: clean(b), world: w })
                  }
                >
                  {labelText("Download game")}
                </button>
                <LoadCampaign
                  w={w}
                  onRestore={async (map, game, bookData) => {
                    const targetId = mapId(map);
                    await db.transaction("rw", saves, async () => {
                      const previous = await saves.get(targetId);
                      if (previous)
                        await saves.put({
                          ...previous,
                          id: "backup/" + targetId,
                        });
                      await saves.put({
                        id: targetId,
                        g: game,
                        r: clean(bookData),
                      });
                    });
                    if (targetId !== id) {
                      switchWorld(map);
                    } else {
                      book(bookData);
                      reset(game);
                      pace(game.speed);
                    }
                  }}
                />
              </div>
              <h3>{labelText("New game")}</h3>
              <select value={speed} onChange={(e) => pace(e.target.value)}>
                {Object.keys(b.balance.speeds).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <Setup w={w} b={b} g={g} speed={speed} reset={reset} />
            </>
          )}
        </div>
      )}
      <dialog
        ref={reportDialog}
        className="turn-recap"
        aria-label={tr("turnReport")}
      >
        <button onClick={() => reportDialog.current?.close()}>
          {tr("closeReport")}
        </button>
        <h2>{tr("finishedIn", { turn: g.turn - 1 })}</h2>
        {!entries.length && <p>{tr("quietTurn")}</p>}
        {[tr("cityProduction"), ...rates.map(labelText), tr("otherEvents")].map(
          (title, i) => {
            const rows = entries.filter(
              ({ d }) => (d ? tracks.indexOf(d.kind) + 1 : 4) === i,
            );
            return rows.length ? (
              <section key={title}>
                <h3>{title}</h3>
                {rows.map(({ line, d }, j) => (
                  <div key={j}>
                    {d && <GameIcon alt="" src={icon(d)} />}
                    {d && tracks.includes(d.kind) ? d.name : line}
                  </div>
                ))}
              </section>
            ) : null;
          },
        )}
      </dialog>
      <div className="chronicle">
        <VictoryReport g={g} play={play} />
        {g.turn > 1 && (
          <button onClick={() => reportDialog.current?.showModal()}>
            {tr("turnReport")} ({entries.length})
          </button>
        )}
        <span role="status">
          {g.winner
            ? "Victory · " + g.winner
            : msg ||
              (review && current
                ? "mp" in current
                  ? personName(b, current)
                  : current.name
                : completed.length && recap.end === journal.length
                  ? completed.map((x) => x.line).join(" • ")
                  : journal.at(-1))}
        </span>
        {!g.winner &&
          (review && current ? (
            <>
              <button
                onClick={() => {
                  reviewing(false);
                  mark(undefined);
                }}
              >
                {tr("stopReview")}
              </button>
              <button onClick={() => skip([...skipped, current])}>
                {tr("skipOrder")} ({tasks.length})
              </button>
            </>
          ) : (
            <button
              className="primary"
              onClick={() =>
                tasks.length ? reviewing(true) : turnDialog.current?.showModal()
              }
            >
              {tasks.length
                ? tr("reviewOrders") + " (" + tasks.length + ")"
                : tr("finishReview")}
            </button>
          ))}
      </div>
    </div>
  );
}
