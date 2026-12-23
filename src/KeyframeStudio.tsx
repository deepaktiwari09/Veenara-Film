import { useState, type ReactNode } from "react";
import { evaluate, modes, styleAt, type Key } from "./engine/curves";
import type { Clip } from "./model";
const fields = [
  ["x", -200, 200, 1],
  ["y", -200, 200, 1],
  ["scale", 0.01, 5, 0.01],
  ["rotation", -1080, 1080, 1],
  ["opacity", 0, 1, 0.01],
  ["a", 0, 1, 0.01],
  ["b", 0, 1, 0.01],
] as const;
export function KeyframeStudio({
  clip: c,
  local,
  ratio,
  preview,
  save,
}: {
  clip: Clip;
  local: number;
  ratio: string;
  preview: (at: number) => ReactNode;
  save: (keys: Key[]) => void;
}) {
  const [keys, set] = useState(c.keys ?? []),
    [at, seek] = useState(local),
    [field, select] = useState<"x" | "y" | "scale" | "rotation" | "opacity">(
      "x",
    );
  const k = evaluate(keys, at),
    span = Math.max(1, c.end - c.start - 1);
  function patch(change: Partial<Key>) {
    set(
      [...keys.filter((v) => v.at !== at), { ...k, ...change }].sort(
        (a, b) => a.at - b.at,
      ),
    );
  }
  const values = Array.from(
    { length: 201 },
    (_, i) => evaluate(keys, c.start + (i * span) / 200)[field],
  );
  const min = Math.min(...values),
    max = Math.max(...values);
  return (
    <div className="cast-studio">
      <div>
        <div className="stage" style={{ height: 300 }}>
          <div
            className="picture"
            style={{
              margin: "auto",
              height: "100%",
              aspectRatio: ratio,
              overflow: "hidden",
              background: "black",
            }}
          >
            <div
              style={{ position: "absolute", inset: 0, ...styleAt(keys, at) }}
            >
              {preview(at)}
            </div>
          </div>
        </div>
        <label>
          Source F{at}
          <input
            aria-label="Frame"
            type="range"
            min={c.start}
            max={c.end - 1}
            value={at}
            onChange={(e) => seek(+e.target.value)}
          />
        </label>
        <svg
          viewBox="0 0 200 70"
          style={{ width: "100%", background: "#101726" }}
          aria-label={`${field} curve`}
        >
          <polyline
            points={values
              .map(
                (v, i) =>
                  `${i},${max === min ? 35 : 64 - ((v - min) * 58) / (max - min)}`,
              )
              .join(" ")}
            fill="none"
            stroke="#70e3cf"
          />
          <path d={`M${((at - c.start) * 200) / span} 0v70`} stroke="#ffcd78" />
        </svg>
        <p>
          {field} · {min.toFixed(2)} to {max.toFixed(2)}
        </p>
        {keys.map((v) => (
          <button
            key={v.at}
            disabled={v.at < c.start || v.at >= c.end}
            onClick={() => seek(v.at)}
          >
            F{v.at}
          </button>
        ))}
      </div>
      <div>
        <button onClick={() => patch({})}>Set key</button>
        <button
          disabled={!keys.some((v) => v.at === at)}
          onClick={() => set(keys.filter((v) => v.at !== at))}
        >
          Delete key
        </button>
        <label>
          Outgoing
          <select
            aria-label="Interpolation"
            value={k.mode}
            onChange={(e) => patch({ mode: modes.parse(e.target.value) })}
          >
            {modes.options.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        {fields.map(
          ([key, min, max, step]) =>
            ((key !== "a" && key !== "b") || k.mode === "Bezier") && (
              <label key={key}>
                {key} · {k[key].toFixed(2)}
                <input
                  type="range"
                  aria-label={key}
                  min={min}
                  max={max}
                  step={step}
                  value={k[key]}
                  onChange={(e) => {
                    if (key !== "a" && key !== "b") select(key);
                    patch({ [key]: +e.target.value });
                  }}
                />
              </label>
            ),
        )}
        <button className="accent" onClick={() => save(keys)}>
          Apply keyframes
        </button>
      </div>
    </div>
  );
}
