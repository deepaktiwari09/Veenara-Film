import { useState, useMemo } from "react";
import {
  scopes,
  inherit,
  carry,
  continueWorld,
  type Scope,
} from "./continuity";
import { type Clip } from "./model";
import { ShotPreview } from "./ShotPreview";
export function Continuity({
  clips,
  index,
  apply,
}: {
  clips: Clip[];
  index: number;
  apply: (source: number, start: number, end: number, scope: Scope) => void;
}) {
  const [source, pick] = useState(index),
    [start, first] = useState(Math.min(index + 1, clips.length - 1)),
    [end, last] = useState(clips.length - 1),
    [scope, mode] = useState<Scope>(scopes[0]);
  const [at, seek] = useState(0),
    [before, compare] = useState(false);
  const preview = clips[start].scene;
  const changed = useMemo(
    () =>
      carry(
        clips.map((c) => ({ ...c, versions: [] })),
        source,
        start,
        end,
        scope,
      ),
    [clips, source, start, end, scope],
  );
  const select = (
    label: string,
    value: number,
    update: (v: number) => void,
  ) => (
    <label>
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => {
          update(+e.target.value);
          seek(0);
        }}
      >
        {clips.map((c, i) => (
          <option
            key={c.id}
            disabled={label === "Source" && !!c.media}
            value={i}
          >
            {i + 1} · {c.scene.title}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="cast-studio">
      <div>
        <ShotPreview
          key={start}
          scene={
            before || !changed.includes(start)
              ? preview
              : {
                  ...preview,
                  ...(scope === "Continue final world"
                    ? continueWorld(clips[source])
                    : inherit(clips[source].scene, preview, scope)),
                }
          }
          at={at}
          seek={seek}
        />
        <label>
          Show original first destination
          <input
            type="checkbox"
            checked={before}
            onChange={(e) => compare(e.target.checked)}
          />
        </label>
      </div>
      <div>
        {select("Source", source, pick)}
        {select("First destination", start, (i) => {
          first(i);
          last(Math.max(i, end));
        })}
        {select("Last destination", end, (i) => {
          last(i);
          first(Math.min(i, start));
        })}
        <label>
          Inherit
          <select
            aria-label="Inherit"
            value={scope}
            onChange={(e) => mode(e.target.value as Scope)}
          >
            {scopes.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <p>
          Location includes lighting and weather. Layers replace the hierarchy.
          Matching objects updates placement, visibility and damage for shared
          IDs with the same parent.
        </p>
        <p>
          Copies are independent. Source, locked environments, movies and
          unchanged shots are skipped.
        </p>
        <p role="status">
          Shots to revise: {changed.map((i) => i + 1).join(", ") || "None"}
        </p>
        <button
          className="accent"
          disabled={!changed.length}
          onClick={() => apply(source, start, end, scope)}
        >
          Apply continuity
        </button>
      </div>
    </div>
  );
}
