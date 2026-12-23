import { useState } from "react";
import { length, total, type Timeline, type Clip } from "./model";
import { tools, precision, snap, type Tool } from "./precision";
export function PrecisionEditor({
  t,
  index,
  frame,
  save,
}: {
  t: Timeline;
  index: number;
  frame: number;
  save: (clips: Clip[], at: number) => void;
}) {
  const [tool, pick] = useState<Tool>("Ripple out"),
    [delta, shift] = useState(-1),
    [point, seek] = useState(frame),
    [radius, set] = useState(0),
    [source, choose] = useState(index),
    [count, size] = useState(length(t.clips[index]));
  const absolute =
    tool === "Blade" || tool === "Insert" || tool === "Overwrite";
  const value = absolute ? snap(t, point, radius) : delta;
  let clips: Clip[] = [],
    error = "";
  try {
    clips = precision(t, index, tool, value, source, count);
  } catch (e) {
    error = String(e);
  }
  return (
    <div>
      <p>
        V1 · {t.clips[index].scene.title} · Source [{t.clips[index].start},{" "}
        {t.clips[index].end}). Other lanes stay anchored.
      </p>
      <label>
        Tool
        <select
          aria-label="Tool"
          value={tool}
          onChange={(e) => pick(e.target.value as Tool)}
        >
          {tools.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {absolute ? (
        <>
          <label>
            Timeline frame
            <input
              aria-label="Point"
              type="number"
              value={point}
              onChange={(e) => seek(+e.target.value)}
            />
          </label>
          <label>
            Snap radius · {radius} frames
            <input
              aria-label="Snap"
              type="range"
              max={15}
              value={radius}
              onChange={(e) => set(+e.target.value)}
            />
          </label>
          <p>Target F{value} · Cuts, cue points and lane edges</p>
        </>
      ) : (
        <label>
          Source offset (frames)
          <input
            aria-label="Offset"
            type="number"
            value={delta}
            onChange={(e) => shift(+e.target.value)}
          />
        </label>
      )}
      {(tool === "Insert" || tool === "Overwrite") && (
        <>
          <label>
            Copy shot
            <select
              aria-label="Source"
              value={source}
              onChange={(e) => {
                choose(+e.target.value);
                size(length(t.clips[+e.target.value]));
              }}
            >
              {t.clips.map((c, i) => (
                <option value={i} key={c.id}>
                  {c.scene.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Frames from source in
            <input
              aria-label="Count"
              type="number"
              value={count}
              onChange={(e) => size(+e.target.value)}
            />
          </label>
        </>
      )}
      <p role="status">
        {error ||
          `${total(t.clips)} → ${total(clips)} frames · ${clips.length} shots`}
      </p>
      <button
        disabled={!!error}
        onClick={() =>
          save(clips, Math.min(total(clips) - 1, absolute ? value : frame))
        }
      >
        Apply edit
      </button>
      {clips.map((c) => (
        <p key={c.id}>
          {c.scene.title} · [{c.start}, {c.end})
        </p>
      ))}
    </div>
  );
}
