import { useState } from "react";
import { clearMask, compositeSettings, type Mask } from "./engine/compositing";
import { videoLane, type VideoLane } from "./engine/runtime";
import { total, type Timeline, type Track } from "./model";
export function TimelinePro({
  t,
  frame,
  index,
  save,
}: {
  t: Timeline;
  frame: number;
  index: number;
  save: (video: VideoLane[], tracks: Track[]) => void;
}) {
  const [video, set] = useState(t.video ?? []),
    [tracks, audio] = useState(t.tracks ?? []),
    [source, pick] = useState(index),
    [at, seek] = useState(frame),
    [error, report] = useState("");
  const n = total(t.clips);
  function update(i: number, patch: Partial<VideoLane>) {
    const next = { ...video[i], ...patch };
    if (!videoLane.safeParse(next).success) {
      report("Shots overlap. Move the shot or add a lane.");
      return;
    }
    report("");
    set(video.map((v, j) => (i === j ? next : v)));
  }
  function change(i: number, patch: Partial<Track>) {
    audio(tracks.map((a, j) => (i === j ? { ...a, ...patch } : a)));
  }
  return (
    <div>
      <p>
        V1 sets the sequence length · {n} frames. Higher lanes appear on top.
        Audio mutes independently.
      </p>
      <label>
        Copy from V1
        <select
          aria-label="Source shot"
          value={source}
          onChange={(e) => pick(+e.target.value)}
        >
          {t.clips.map((c, i) => (
            <option key={c.id} value={i}>
              {i + 1} · {c.scene.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        Insert at F
        <input
          aria-label="Insert frame"
          type="number"
          value={at}
          onChange={(e) =>
            seek(Math.min(n - 1, Math.max(0, Math.floor(+e.target.value))))
          }
        />
      </label>
      <button
        onClick={() =>
          set([
            ...video,
            {
              name: `V${video.length + 2}`,
              items: [],
              locked: false,
              hidden: false,
              mute: false,
            },
          ])
        }
      >
        Add video lane
      </button>
      <button className="accent" onClick={() => save(video, tracks)}>
        Apply tracks
      </button>
      <p role="status">{error}</p>
      {video.map((lane, i) => (
        <fieldset key={i}>
          <label>
            V{i + 2}
            <input
              disabled={lane.locked}
              value={lane.name}
              onChange={(e) => update(i, { name: e.target.value })}
            />
          </label>
          <button onClick={() => update(i, { locked: !lane.locked })}>
            {lane.locked ? "Unlock" : "Lock"}
          </button>
          <fieldset disabled={lane.locked}>
            <button
              onClick={() => {
                const { scene, start, end, media } = t.clips[source];
                update(i, {
                  items: [
                    ...lane.items,
                    {
                      at,
                      opacity: 1,
                      shot: structuredClone({
                        keys: t.clips[source].keys,
                        grade: t.clips[source].grade,
                        timeMap: t.clips[source].timeMap,
                        scene,
                        start,
                        end: Math.min(end, start + n - at),
                        media,
                      }),
                    },
                  ],
                });
              }}
            >
              Insert shot
            </button>
            <button onClick={() => update(i, { hidden: !lane.hidden })}>
              {lane.hidden ? "Show" : "Hide"}
            </button>
            <button onClick={() => update(i, { mute: !lane.mute })}>
              {lane.mute ? "Unmute" : "Mute"}
            </button>
            <button
              disabled={!i || video[i - 1]?.locked}
              onClick={() => {
                const copy = [...video];
                [copy[i - 1], copy[i]] = [copy[i], copy[i - 1]];
                set(copy);
              }}
            >
              Lower
            </button>
            <button onClick={() => set(video.filter((_, j) => j !== i))}>
              Delete lane
            </button>
            <div
              style={{
                height: 22,
                position: "relative",
                background: "#121923",
                overflow: "hidden",
              }}
            >
              {lane.items.map((a, j) => (
                <div
                  key={j}
                  style={{
                    position: "absolute",
                    left: `${(100 * a.at) / n}%`,
                    width: `${(100 * (a.shot.end - a.shot.start)) / n}%`,
                    background: "#365c97",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                  }}
                >
                  {a.shot.scene.title}
                </div>
              ))}
            </div>
            {lane.items.map((a, j) => {
              const mask = a.composite ?? clearMask;
              function setMask(value: Partial<Mask>) {
                patch({ composite: { ...mask, ...value } });
              }
              function patch(value: Partial<typeof a>) {
                update(i, {
                  items: lane.items.map((b, k) =>
                    k === j ? { ...b, ...value } : b,
                  ),
                });
              }
              return (
                <div key={j}>
                  <p>
                    {a.shot.scene.title} · F{a.at}–
                    {a.at + a.shot.end - a.shot.start - 1}
                  </p>
                  <label>
                    Move
                    <input
                      aria-label={`V${i + 2} start ${j + 1}`}
                      type="range"
                      min={0}
                      max={Math.max(0, n - a.shot.end + a.shot.start)}
                      value={a.at}
                      onChange={(e) => patch({ at: +e.target.value })}
                    />
                  </label>
                  <label>
                    Opacity
                    <input
                      aria-label={`V${i + 2} opacity ${j + 1}`}
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={a.opacity}
                      onChange={(e) => patch({ opacity: +e.target.value })}
                    />
                  </label>
                  <details>
                    <summary>Compositing Studio</summary>
                    {(["blend", "mask", "track"] as const).map((k) => (
                      <label key={k}>
                        {k}
                        <select
                          aria-label={k}
                          disabled={k === "track" && !!a.shot.media}
                          value={mask[k]}
                          onChange={(e) => setMask({ [k]: e.target.value })}
                        >
                          {compositeSettings.shape[k].options.map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      </label>
                    ))}
                    {mask.mask !== "None" &&
                      (["x", "y", "width", "height"] as const).map((k) => (
                        <label key={k}>
                          {k} · {mask[k]}%
                          <input
                            type="range"
                            aria-label={k}
                            min={compositeSettings.shape[k].minValue!}
                            max={compositeSettings.shape[k].maxValue!}
                            value={mask[k]}
                            onChange={(e) => setMask({ [k]: +e.target.value })}
                          />
                        </label>
                      ))}
                    <button onClick={() => patch({ composite: undefined })}>
                      Clear composite
                    </button>
                  </details>
                  <button
                    onClick={() =>
                      update(i, { items: lane.items.filter((_, k) => k !== j) })
                    }
                  >
                    Remove shot
                  </button>
                </div>
              );
            })}
          </fieldset>
        </fieldset>
      ))}
      <h3>Audio lanes</h3>
      {tracks.map((a, i) => (
        <fieldset key={i}>
          <p>
            A{i + 1} · {a.name} · F{a.at}
          </p>
          <label>
            Move
            <input
              aria-label={`A${i + 1} start`}
              type="range"
              min={0}
              max={n - 1}
              value={a.at}
              onChange={(e) => change(i, { at: +e.target.value })}
            />
          </label>
          <label>
            Volume
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={a.volume}
              onChange={(e) => change(i, { volume: +e.target.value })}
            />
          </label>
          <button
            disabled={a.foley}
            onClick={() => audio([...tracks, { ...a, at }])}
          >
            Duplicate at F{at}
          </button>
          <button onClick={() => audio(tracks.filter((_, j) => j !== i))}>
            Remove audio
          </button>
        </fieldset>
      ))}
    </div>
  );
}
