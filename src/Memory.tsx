import { useState } from "react";
import { fields, effective } from "./creative";
import {
  protections,
  type Library,
  type Project,
  type Timeline,
  type Clip,
  type Profile,
} from "./model";

type Props = {
  lib: Library;
  p: Project;
  t: Timeline;
  c: Clip;
  edit: (
    fn: (lib: Library, p: Project, t: Timeline, c: Clip) => void,
  ) => boolean;
};
export function Memory({ lib, p, t, c, edit }: Props) {
  const [scope, choose] = useState("Project");
  const creator = scope === "Creator";
  const locked = p.locks?.includes("Bible");
  const info = creator ? lib.creator : p.profile;
  return (
    <>
      <div className="row">
        {["Creator", "Project"].map((s) => (
          <button
            key={s}
            aria-pressed={scope === s}
            className={scope === s ? "active" : ""}
            onClick={() => choose(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <p>
        {creator
          ? "Defaults shared across projects on this device."
          : "Blank fields inherit creator defaults. Project overrides travel with packed projects."}
      </p>
      {(Object.keys(fields) as (keyof Profile)[]).map((k) => (
        <label className="memory" key={k}>
          {fields[k]}
          <textarea
            rows={2}
            value={info?.[k] ?? ""}
            disabled={!creator && locked}
            placeholder={creator ? "" : lib.creator?.[k] || "Inherit"}
            onChange={(e) =>
              edit((l, p) => {
                const target = creator
                  ? (l.creator ??= {})
                  : (p.profile ??= {});
                target[k] = e.target.value;
              })
            }
          />
        </label>
      ))}
      <h4>Continuity</h4>
      <label className="memory">
        Project bible
        <textarea
          disabled={locked}
          value={p.bible}
          onChange={(e) => edit((_, p) => (p.bible = e.target.value))}
        />
      </label>
      <label className="memory">
        Series canon
        <textarea
          disabled={locked}
          value={p.series ?? ""}
          onChange={(e) => edit((_, p) => (p.series = e.target.value))}
        />
      </label>
      <label className="memory">
        Timeline · {t.name}
        <textarea
          value={t.memory ?? ""}
          onChange={(e) => edit((_, __, t) => (t.memory = e.target.value))}
        />
      </label>
      <label className="memory">
        Shot · {c.scene.title}
        <textarea
          value={c.memory ?? ""}
          onChange={(e) => edit((_, __, ___, c) => (c.memory = e.target.value))}
        />
      </label>
      <details>
        <summary>Active preferences</summary>
        <pre>{JSON.stringify(effective(lib.creator, p.profile), null, 2)}</pre>
      </details>
      <h4>Project locks</h4>
      <p>
        Protect existing shots across all timelines. Sequence also freezes shot
        order and additions. Written preferences guide the agent; locks enforce
        edits.
      </p>
      {protections.options.map((key) => (
        <label className="protection" key={key}>
          <input
            type="checkbox"
            checked={p.locks?.includes(key) ?? false}
            onChange={(e) =>
              edit(
                (_, p) =>
                  (p.locks = e.target.checked
                    ? [...(p.locks ?? []), key]
                    : (p.locks ?? []).filter((v) => v !== key)),
              )
            }
          />
          {key}
        </label>
      ))}
    </>
  );
}
