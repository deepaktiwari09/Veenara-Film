import { useMemo, useState } from "react";
import { variations, type Take } from "./takes";
import type { Clip, Protection, Group } from "./model";
import { selective } from "./regeneration";
export function Variations({
  clip: c,
  locks,
  render,
  save,
}: {
  clip: Clip;
  locks: Protection[];
  render: (s: Clip["scene"], at: number) => React.ReactNode;
  save: (takes: Take[], apply?: Take) => void;
}) {
  const [saved, set] = useState<Take[]>(c.takes ?? []),
    [parent, branch] = useState(""),
    [round, next] = useState(0),
    [index, select] = useState(0),
    [frame, seek] = useState(c.start);
  const base = saved.find((v) => v.id === parent);
  const options = useMemo(
    () => variations(c, base, locks, round),
    [c, base, locks, round],
  );
  const targets: Group[] = ["Camera", "Environment", "Performance"];
  const [selected, change] = useState<Group[]>(targets);
  const all = [...options, ...saved],
    take = selective(c, all[index], selected, locks);
  const kept = index < options.length ? [...saved, take] : saved;
  return (
    <div>
      <div
        className="cast-studio"
        style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}
      >
        <div>
          <p>Branch from</p>
          <select
            aria-label="Branch"
            value={parent}
            onChange={(e) => {
              branch(e.target.value);
              select(0);
            }}
          >
            <option value="">Current clip</option>
            {saved.map((v, i) => (
              <option key={v.id} value={v.id}>
                {i + 1} · {v.name}
              </option>
            ))}
          </select>
          {render(
            { ...(base?.scene ?? c.scene), frames: c.scene.frames },
            frame,
          )}
        </div>
        <div>
          <p>Compare take</p>
          <select
            aria-label="Take"
            value={index}
            onChange={(e) => select(+e.target.value)}
          >
            {all.map((v, i) => (
              <option key={v.id} value={i}>
                {i < 3 ? "New" : `Saved ${i - 2}`} · {v.name}
              </option>
            ))}
          </select>
          {render(take.scene, frame)}
        </div>
      </div>
      <fieldset>
        <legend>Regenerate only</legend>
        {targets.map((g) => (
          <label key={g}>
            {g}
            <input
              type="checkbox"
              aria-label={g}
              disabled={c.locks.includes(g) || locks.includes(g)}
              checked={
                selected.includes(g) &&
                !c.locks.includes(g) &&
                !locks.includes(g)
              }
              onChange={(e) =>
                change(
                  e.target.checked
                    ? [...selected, g]
                    : selected.filter((v) => v !== g),
                )
              }
            />
          </label>
        ))}
      </fieldset>
      <label>
        Source frame {frame}
        <input
          type="range"
          min={c.start}
          max={c.end - 1}
          value={frame}
          onChange={(e) => seek(+e.target.value)}
        />
      </label>
      <p>
        {take.scene.direction} · {take.scene.mood} · {take.scene.weather} ·{" "}
        {take.scene.cameraMove}. Locked groups stay fixed in new generations.
      </p>
      <button
        onClick={() => {
          next(round + 1);
          select(0);
        }}
      >
        Generate three more
      </button>
      <button
        disabled={index >= 3}
        onClick={() => {
          set(kept);
          branch(take.id);
          next(round + 1);
          select(0);
        }}
      >
        Keep and branch
      </button>
      <button onClick={() => save(kept)}>Save takes</button>
      <button className="accent" onClick={() => save(kept, take)}>
        Apply take
      </button>
    </div>
  );
}
