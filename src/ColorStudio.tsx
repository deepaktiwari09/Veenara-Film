import { useLayoutEffect, useRef, useState } from "react";
import { type Clip, type Timeline, sizes } from "./model";
import { draw } from "./canvas";
import { Reader } from "./media";
import {
  grade,
  neutral,
  correct,
  scopes,
  tables,
  readLut,
  type Grade,
} from "./engine/grade";
export function GradeFilter({
  grade: g,
  name,
}: {
  grade?: Grade;
  name: string;
}) {
  if (!g) return null;
  const [r, green, b] = tables(g);
  return (
    <svg style={{ position: "absolute", width: 0, height: 0 }} aria-hidden>
      <defs>
        <filter id={name} colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="table" tableValues={r.join(" ")} />
            <feFuncG type="table" tableValues={green.join(" ")} />
            <feFuncB type="table" tableValues={b.join(" ")} />
          </feComponentTransfer>
          <feColorMatrix type="saturate" values={String(g.saturation)} />
        </filter>
      </defs>
    </svg>
  );
}
async function sample(c: Clip, f: number, ratio: Timeline["ratio"]) {
  const a = document.createElement("canvas"),
    [w, h] = sizes[ratio];
  a.width = Math.round((500 * w) / Math.max(w, h));
  a.height = Math.round((500 * h) / Math.max(w, h));
  if (c.media) {
    const reader = new Reader();
    try {
      await reader.frame(a, c.media.key, f);
    } finally {
      reader.close();
    }
  } else draw(a, c.scene, f);
  return a;
}
export function ColorStudio({
  t,
  index,
  frame,
  save,
}: {
  t: Timeline;
  index: number;
  frame: number;
  save: (g?: Grade) => void;
}) {
  const c = t.clips[index];
  const [g, set] = useState(c.grade ?? neutral),
    [ref, pick] = useState(index ? index - 1 : 1),
    [error, report] = useState(""),
    [source, load] = useState<HTMLCanvasElement>();
  const image = useRef<HTMLCanvasElement>(null),
    graph = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    let active = true;
    sample(c, frame, t.ratio)
      .then((a) => {
        if (active) load(a);
      })
      .catch((e) => report(String(e)));
    return () => {
      active = false;
    };
  }, [c, frame, t.ratio]);
  useLayoutEffect(() => {
    if (!source) return;
    const a = image.current!,
      plot = graph.current!.getContext("2d")!;
    a.width = source.width;
    a.height = source.height;
    const ctx = a.getContext("2d")!;
    ctx.drawImage(source, 0, 0);
    correct(a, g);
    const { bins } = scopes(ctx.getImageData(0, 0, a.width, a.height).data);
    plot.clearRect(0, 0, 384, 128);
    bins.forEach((values, ch) => {
      plot.fillStyle = ["#ff765a", "#60ebb1", "#75abff"][ch];
      values.forEach((v, i) =>
        plot.fillRect(
          i * 6 + ch * 2,
          128,
          2,
          (-125 * Math.log1p(v)) / Math.log1p(Math.max(...values)),
        ),
      );
    });
  }, [source, g]);
  async function match() {
    if (!source) return;
    try {
      const other = t.clips[ref],
        a = await sample(other, other.start, t.ratio);
      if (other.grade) correct(a, other.grade);
      const mean = (el: HTMLCanvasElement) =>
        scopes(
          el.getContext("2d")!.getImageData(0, 0, el.width, el.height).data,
        ).mean;
      const rgb = mean(source);
      set(
        grade.parse({ ...neutral, balance: mean(a).map((v, i) => v - rgb[i]) }),
      );
    } catch (e) {
      report(String(e));
    }
  }
  return (
    <div className="cast-studio">
      <div>
        <canvas
          aria-label="Grade"
          ref={image}
          style={{ maxWidth: "100%", maxHeight: 400 }}
        />
        <p>RGB histogram · shadows to highlights</p>
        <canvas
          aria-label="Histogram"
          width={384}
          height={128}
          ref={graph}
          style={{ width: "100%" }}
        />
      </div>
      <div>
        {(
          ["exposure", "contrast", "saturation", "temperature", "tint"] as const
        ).map((k) => (
          <label key={k}>
            {k} · {g[k]}
            <input
              aria-label={k}
              type="range"
              min={grade.shape[k].minValue!}
              max={grade.shape[k].maxValue!}
              step={0.01}
              value={g[k]}
              onChange={(e) => set({ ...g, [k]: +e.target.value })}
            />
          </label>
        ))}
        <label>
          1D LUT · {g.lut?.length ?? 0} samples
          <input
            type="file"
            accept=".cube"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file)
                try {
                  set({ ...g, lut: readLut(await file.text()) });
                  report("");
                } catch (e) {
                  report(String(e));
                }
            }}
          />
        </label>
        {t.clips.length > 1 && (
          <>
            <select
              aria-label="Reference"
              value={ref}
              onChange={(e) => pick(+e.target.value)}
            >
              {t.clips.map(
                (a, i) =>
                  i !== index && (
                    <option key={i} value={i}>
                      {a.scene.title}
                    </option>
                  ),
              )}
            </select>
            <button disabled={!source} onClick={() => void match()}>
              Match reference
            </button>
          </>
        )}
        <p role="status">
          {error ||
            `RGB balance: ${g.balance.map((v) => v.toFixed(2)).join(" / ")}`}
        </p>
        <button onClick={() => set(neutral)}>Reset</button>
        <button onClick={() => save(g === neutral ? undefined : g)}>
          Apply grade
        </button>
      </div>
    </div>
  );
}
