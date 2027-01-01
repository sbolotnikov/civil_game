import { useTree } from "./useTree";
import { WonderReport } from "./WonderReport";
import { mountedGuide } from "./cavalry";
import { line as unitLine } from "./classes";
import { GameIcon } from "./GameIcon";
import { labelText } from "./text";
import S from "../../public/locales/en/strategy.json";
import P from "../../public/locales/en/progression.json";
import { superseded } from "./progression";
import { Badges, Unlocks } from "./UnlockBadges";
import { discovered } from "./progression";
import { unlockIndex } from "./researchRewards";
import U from "../../public/locales/en/unlocks.json";
import type { City } from "./engine";
import { useMemo, useState } from "react";
import { Book, Def, groups, plan, registry, tracks } from "./rules";
import { replacement, Game, boosted, enqueue, price } from "./engine";
import { World } from "../engine/model";
import { guide } from "./text";
import { icon } from "./Map";
export function download(name: string, data: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([typeof data === "string" ? data : JSON.stringify(data, null, 2)]),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function clean(b: Book) {
  return { balance: b.balance, items: b.items };
}
export function Card({ d }: { d: Def }) {
  return (
    <>
      <GameIcon
        src={icon(d)}
        alt=""
        onError={(e) => {
          e.currentTarget.style.visibility = "hidden";
        }}
      />
      <span>
        {d.name}
        <small>
          {d.id} · {d.cost || "—"}
        </small>
      </span>
    </>
  );
}
export function Codex({
  city,
  w,
  g,
  b,
  tab,
  save,
  reset,
  play,
  rate,
}: {
  city: City;
  w: World;
  g: Game;
  b: Book;
  tab: string;
  save: (v: Book) => void;
  reset: () => void;
  play: (fn: (g: Game) => void) => void;
  rate: number;
}) {
  const n = g.nations[0],
    tree = tracks.includes(tab),
    edit = tab === "Balance";
  const [future, showFuture] = useState(false);
  const [kind, setKind] = useState(tree ? tab : "Tech"),
    [query, search] = useState(""),
    [age, filter] = useState(-1),
    [id, pick] = useState(
      n.queue.find((i) => b.by[i].kind === tab) ||
        b.items.find((d) => d.kind === tab)?.id ||
        "T01",
    ),
    [sort, order] = useState("id"),
    [draft, write] = useState(""),
    [msg, say] = useState(""),
    [layout, arrange] = useState(false),
    [link, connect] = useState(false),
    [version, label] = useState("My rules");
  const { direct, byEra } = useMemo(() => unlockIndex(b), [b]);
  const { scroll, zoom, change: magnify, gestures } = useTree(layout);
  const d = b.by[id] || b.by.T01,
    points =
      n.points[
        [labelText("Science"), labelText("Culture"), labelText("Faith")][
          tracks.indexOf(tab)
        ]
      ] || 0;
  function guard(fn: () => void) {
    try {
      fn();
      say(labelText("Done"));
    } catch (e) {
      say(String(e));
    }
  }
  function replace(a: Def) {
    save(
      registry({ ...b, items: [...b.items.filter((x) => x.id !== a.id), a] }),
    );
  }
  function select(a: Def) {
    if (link) {
      guard(() =>
        replace({
          ...d,
          requires: d.requires.includes(a.id)
            ? d.requires.filter((p) => p !== a.id)
            : [...d.requires, a.id],
        }),
      );
      connect(false);
      return;
    }
    pick(a.id);
    setKind(a.kind);
    write("");
    say("");
  }
  const chain = new Set<string>();
  function scan(i: string) {
    for (const p of b.by[i].requires)
      if (!chain.has(p)) {
        chain.add(p);
        scan(p);
      }
  }
  scan(d.id);
  const visible = (a: Def) =>
    tab !== "Civic" ||
    future ||
    query.trim() !== "" ||
    age >= 0 ||
    n.queue.includes(a.id) ||
    layout ||
    link ||
    n.known.includes(a.id) ||
    a.requires.every((i) => n.known.includes(i));
  const all = b.items
    .filter((a) => a.kind === kind && visible(a))
    .sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
  const badges = (a: Def) =>
    tree
      ? (direct.get(a.id) ?? []).filter(
          (x) => x.item?.kind !== "Supply" || discovered(b, n, x.name),
        )
      : [];
  const findUnlock = (a: Def, text: string) =>
    badges(a).some(
      (x) => x.name.toLowerCase().includes(text) || x.id.toLowerCase() === text,
    );
  const matches = (a: Def) =>
    (age < 0 || a.era === age) &&
    ((a.name + " " + (tree ? "" : a.info) + " " + a.id)
      .toLowerCase()
      .includes(query.toLowerCase()) ||
      findUnlock(a, query.toLowerCase()));
  const list = all.filter(matches);
  if (sort === "cost") list.sort((a, b) => a.cost - b.cost);
  if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
  const xy: Record<string, number[]> = {},
    lanes = kind === "Tech" ? 6 : kind === "Civic" ? 5 : 1;
  let y = 50;
  for (let lane = 0; lane < lanes; lane++) {
    let max = 78;
    for (let e = 0; e < 10; e++) {
      const row = all.filter(
        (a) =>
          Math.max(0, Math.min(lanes - 1, Math.floor(a.lane || 0))) === lane &&
          (kind === "Religion" ? Math.min(9, all.indexOf(a)) : a.era) === e,
      );
      let offset = 0;
      for (const a of row) {
        xy[a.id] = [a.x ?? e * 265 + 15, a.y ?? y + offset];
        offset += badges(a).length ? 109 : 78;
      }
      max = Math.max(max, offset);
    }
    y += max + 20;
  }
  y = Math.max(y, ...all.map((a) => (xy[a.id]?.[1] || 0) + 115));
  const current = n.queue.find((i) => b.by[i].kind === tab);
  const width = Math.max(2700, ...Object.values(xy).map(([x]) => x + 235));
  const available = all.filter(
    (a) =>
      !a.disabled &&
      !n.known.includes(a.id) &&
      !n.queue.includes(a.id) &&
      a.requires.every((p) => n.known.includes(p)),
  );
  function jump(a: Def) {
    if (!a || !xy[a.id]) return;
    if (link) {
      select(a);
      return;
    }
    select(a);
    if (tab === "Civic") showFuture(true);
    filter(-1);
    search("");
    const el = scroll.current;
    if (!el) return;
    const [x, top] = xy[a.id],
      next = Math.max(zoom, 0.9);
    magnify(next);
    requestAnimationFrame(() =>
      el.scrollTo(
        Math.max(0, (x + 107) * next - el.clientWidth / 2),
        Math.max(0, (top + 40) * next - el.clientHeight / 2),
      ),
    );
  }
  const state = (a: Def) =>
    n.known.includes(a.id)
      ? "Completed"
      : a.disabled
        ? "Disabled"
        : current === a.id
          ? "Current"
          : n.queue.includes(a.id)
            ? "Queued"
            : a.requires.every((i) => n.known.includes(i))
              ? "Available"
              : "Locked";
  const eta = (cost: number, progress: number) =>
    progress >= cost
      ? "1 turn"
      : rate > 0
        ? Math.ceil((cost - progress) / rate) === 1
          ? "1 turn"
          : Math.ceil((cost - progress) / rate) + " turns"
        : "No income";
  const unavailable = tree
    ? (() => {
        if (n.known.includes(id)) return "Already completed.";
        if (n.queue.includes(id)) return "Already in the research queue.";
        try {
          plan(b, id, n.known);
        } catch (error) {
          return String(error);
        }
        return "";
      })()
    : "";
  const details = JSON.stringify(d, null, 2);
  let form: Def | undefined;
  try {
    const value = JSON.parse(draft || details);
    if (value.id && Array.isArray(value.mods) && Array.isArray(value.requires))
      form = value;
  } catch {}
  function change(patch: Partial<Def>) {
    write(JSON.stringify({ ...form, ...patch }, null, 2));
  }
  return (
    <>
      <div className={tree ? "lineup tree-controls" : "lineup"}>
        {tab === "Civic" && (
          <label>
            <input
              type="checkbox"
              checked={future}
              onChange={(e) => {
                showFuture(e.target.checked);
                if (!e.target.checked) {
                  pick("C1");
                  scroll.current?.scrollTo(0, 0);
                }
              }}
            />
            {P.future}
          </label>
        )}
        {!tree && (
          <select
            value={kind}
            onChange={(e) => {
              const a = b.items.find((x) => x.kind === e.target.value);
              if (a) select(a);
            }}
          >
            {Object.keys(groups).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        )}
        <input
          placeholder={tree ? U.search : labelText("Search by name or ID")}
          value={query}
          onChange={(e) => {
            const value = e.target.value;
            search(value);
            if (tree) filter(-1);
            const q = value.trim().toLowerCase();
            const a =
              b.items
                .filter((x) => x.kind === kind)
                .find(
                  (a) => a.id.toLowerCase() === q || a.name.toLowerCase() === q,
                ) ||
              all.find((a) => findUnlock(a, q)) ||
              all.find((a) => a.name.toLowerCase().includes(q));
            if (tree && q) {
              const found =
                a ??
                b.items.find(
                  (x) =>
                    x.kind === kind &&
                    (x.name.toLowerCase().includes(q) || findUnlock(x, q)),
                );
              if (found) {
                pick(found.id);
                requestAnimationFrame(() => {
                  const el = scroll.current,
                    node = el?.querySelector<HTMLElement>(
                      '[data-tech="' + CSS.escape(found.id) + '"]',
                    );
                  if (el && node)
                    el.scrollTo(
                      node.offsetLeft * zoom - 12,
                      node.offsetTop * zoom - 50,
                    );
                });
              }
            }
          }}
        />
        <select
          aria-label="Research era"
          value={age}
          onChange={(e) => {
            filter(+e.target.value);
            if (tree) search("");
            if (tab === "Civic" && +e.target.value >= 0) showFuture(true);
            scroll.current?.scrollTo(
              Math.max(0, +e.target.value) * 265 * zoom,
              0,
            );
          }}
        >
          <option value={-1}>{labelText("All eras")}</option>
          {b.balance.eras.map((k, i) => (
            <option key={k} value={i}>
              {k}
            </option>
          ))}
        </select>
        {tree ? (
          <>
            <button
              aria-label="Zoom out research"
              onClick={() => magnify(zoom / 1.2)}
            >
              -
            </button>
            <output>{Math.round(zoom * 100)}%</output>
            <button
              aria-label="Zoom in research"
              onClick={() => magnify(zoom * 1.2)}
            >
              +
            </button>
            <button
              onClick={() => {
                const el = scroll.current!;
                magnify(
                  Math.min(
                    (el.clientWidth - 6) / width,
                    (el.clientHeight - 6) / y,
                  ),
                  { x: 0, y: 0 },
                );
                requestAnimationFrame(() => el.scrollTo(0, 0));
              }}
            >
              Fit tree
            </button>
            <button onClick={() => magnify(1)}>Reset zoom</button>
            <button
              onClick={() =>
                current
                  ? jump(b.by[current])
                  : say("No current research. Choose an available advance.")
              }
            >
              Current research
            </button>
            <button
              onClick={() =>
                available.length
                  ? jump(
                      available[(available.indexOf(d) + 1) % available.length],
                    )
                  : say(
                      "No additional advances available. Check your queue and prerequisites.",
                    )
              }
            >
              Next available ({available.length})
            </button>
            {query && !list.length && (
              <small role="status">
                No matching advances or visible unlocks.
              </small>
            )}
            {msg && <small role="status">{msg}</small>}
            <button
              className={layout ? "sel" : ""}
              onClick={() => arrange(!layout)}
            >
              {labelText("Move nodes")}
            </button>
            <button onClick={() => connect(!link)}>
              {link ? labelText("Select prerequisite") : labelText("± Link")}
            </button>
            <b>
              +{rate.toFixed(1)} {labelText("/ turn")}
            </b>
          </>
        ) : (
          <select onChange={(e) => order(e.target.value)}>
            <option value="id">{labelText("ID")}</option>
            <option value="cost">{labelText("Cost")}</option>
            <option value="name">{labelText("Name")}</option>
          </select>
        )}
        {edit && (
          <>
            <button onClick={() => write(JSON.stringify(b.balance, null, 2))}>
              {labelText("Formulas")}
            </button>
            <button onClick={() => download("rules.json", clean(b))}>
              {labelText("↓ JSON")}
            </button>
            <button
              onClick={() =>
                download(
                  kind + ".csv",
                  [
                    "id,name,cost,info,requires,mods",
                    ...list.map((a) =>
                      [
                        a.id,
                        a.name,
                        a.cost,
                        a.info,
                        a.requires.join(" "),
                        JSON.stringify(a.mods),
                      ]
                        .map((x) => '"' + String(x).replaceAll('"', '""') + '"')
                        .join(","),
                    ),
                  ].join("\n"),
                )
              }
            >
              {labelText("↓ CSV")}
            </button>
            <label>
              {labelText("↑ JSON")}
              <input
                type="file"
                hidden
                accept=".json"
                onChange={async (e) => {
                  const text = await e.target.files?.[0]?.text();
                  if (text) guard(() => save(registry(JSON.parse(text))));
                }}
              />
            </label>
            <button onClick={() => guard(reset)}>{labelText("Reset")}</button>
          </>
        )}
      </div>
      <div className={tree ? "duo research-workspace" : "duo"}>
        {tree ? (
          <div
            className="treeview"
            ref={scroll}
            {...gestures}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              const el = e.currentTarget,
                r = el.getBoundingClientRect(),
                a = b.by[e.dataTransfer.getData("text")];
              if (a && layout)
                guard(() =>
                  replace({
                    ...a,
                    x: Math.max(
                      0,
                      (e.clientX - r.left + el.scrollLeft) / zoom - 95,
                    ),
                    y: Math.max(
                      45,
                      (e.clientY - r.top + el.scrollTop) / zoom - 35,
                    ),
                  }),
                );
            }}
          >
            <div
              style={{
                width: width * zoom,
                height: y * zoom,
                overflow: "hidden",
              }}
            >
              <div
                className="parchment"
                style={{
                  transform: "scale(" + zoom + ")",
                  width,
                  height: y,
                }}
              >
                {b.balance.eras.map((a, i) =>
                  kind === "Religion" || !byEra[i].length ? (
                    <b key={i} style={{ left: i * 265 + 16 }}>
                      {kind === "Religion" ? "Stage " + (i + 1) : a}
                    </b>
                  ) : (
                    <details
                      key={i}
                      className="era-box"
                      style={{ left: i * 265 + 14 }}
                    >
                      <summary title={U.era}>
                        {a} <span>+{byEra[i].length}</span>
                      </summary>
                      <div>
                        <small>{U.eraNote}</small>
                        {byEra[i].map((x) => (
                          <span key={x.id}>
                            <GameIcon
                              src={icon(x.item!)}
                              alt=""
                              draggable={false}
                            />
                            {x.name}
                            <small>{x.kind}</small>
                          </span>
                        ))}
                      </div>
                    </details>
                  ),
                )}
                <svg width={width} height={y}>
                  {all.map((a) =>
                    a.requires.map((p) => {
                      if (!xy[p] || !xy[a.id]) return null;
                      const [x, y] = xy[p],
                        [u, v] = xy[a.id];
                      return (
                        <path
                          key={p + a.id}
                          d={`M${x + 215} ${y + 30} C${x + 265} ${y + 30} ${u - 50} ${v + 30} ${u} ${v + 30}`}
                          stroke={
                            (chain.has(p) &&
                              (chain.has(a.id) || a.id === id)) ||
                            p === id
                              ? "#eec375"
                              : "#365062"
                          }
                          strokeWidth={chain.has(p) || p === id ? 3.5 : 1.6}
                          strokeDasharray={
                            n.known.includes(p) ? undefined : "7 3"
                          }
                          fill="none"
                        />
                      );
                    }),
                  )}
                </svg>
                {all.map((a) => {
                  const cost = price(w, g, b, n, a),
                    progress = current === a.id ? points : 0;
                  return (
                    <button
                      key={a.id}
                      data-tech={a.id}
                      data-state={state(a)}
                      title={
                        state(a) +
                        " / " +
                        a.name +
                        " / " +
                        a.requires.map((k) => b.by[k].name).join(", ")
                      }
                      draggable={layout}
                      onDragStart={(e) => e.dataTransfer.setData("text", a.id)}
                      className={
                        (badges(a).length ? "has-unlocks " : "") +
                        (a.id === id ? "sel " : "") +
                        (n.known.includes(a.id)
                          ? "done"
                          : n.queue.includes(a.id)
                            ? "pending"
                            : a.requires.every((i) => n.known.includes(i))
                              ? ""
                              : "locked")
                      }
                      style={{
                        left: xy[a.id]?.[0],
                        top: xy[a.id]?.[1],
                        opacity: matches(a) ? 1 : 0.22,
                      }}
                      onClick={() => select(a)}
                    >
                      <GameIcon src={icon(a)} alt="" />
                      <span>
                        {a.name}
                        <small>
                          {n.known.includes(a.id)
                            ? labelText("✓ Completed")
                            : state(a) +
                              " / " +
                              (boosted(w, g, n, a, b) ? "\u26a1 " : "") +
                              cost +
                              " / " +
                              eta(cost, progress)}
                        </small>
                      </span>
                      {superseded(n, a.id) ? (
                        <span className="unlock-strip">
                          {P.retired} {b.by[superseded(n, a.id)!]?.name}
                        </span>
                      ) : (
                        <Badges items={badges(a)} />
                      )}
                      <progress value={progress} max={cost || 1} />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="cards">
            {list.map((a) => (
              <button
                className={a.id === id ? "sel" : ""}
                key={a.id}
                onClick={() => select(a)}
              >
                <Card d={a} />
              </button>
            ))}
          </div>
        )}
        <section key={tree ? id : "details"}>
          <h2>
            <GameIcon src={icon(d)} alt="" />
            {d.name}
          </h2>
          {edit ? (
            <>
              <div className="lineup">
                <button
                  onClick={() =>
                    write(
                      JSON.stringify(
                        { ...d, id: "X" + Date.now(), name: d.name + " II" },
                        null,
                        2,
                      ),
                    )
                  }
                >
                  {labelText("Duplicate")}
                </button>
                <button
                  onClick={() =>
                    write(
                      JSON.stringify(
                        {
                          id: "X" + Date.now(),
                          name: "New entry",
                          kind,
                          info: "",
                          cost: 10,
                          mods: [],
                          requires: [],
                          era: 0,
                        },
                        null,
                        2,
                      ),
                    )
                  }
                >
                  {labelText("＋ Create")}
                </button>
              </div>
              {form && (
                <div className="quickedit">
                  <label>
                    {labelText("Name")}
                    <input
                      value={form.name}
                      onChange={(e) => change({ name: e.target.value })}
                    />
                  </label>
                  <label>
                    {labelText("Cost")}
                    <input
                      type="number"
                      min={0}
                      value={form.cost}
                      onChange={(e) => change({ cost: +e.target.value })}
                    />
                  </label>
                  <label>
                    {labelText("Era")}
                    <select
                      value={form.era}
                      onChange={(e) => change({ era: +e.target.value })}
                    >
                      {b.balance.eras.map((v, i) => (
                        <option value={i} key={i}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {labelText("Disable")}
                    <input
                      type="checkbox"
                      checked={!!form.disabled}
                      onChange={(e) => change({ disabled: e.target.checked })}
                    />
                  </label>
                  <label>
                    {labelText("Description")}
                    <input
                      value={form.info}
                      onChange={(e) => change({ info: e.target.value })}
                    />
                  </label>
                  <label>
                    {labelText("Prerequisites")}
                    <select
                      value=""
                      onChange={(e) =>
                        change({
                          requires: [...form!.requires, e.target.value],
                        })
                      }
                    >
                      <option value="" disabled>
                        {labelText("＋ Add")}
                      </option>
                      {b.items
                        .filter(
                          (x) =>
                            x.id !== form!.id &&
                            !form!.requires.includes(x.id) &&
                            tracks.includes(x.kind),
                        )
                        .map((x) => (
                          <option value={x.id} key={x.id}>
                            {x.id} · {x.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  {form.requires.map((i) => (
                    <button
                      key={i}
                      onClick={() =>
                        change({
                          requires: form!.requires.filter((x) => x !== i),
                        })
                      }
                    >
                      {i} ×
                    </button>
                  ))}
                  {form.mods.map((m, i) => (
                    <div key={i} className="lineup">
                      <span>
                        {m?.key} {m?.op}
                      </span>
                      <input
                        type="number"
                        step="any"
                        value={m?.value ?? 0}
                        onChange={(e) =>
                          change({
                            mods: form!.mods.map((a, j) =>
                              i === j ? { ...a, value: +e.target.value } : a,
                            ),
                          })
                        }
                      />
                      <button
                        onClick={() =>
                          change({ mods: form!.mods.filter((_, j) => j !== i) })
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() =>
                      change({
                        mods: [
                          ...form!.mods,
                          { key: "Food", op: "+", value: 1 },
                        ],
                      })
                    }
                  >
                    {labelText("＋ Modifier")}
                  </button>
                </div>
              )}
              <details open={!form}>
                <summary>{labelText("JSON · all fields")}</summary>
                <textarea
                  value={draft || details}
                  onChange={(e) => write(e.target.value)}
                  spellCheck={false}
                />
              </details>
              <button
                className="primary"
                onClick={() =>
                  guard(() => {
                    const a = JSON.parse(draft || details);
                    if (a.eras) save(registry({ ...b, balance: a }));
                    else {
                      replace(a);
                      pick(a.id);
                    }
                    write("");
                  })
                }
              >
                {labelText("Apply")}
              </button>
              <input value={version} onChange={(e) => label(e.target.value)} />
              <button
                onClick={() =>
                  guard(() =>
                    localStorage.setItem(
                      "book." + version,
                      JSON.stringify(clean(b)),
                    ),
                  )
                }
              >
                {labelText("Save ruleset")}
              </button>
              <button
                onClick={() =>
                  guard(() =>
                    save(
                      registry(
                        JSON.parse(
                          localStorage.getItem("book." + version) || "",
                        ),
                      ),
                    ),
                  )
                }
              >
                {labelText("Load")}
              </button>
              <button
                onClick={() => {
                  const v = localStorage.getItem("book." + version);
                  const previous = v ? registry(JSON.parse(v)) : null;
                  say(
                    v
                      ? "Changes " +
                          b.items
                            .filter(
                              (a) =>
                                JSON.stringify(a) !==
                                JSON.stringify(previous?.by[a.id]),
                            )
                            .map((a) => a.id)
                            .join(", ")
                      : labelText("Version not found"),
                  );
                }}
              >
                {labelText("Compare")}
              </button>
            </>
          ) : (
            <>
              <p>
                {tree && (
                  <strong>
                    {state(d)} /{" "}
                    {n.known.includes(d.id)
                      ? "Completed"
                      : eta(
                          price(w, g, b, n, d),
                          current === id ? points : 0,
                        )}{" "}
                    /{" "}
                  </strong>
                )}
                {b.balance.eras[d.era]} · {tree ? price(w, g, b, n, d) : d.cost}{" "}
                ◈
              </p>
              {tree && (
                <Unlocks
                  retired={(item) => replacement(w, g, b, n, city, item)}
                  items={
                    superseded(n, d.id)
                      ? badges(d).filter((x) => x.kind !== S.bonus)
                      : badges(d)
                  }
                  era={kind === "Religion" ? [] : byEra[d.era]}
                  d={d}
                  b={b}
                  n={n}
                  c={city}
                />
              )}
              {d.kind === "Wonder" ? (
                <WonderReport w={w} g={g} b={b} n={n} d={d} />
              ) : (
                d.kind !== "Tech" && d.kind !== "Civic" && <p>{d.info}</p>
              )}
              {mountedGuide(d) && (
                <section>
                  <strong>{unitLine(b, d)}</strong>
                  <p>
                    {mountedGuide(d)} {d.resource} {d.secondary}
                  </p>
                  <small>
                    Defense {d.str} / Ranged {d.ranged} / Range {d.range} /
                    Movement {d.move}
                  </small>
                </section>
              )}
              {d.kind === "Unit" && <p>{guide(d)}</p>}
              <p>{d.history}</p>
              {superseded(n, d.id) && (
                <p>
                  {P.retired} {b.by[superseded(n, d.id)!]?.name}
                </p>
              )}
              {d.kind !== "Wonder" &&
                d.mods
                  .filter(
                    (m) =>
                      !superseded(n, d.id) ||
                      m.key === (d.kind === "Tech" ? "Science" : "Culture"),
                  )
                  .map((m, j) => (
                    <small key={j}>
                      {m.key} {m.op === "%" ? m.value + "%" : m.op + m.value}{" "}
                      {m.condition}
                    </small>
                  ))}
              {d.boost && (
                <p>
                  ⚡ {d.boost} · −{d.discount}%
                </p>
              )}
              {tree && (
                <>
                  <button
                    className="primary"
                    disabled={!!unavailable}
                    title={unavailable}
                    onClick={() =>
                      guard(() => {
                        plan(b, id, n.known);
                        play((v) => enqueue(b, v.nations[0], id));
                      })
                    }
                  >
                    {labelText("Queue with prerequisites")}
                  </button>
                  {unavailable && <small>{unavailable}</small>}
                  {!n.known.includes(id) && (
                    <small>
                      Estimate at current income, excluding earlier queue items
                      and prerequisites.
                    </small>
                  )}
                  <h3>{labelText("Queue")}</h3>
                  {n.queue
                    .filter((i) => b.by[i].kind === tab)
                    .map((i) => (
                      <button
                        key={i}
                        onClick={() =>
                          tree && xy[i] ? jump(b.by[i]) : select(b.by[i])
                        }
                      >
                        {b.by[i].name}
                      </button>
                    ))}
                  <button
                    onClick={() =>
                      play((v) => {
                        v.nations[0].queue = v.nations[0].queue.filter(
                          (i) => b.by[i].kind !== tab,
                        );
                      })
                    }
                  >
                    {labelText("Clear")}
                  </button>
                </>
              )}
              <h3>{labelText("Requires")}</h3>
              {d.requires.map((i) => (
                <button
                  key={i}
                  onClick={() =>
                    tree && xy[i] ? jump(b.by[i]) : select(b.by[i])
                  }
                >
                  {b.by[i].name}
                </button>
              ))}
              <h3>{tree ? U.later : labelText("Unlocks")}</h3>
              {b.items
                .filter(
                  (a) =>
                    ((!tree || (a.kind === tab && !a.disabled)) &&
                      a.requires.includes(id) &&
                      visible(a)) ||
                    (!tree && d.upgrade === a.id),
                )
                .map((a) => (
                  <button key={a.id} onClick={() => select(a)}>
                    {a.name}
                  </button>
                ))}
            </>
          )}
          {!tree && msg && <p>{msg}</p>}
        </section>
      </div>
    </>
  );
}
