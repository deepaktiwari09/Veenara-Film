import { useState, type ReactNode } from "react";
import { sourceAt, type MapPoint } from "./engine/remap";
import type { Clip } from "./model";
export function SpeedStudio({
  c,
  at,
  preview,
  save,
}: {
  c: Clip;
  at: number;
  preview: (frame: number) => ReactNode;
  save: (map?: MapPoint[]) => void;
}) {
  const [points, set] = useState(c.timeMap ?? []),
    [f, seek] = useState(at);
  const first = c.start,
    last = c.end - 1;
  const source = sourceAt({ ...c, timeMap: points }, f);
  function preset(a: number, b: number, smooth = false) {
    set(
      first === last
        ? [{ at: first, source: a, smooth }]
        : [
            { at: first, source: a, smooth },
            { at: last, source: b, smooth },
          ],
    );
  }
  const current = points.find((v) => v.at === f);
  function put(n: number, smooth = current?.smooth ?? false) {
    set(
      [...points.filter((v) => v.at !== f), { at: f, source: n, smooth }].sort(
        (a, b) => a.at - b.at,
      ),
    );
  }
  return (
    <div>
      <div
        style={{
          position: "relative",
          height: 200,
          display: "grid",
          placeItems: "center",
          overflow: "hidden",
        }}
      >
        {preview(source)}
      </div>
      <p>
        Output F{f - first} → Source F{source} · fixed duration
      </p>
      <button onClick={() => preset(last, first)}>Reverse</button>
      <button onClick={() => preset(source, source)}>Freeze</button>
      <button onClick={() => preset(first, last, true)}>Speed ramp</button>
      <button onClick={() => set([])}>Normal speed</button>
      <label>
        Output
        <input
          type="range"
          aria-label="Output"
          value={f}
          min={first}
          max={last}
          onChange={(e) => seek(+e.target.value)}
        />
      </label>
      <label>
        Source
        <input
          type="range"
          aria-label="Source"
          value={source}
          min={0}
          max={c.scene.frames - 1}
          onChange={(e) => put(+e.target.value)}
        />
      </label>
      <label>
        Smooth outgoing speed
        <input
          type="checkbox"
          checked={current?.smooth ?? false}
          onChange={(e) => put(source, e.target.checked)}
        />
      </label>
      <button onClick={() => put(source)}>Pin source</button>
      <button
        disabled={!current}
        onClick={() => set(points.filter((a) => a !== current))}
      >
        Delete pin
      </button>
      <div>
        {points.map((v) => (
          <button
            key={v.at}
            disabled={v.at < first || v.at > last}
            onClick={() => seek(v.at)}
          >
            F{v.at - first} → {v.source}
          </button>
        ))}
      </div>
      <button
        className="accent"
        onClick={() => save(points.length ? points : undefined)}
      >
        Apply speed
      </button>
    </div>
  );
}
