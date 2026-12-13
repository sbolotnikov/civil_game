import { Seal } from "./illustrations/Seal";
import { useState } from "react";
import {
  catalogSchema,
  createDefinition,
  definition,
  Definition,
  definitions,
} from "./engine/catalog";
import { World } from "./engine/model";
import { terrains } from "./engine/data";
import { pixel } from "./engine/hex";
import { set } from "./editor";
export function Catalog({ w, close }: { w: World; close: () => void }) {
  const [d, edit] = useState<Definition | null>(null),
    [q, search] = useState("");
  const list = definitions(w);
  function apply(custom: Definition[]) {
    const result = catalogSchema.safeParse(custom);
    if (!result.success)
      return set({
        message: "Invalid definition. Check names, ranges and terrain.",
      });
    w.custom = result.data;
    set((s) => ({ revision: s.revision + 1, message: "Definitions saved" }));
    edit(null);
  }
  if (!d)
    return (
      <>
        <div className="flex flex-wrap gap-1 mb-2">
          {(["Resource", "Wonder"] as const).map((k) => (
            <button key={k} onClick={() => edit(createDefinition("", k))}>
              New {k}
            </button>
          ))}
          <button
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(new Blob([JSON.stringify(list)]));
              a.download = "catalog.json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 2000);
            }}
          >
            Export catalog
          </button>
          <label className="cursor-pointer p-2">
            Import
            <input
              type="file"
              hidden
              accept=".json"
              onChange={async (e) => {
                try {
                  const f = e.target.files?.[0];
                  if (f) apply(JSON.parse(await f.text()));
                } catch {
                  set({ message: "Invalid catalog" });
                }
              }}
            />
          </label>
        </div>
        <input
          placeholder="Search resources and wonders"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {list
          .filter((a) =>
            (a.name + a.category + a.kind)
              .toLowerCase()
              .includes(q.toLowerCase()),
          )
          .map((a) => (
            <button className="bar entry" key={a.name} onClick={() => edit(a)}>
              <Seal name={a.name} kind={a.kind} scene={a.kind === "Wonder"} />
              {a.name}
              <small>
                {a.enabled ? a.category : "Disabled"} · {a.kind}
              </small>
            </button>
          ))}
      </>
    );
  const patch = (p: Partial<Definition>) => edit({ ...d, ...p });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        apply([...w.custom.filter((a) => a.name !== d.name), d]);
      }}
    >
      {d.name && (
        <div className="art-focus">
          <Seal name={d.name} kind={d.kind} scene={d.kind === "Wonder"} />
          <strong>{d.name}</strong>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            "name",
            "category",
            "description",
            "technology",
            "improvement",
            "neighbor",
            "weight",
            "spacing",
            "minTemp",
            "maxTemp",
            "minMoisture",
            "maxMoisture",
            "food",
            "production",
            "gold",
            "trade",
          ] as const
        ).map((k) => (
          <label key={k}>
            {k}
            <input
              type={typeof d[k] === "number" ? "number" : "text"}
              value={d[k]}
              onChange={(e) =>
                patch({
                  [k]:
                    typeof d[k] === "number" ? +e.target.value : e.target.value,
                })
              }
            />
          </label>
        ))}
        {(["enabled", "passable"] as const).map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={d[k]}
              onChange={(e) => patch({ [k]: e.target.checked })}
            />
            {k}
          </label>
        ))}
      </div>
      <fieldset>
        <legend>Allowed terrain</legend>
        {terrains.map((f) => (
          <label key={f}>
            <input
              type="checkbox"
              checked={d.terrain.includes(f)}
              onChange={() =>
                patch({
                  terrain: d.terrain.includes(f)
                    ? d.terrain.filter((a) => a !== f)
                    : d.terrain.concat(f),
                })
              }
            />
            {f}
          </label>
        ))}
      </fieldset>
      {(["relief", "required", "excluded"] as const).map((k) => (
        <label key={k}>
          {k} · comma separated
          <input
            defaultValue={d[k].join(", ")}
            onChange={(e) =>
              patch({
                [k]: e.target.value
                  .split(",")
                  .map((a) => a.trim())
                  .filter(Boolean),
              })
            }
          />
        </label>
      ))}
      {d.kind === "Wonder" && (
        <>
          <p>Footprint · {d.footprint.length} occupied hexes</p>
          <svg viewBox="-7 -6 14 12" height="210" className="mx-auto">
            {Array.from({ length: 49 }, (_, i) => {
              const q = (i % 7) - 3,
                r = Math.floor(i / 7) - 3,
                { x, y } = pixel({ q, r });
              const on = d.footprint.some((a) => a.q === q && a.r === r);
              return (
                Math.abs(q + r) <= 3 && (
                  <path
                    className="cursor-pointer"
                    key={i}
                    d="M0 -1L.866 -.5V.5L0 1 -.866 .5V-.5Z"
                    transform={"translate(" + x + " " + y + ") scale(.94)"}
                    fill={on ? "#6bd9ac" : "#344561"}
                    onClick={() => {
                      if (q || r)
                        patch({
                          footprint: on
                            ? d.footprint.filter((a) => a.q !== q || a.r !== r)
                            : d.footprint.concat({ q, r }),
                        });
                    }}
                  />
                )
              );
            })}
          </svg>
        </>
      )}
      <button type="button" onClick={() => edit(null)}>
        Back
      </button>
      <button className="gold" disabled={!definition.safeParse(d).success}>
        Save definition
      </button>
    </form>
  );
}
