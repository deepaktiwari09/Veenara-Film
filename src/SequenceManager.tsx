import { useState } from "react";
import { type Project, total } from "./model";
export type SequenceAction =
  "Duplicate" | "Compound" | "Nest" | "Refresh" | "Open";
export function SequenceManager({
  p,
  ti,
  index,
  run,
}: {
  p: Project;
  ti: number;
  index: number;
  run: (
    action: SequenceAction,
    name: string,
    source: number,
    last: number,
  ) => void;
}) {
  const t = p.timelines[ti],
    linked = t.clips[index].nested;
  const [name, set] = useState(t.name + " copy"),
    [last, end] = useState(Math.min(index + 1, t.clips.length - 1)),
    [source, pick] = useState(ti === 0 ? 1 : 0);
  const act = (a: SequenceAction) =>
    run(
      a,
      name.trim(),
      a === "Open" || a === "Refresh" ? linked! : source,
      last,
    );
  return (
    <div>
      <p>
        {t.name} · {total(t.clips)} frames · {t.clips.length} shots
      </p>
      {linked !== undefined && (
        <>
          <p>Linked to {p.timelines[linked]?.name}</p>
          <button onClick={() => act("Open")}>Open source</button>
          <button onClick={() => act("Refresh")}>Refresh nested clip</button>
        </>
      )}
      <label>
        New sequence name
        <input
          aria-label="Name"
          value={name}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button disabled={!name.trim()} onClick={() => act("Duplicate")}>
        Duplicate timeline
      </button>
      <p>Group V1 from shot {index + 1}. Other lanes remain in the parent.</p>
      <label>
        Through
        <select
          aria-label="Through"
          value={last}
          onChange={(e) => end(+e.target.value)}
        >
          {t.clips.map(
            (c, i) =>
              i > index && (
                <option key={c.id} value={i}>
                  {i + 1} · {c.scene.title}
                </option>
              ),
          )}
        </select>
      </label>
      <button
        disabled={last <= index || !name.trim()}
        onClick={() => act("Compound")}
      >
        Create compound clip
      </button>
      {p.timelines.length > 1 && (
        <>
          <label>
            Source
            <select
              aria-label="Source"
              value={source}
              onChange={(e) => pick(+e.target.value)}
            >
              {p.timelines.map(
                (a, i) =>
                  i !== ti && (
                    <option key={i} value={i}>
                      {a.name} · {total(a.clips)}f
                    </option>
                  ),
              )}
            </select>
          </label>
          <button onClick={() => act("Nest")}>Nest after selection</button>
        </>
      )}
      <p>
        Nested clips use a rendered snapshot. Edit the source timeline, then
        refresh the parent clip to accept the changes.
      </p>
    </div>
  );
}
