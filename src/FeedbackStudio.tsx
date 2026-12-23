import { useRef, useState, useLayoutEffect, type PointerEvent } from "react";
import { sizes, type Timeline, type Clip } from "./model";
import { area, type Feedback } from "./feedback";
import { Reader } from "./media";
import { draw } from "./canvas";
export function FeedbackStudio({
  clip: c,
  ratio,
  at,
  save,
}: {
  clip: Clip;
  ratio: Timeline["ratio"];
  at: number;
  save: (list: Feedback[], revision?: Feedback) => void;
}) {
  const [list, set] = useState(c.feedback ?? []),
    [frame, seek] = useState(at),
    [target, pick] = useState("Frame"),
    [box, mark] = useState<Feedback["area"]>(),
    [comment, write] = useState(""),
    [error, report] = useState("");
  const start = useRef<number[] | null>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const [w, h] = sizes[ratio];
  useLayoutEffect(() => {
    const el = canvas.current!;
    if (!c.media) {
      draw(el, c.scene, frame);
      return;
    }
    const reader = new Reader(),
      sample = document.createElement("canvas");
    sample.width = el.width;
    sample.height = el.height;
    let active = true;
    report("Loading frame…");
    reader
      .frame(sample, c.media.key, frame)
      .then(() => {
        if (active) {
          el.getContext("2d")!.drawImage(sample, 0, 0);
          report("");
        }
      })
      .catch((e) => {
        if (active) report(String(e));
      })
      .finally(() => reader.close());
    return () => {
      active = false;
    };
  }, [c, frame]);
  function point(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height].map(
      (n) => Math.round(Math.min(1, Math.max(0, n)) * 100),
    );
  }
  function add(revise: boolean) {
    const note = {
      frame,
      target,
      area: box,
      comment: comment.trim(),
      resolved: false,
    };
    const next = [...list, note];
    if (revise) save(next, note);
    else {
      set(next);
      write("");
      mark(undefined);
    }
  }
  return (
    <div className="cast-studio">
      <div>
        <div
          style={{
            position: "relative",
            width: `min(100%,${(45 * w) / h}vh)`,
            aspectRatio: `${w}/${h}`,
            touchAction: "none",
            cursor: "crosshair",
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            start.current = point(e);
            mark(undefined);
          }}
          onPointerMove={(e) => {
            if (start.current) mark(area(start.current, point(e)));
          }}
          onPointerUp={(e) => {
            if (start.current) mark(area(start.current, point(e)));
            start.current = null;
          }}
          onPointerCancel={() => {
            start.current = null;
          }}
        >
          <canvas
            aria-label="Review frame"
            ref={canvas}
            width={Math.round(800 * Math.min(1, w / h))}
            height={Math.round(800 * Math.min(1, h / w))}
            style={{ height: "100%", maxHeight: "none", margin: 0 }}
          />
          {box && (
            <div
              style={{
                position: "absolute",
                left: box.x + "%",
                top: box.y + "%",
                width: box.w + "%",
                height: box.h + "%",
                outline: "2px solid gold",
                background: "#ffdf0033",
              }}
            />
          )}
        </div>
        <p role="status">
          {error ||
            "Drag on the frame to select a region, or use the percentage controls."}
        </p>
        <label>
          Source frame {frame}
          <input
            type="range"
            min={c.start}
            max={c.end - 1}
            value={frame}
            onChange={(e) => {
              seek(+e.target.value);
              mark(undefined);
            }}
          />
        </label>
        <button
          onClick={() => mark(box ? undefined : { x: 25, y: 25, w: 50, h: 50 })}
        >
          {box ? "Clear region" : "Add region"}
        </button>
        {box &&
          (["x", "y", "w", "h"] as const).map((k) => (
            <label key={k}>
              {k} · {box[k]}%
              <input
                type="range"
                min={k === "x" || k === "y" ? 0 : 1}
                max={
                  100 - box[({ x: "w", y: "h", w: "x", h: "y" } as const)[k]]
                }
                value={box[k]}
                onChange={(e) => mark({ ...box, [k]: +e.target.value })}
              />
            </label>
          ))}
      </div>
      <div>
        <label>
          Object
          <select
            aria-label="Object"
            value={target}
            onChange={(e) => pick(e.target.value)}
          >
            {[
              "Frame",
              "Camera",
              "Audio",
              ...(c.media
                ? []
                : [
                    `Actor: ${c.scene.actor}`,
                    `Prop: ${c.scene.prop}`,
                    "Environment",
                    ...(c.scene.world ?? []).map((l) => `Layer: ${l.name}`),
                  ]),
            ].map((v, i) => (
              <option key={i}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Comment
          <textarea
            aria-label="Comment"
            rows={3}
            maxLength={3000}
            value={comment}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <button
          disabled={!comment.trim() || !!error}
          onClick={() => add(false)}
        >
          Add comment
        </button>
        <button disabled={!comment.trim() || !!error} onClick={() => add(true)}>
          Draft agent revision
        </button>
        <button
          className="accent"
          disabled={!!comment.trim()}
          onClick={() => save(list)}
        >
          Save feedback
        </button>
        {list.map((f, i) => (
          <fieldset key={i}>
            <button
              disabled={f.frame < c.start || f.frame >= c.end}
              onClick={() => {
                seek(f.frame);
                mark(f.area);
                pick(f.target);
              }}
            >
              F{f.frame} · {f.target}
            </button>
            <p>{f.comment}</p>
            <button
              onClick={() =>
                set(
                  list.map((a) =>
                    a === f ? { ...a, resolved: !a.resolved } : a,
                  ),
                )
              }
            >
              {f.resolved ? "Reopen" : "Resolve"}
            </button>
            <button
              disabled={
                !!comment.trim() || f.frame < c.start || f.frame >= c.end
              }
              onClick={() => save(list, f)}
            >
              Request revision
            </button>
          </fieldset>
        ))}
      </div>
    </div>
  );
}
