import { useState, useRef, useLayoutEffect } from "react";
import {
  graphic,
  paintGraphics,
  type Graphic,
  type Template,
} from "./engine/graphics";
import { sizes, total, type Timeline } from "./model";
export function GraphicsLayer({
  items,
  frame,
  ratio,
}: {
  items: Graphic[];
  frame: number;
  ratio: Timeline["ratio"];
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [w, h] = sizes[ratio];
  useLayoutEffect(() => {
    const canvas = ref.current!;
    canvas.getContext("2d")!.clearRect(0, 0, w, h);
    paintGraphics(canvas, items, frame);
  }, [items, frame, w, h]);
  return (
    <canvas
      aria-label="Graphics"
      style={{ pointerEvents: "none", width: "100%" }}
      ref={ref}
      width={w}
      height={h}
    />
  );
}
export function GraphicsStudio({
  t,
  frame,
  templates,
  save,
}: {
  t: Timeline;
  frame: number;
  templates: Template[];
  save: (items: Graphic[], templates: Template[]) => void;
}) {
  const n = total(t.clips);
  const initial: Graphic = {
    kind: "Title",
    motion: "Slide",
    text: t.name.slice(0, 140),
    subtitle: "",
    at: frame,
    frames: Math.min(n - frame, 90),
    x: 50,
    y: 50,
    targetX: 65,
    targetY: 70,
    size: 5,
    ink: "#ffffff",
    panel: "#141b31",
    accent: "#4be6ba",
  };
  const [items, set] = useState(t.graphics ?? []),
    [i, pick] = useState(-1),
    [g, change] = useState(initial),
    [name, rename] = useState(""),
    [age, seek] = useState(12);
  function patch(value: Partial<Graphic>) {
    change({ ...g, ...value });
  }
  const next = i < 0 ? [...items, g] : items.map((a, j) => (i === j ? g : a));
  const valid = graphic.safeParse(g).success && g.text.trim() && g.at < n;
  return (
    <div className="cast-studio">
      <div>
        <div
          style={{
            background: "#30354a",
            maxWidth: t.ratio === "9:16" ? 230 : 480,
          }}
        >
          {valid && (
            <GraphicsLayer
              items={next}
              ratio={t.ratio}
              frame={g.at + Math.min(g.frames - 1, age)}
            />
          )}
        </div>
        <label>
          Preview age
          <input
            type="range"
            min={0}
            max={Math.max(0, g.frames - 1)}
            value={Math.min(age, g.frames - 1)}
            onChange={(e) => seek(+e.target.value)}
          />
        </label>
        {items.map((a, j) => (
          <div key={j}>
            <button
              onClick={() => {
                pick(j);
                change(a);
              }}
            >
              F{a.at} · {a.text}
            </button>
            <button
              onClick={() => {
                set(items.filter((_, k) => k !== j));
                pick(-1);
                change(initial);
              }}
            >
              Remove
            </button>
          </div>
        ))}
        <button onClick={() => save(items, templates)}>Save list only</button>
      </div>
      <div>
        <label>
          Template
          <select
            aria-label="Template"
            value=""
            onChange={(e) =>
              change({ ...templates[+e.target.value].design, at: frame })
            }
          >
            <option value="" disabled>
              Load at playhead
            </option>
            {templates.map((a, j) => (
              <option key={j} value={j}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        {(["kind", "motion"] as const).map((k) => (
          <label key={k}>
            {k}
            <select
              aria-label={k}
              value={g[k]}
              onChange={(e) =>
                patch({
                  [k]: e.target.value,
                  ...(k === "kind"
                    ? { y: e.target.value === "Lower third" ? 80 : 50 }
                    : {}),
                })
              }
            >
              {graphic.shape[k].options.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        {(["text", "subtitle", "ink", "panel", "accent"] as const).map((k) => (
          <label key={k}>
            {k}
            <input
              aria-label={k}
              type={k === "text" || k === "subtitle" ? "text" : "color"}
              value={g[k]}
              onChange={(e) => patch({ [k]: e.target.value })}
            />
          </label>
        ))}
        {(
          ["at", "frames", "size", "x", "y", "targetX", "targetY"] as const
        ).map(
          (k) =>
            (g.kind === "Callout" || !k.startsWith("target")) && (
              <label key={k}>
                {k} · {g[k]}
                <input
                  aria-label={k}
                  type={k === "at" || k === "frames" ? "number" : "range"}
                  min={graphic.shape[k].minValue!}
                  max={graphic.shape[k].maxValue!}
                  value={g[k]}
                  onChange={(e) => patch({ [k]: +e.target.value })}
                />
              </label>
            ),
        )}
        <label>
          Save as template
          <input
            aria-label="Name"
            maxLength={80}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <button
          disabled={!valid}
          onClick={() =>
            save(
              next,
              name.trim()
                ? [...templates, { name: name.trim(), design: g }]
                : templates,
            )
          }
        >
          Apply graphic
        </button>
      </div>
    </div>
  );
}
