import { useLayoutEffect, useRef, useState } from "react";
import { sizes, total, type Timeline } from "./model";
import {
  captions,
  generateCaptions,
  paintCaptions,
  standard,
  type Captions,
} from "./engine/captions";
export function CaptionLayer({
  data,
  frame,
  ratio,
}: {
  data: Captions;
  frame: number;
  ratio: Timeline["ratio"];
}) {
  const ref = useRef<HTMLCanvasElement>(null),
    [w, h] = sizes[ratio];
  useLayoutEffect(() => {
    const canvas = ref.current!;
    canvas.getContext("2d")!.clearRect(0, 0, w, h);
    paintCaptions(canvas, data, frame);
  }, [data, frame, w, h]);
  return (
    <canvas
      aria-label="Captions"
      ref={ref}
      width={w}
      height={h}
      style={{ pointerEvents: "none", width: "100%" }}
    />
  );
}
export function CaptionStudio({
  t,
  frame,
  save,
}: {
  t: Timeline;
  frame: number;
  save: (data?: Captions) => void;
}) {
  const [c, set] = useState(
      () => t.captions ?? { ...standard, lines: generateCaptions(t) },
    ),
    [f, seek] = useState(frame);
  const n = total(t.clips);
  function patch(change: Partial<Captions>) {
    set({ ...c, ...change });
  }
  return (
    <div className="cast-studio">
      <div>
        <div
          style={{
            background: "#354056",
            maxWidth: t.ratio === "9:16" ? 230 : 420,
          }}
        >
          <CaptionLayer data={c} frame={f} ratio={t.ratio} />
        </div>
        <label>
          F{f}
          <input
            type="range"
            min={0}
            max={n - 1}
            value={f}
            onChange={(e) => seek(+e.target.value)}
          />
        </label>
        <button
          disabled={!t.cues?.length}
          onClick={() => patch({ lines: generateCaptions(t) })}
        >
          From voice cues
        </button>
        <button onClick={() => patch({ lines: generateCaptions(t, true) })}>
          From shots
        </button>
        <p>Linked word markers when available; otherwise estimated timing.</p>
        <button
          disabled={!c.lines.length || !captions.safeParse(c).success}
          onClick={() => save(c)}
        >
          Apply captions
        </button>
        <button onClick={() => save()}>Restore shot captions</button>
      </div>
      <div>
        {(["ink", "highlight", "panel"] as const).map((k) => (
          <label key={k}>
            {k}
            <input
              type="color"
              aria-label={k}
              value={c[k]}
              onChange={(e) => patch({ [k]: e.target.value })}
            />
          </label>
        ))}
        {(["size", "y"] as const).map((k) => (
          <label key={k}>
            {k} · {c[k]}
            <input
              type="range"
              aria-label={k}
              min={captions.shape[k].minValue!}
              max={captions.shape[k].maxValue!}
              value={c[k]}
              onChange={(e) => patch({ [k]: +e.target.value })}
            />
          </label>
        ))}
        {(["font", "direction"] as const).map((k) => (
          <label key={k}>
            {k}
            <select
              aria-label={k}
              value={c[k]}
              onChange={(e) => patch({ [k]: e.target.value })}
            >
              {captions.shape[k].options.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Bold
          <input
            type="checkbox"
            checked={c.bold}
            onChange={(e) => patch({ bold: e.target.checked })}
          />
        </label>
        <button
          onClick={() =>
            patch({
              lines: [
                ...c.lines,
                {
                  at: f,
                  end: Math.min(n, f + 60),
                  text: "Caption",
                  starts: [],
                },
              ],
            })
          }
        >
          Add line
        </button>
        {c.lines.map((line, i) => {
          function update(value: Partial<typeof line>) {
            patch({
              lines: c.lines.map((l, j) =>
                j === i ? { ...l, ...value, starts: [] } : l,
              ),
            });
          }
          return (
            <fieldset key={i}>
              <button onClick={() => seek(line.at)}>F{line.at}</button>
              <input
                aria-label={`Line ${i + 1}`}
                value={line.text}
                onChange={(e) => update({ text: e.target.value })}
              />
              {(["at", "end"] as const).map((k) => (
                <label key={k}>
                  {k}
                  <input
                    type="number"
                    min={0}
                    max={n}
                    value={line[k]}
                    onChange={(e) => update({ [k]: +e.target.value })}
                  />
                </label>
              ))}
              <button
                onClick={() =>
                  patch({ lines: c.lines.filter((_, j) => j !== i) })
                }
              >
                Remove
              </button>
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
