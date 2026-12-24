import { useState, useEffect, useRef, useLayoutEffect } from "react";
import { gainAt, peaks, unity, type Automation } from "./engine/automation";
import { decode, source, mix } from "./media";
import { sound } from "./engine/sound";
import { resolveBinding } from "./audioBindings";
import { TimelineNarration } from "./AudioAgent";
import type { Project } from "./model";
import { total, type Track, type Timeline } from "./model";
export function AudioTimeline({
  project,
  voice,
  t,
  frame,
  save,
}: {
  project: Project;
  voice: (value?: number) => void;
  t: Timeline;
  frame: number;
  save: (tracks: Track[]) => void;
}) {
  const [tracks, set] = useState(t.tracks ?? []),
    [i, pick] = useState(0),
    [peak, show] = useState<Float32Array>(),
    [cursor, seek] = useState(0),
    [error, report] = useState(""),
    [url, play] = useState(""),
    [busy, lock] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    a = tracks[i],
    env = a?.automation ?? unity,
    n = total(t.clips);
  useEffect(() => {
    let active = true;
    show(undefined);
    report("");
    seek(0);
    if (a)
      void source(a.key)
        .then(decode)
        .then((b) => {
          if (active)
            show(
              peaks(
                Array.from({ length: b.numberOfChannels }, (_, i) =>
                  b.getChannelData(i),
                ),
              ),
            );
        })
        .catch((e) => {
          if (active) report(String(e));
        });
    return () => {
      active = false;
    };
  }, [a?.key]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !peak) return;
    const w = 800,
      h = 180;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#59bfb6";
    for (let x = 0; x < w; x++) {
      const start = Math.floor((x * peak.length) / w),
        end = Math.ceil(((x + 1) * peak.length) / w);
      let v = 0;
      for (let k = start; k < end; k++) v = Math.max(v, peak[k]);
      ctx.fillRect(x, 90 - v * 86, 1, v * 172);
    }
    ctx.beginPath();
    ctx.strokeStyle = "#ffd26a";
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x++)
      ctx.lineTo(
        x,
        178 -
          86 *
            gainAt(
              env,
              (x * (peak.length * 1600 - 1)) / (w - 1),
              peak.length * 1600,
            ) *
            a.volume,
      );
    ctx.stroke();
    ctx.fillStyle = "white";
    ctx.fillRect((cursor * w) / peak.length, 0, 2, h);
  }, [peak, env, cursor, a]);
  function patch(value: Partial<Track>) {
    play("");
    set(tracks.map((b, j) => (i === j ? { ...b, ...value } : b)));
  }
  function update(value: Partial<Automation>) {
    patch({ automation: { ...env, ...value } });
  }
  async function preview() {
    lock(true);
    report("");
    try {
      if (n > 18000) throw Error("Preview up to ten minutes");
      const timeline = { ...t, tracks };
      play(
        URL.createObjectURL(
          new Blob([await mix(timeline, sound(timeline))], {
            type: "audio/wav",
          }),
        ),
      );
    } catch (e) {
      report(String(e));
    } finally {
      lock(false);
    }
  }
  let start = 0;
  const events = t.clips.flatMap((shot, index) => {
    const at = start;
    start += shot.end - shot.start;
    return (shot.audioBindings ?? []).map((cue, i) => {
      const range = resolveBinding(shot, cue);
      return (
        <p key={`${index}/${i}`}>
          Clip {index + 1} · {cue.role} · {cue.name} ·{" "}
          {range
            ? `F${at + range.at}–${at + range.at + range.count - 1}`
            : "Inactive"}
        </p>
      );
    });
  });
  const linked = events.length ? (
    <details open>
      <summary>Clip audio · {events.length}</summary>
      {events}
      <small>Edit these placements in Storyboard → Inspect → Audio.</small>
    </details>
  ) : null;
  const narration = !project.locks?.includes("Audio") && (
    <TimelineNarration
      project={project}
      timeline={t}
      voice={voice}
      save={(track) => {
        save([...tracks, track]);
        return true;
      }}
    />
  );
  if (!a)
    return (
      <fieldset disabled={busy}>
        {narration}
        {linked}
        {linked && <button onClick={() => void preview()}>Preview mix</button>}
        <p role="status">{error}</p>
        {url && <audio controls src={url} />}
      </fieldset>
    );
  return (
    <fieldset disabled={busy}>
      {narration}
      {linked}
      <select
        aria-label="Audio track"
        value={i}
        onChange={(e) => pick(+e.target.value)}
      >
        {tracks.map((b, j) => (
          <option key={j} value={j}>
            A{j + 1} · {b.name}
          </option>
        ))}
      </select>
      <p role="status">
        {error ||
          `Source F${cursor} → Timeline F${a.at + cursor} · ${peak?.length ?? 0} frames`}
      </p>
      {peak && (
        <>
          <canvas
            aria-label="Waveform"
            width={800}
            height={180}
            ref={canvas}
            style={{
              width: "100%",
              background: "#0d1728",
              cursor: "crosshair",
            }}
            onClick={(e) =>
              seek(
                Math.min(
                  peak.length - 1,
                  Math.floor(
                    (e.nativeEvent.offsetX * peak.length) /
                      e.currentTarget.clientWidth,
                  ),
                ),
              )
            }
          />
          <label>
            Source frame
            <input
              type="range"
              aria-label="Cursor"
              value={cursor}
              min={0}
              max={peak.length - 1}
              onChange={(e) => seek(+e.target.value)}
            />
          </label>
          <button
            disabled={frame < cursor}
            onClick={() => patch({ at: frame - cursor })}
          >
            Sync cursor to F{frame}
          </button>
          <button
            onClick={() =>
              seek(peak.reduce((best, v, i) => (v > peak[best] ? i : best), 0))
            }
          >
            Find peak
          </button>
          <label>
            Volume · {a.volume}
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={a.volume}
              onChange={(e) => patch({ volume: +e.target.value })}
            />
          </label>
          {(["fadeIn", "fadeOut"] as const).map((k) => (
            <label key={k}>
              {k} · {env[k]}f
              <input
                aria-label={k}
                type="range"
                min={0}
                max={peak.length}
                value={env[k]}
                onChange={(e) => update({ [k]: +e.target.value })}
              />
            </label>
          ))}
          <label>
            Gain key
            <input
              aria-label="Gain"
              type="range"
              min={0}
              max={2}
              step={0.01}
              value={gainAt(
                { ...env, fadeIn: 0, fadeOut: 0 },
                cursor * 1600,
                peak.length * 1600,
              )}
              onChange={(e) =>
                update({
                  keys: [
                    ...env.keys.filter((k) => k.frame !== cursor),
                    { frame: cursor, gain: +e.target.value },
                  ].sort((a, b) => a.frame - b.frame),
                })
              }
            />
          </label>
          {env.keys.map((k) => (
            <button key={k.frame} onClick={() => seek(k.frame)}>
              F{k.frame} · {k.gain}
            </button>
          ))}
          <button
            onClick={() =>
              update({ keys: env.keys.filter((k) => k.frame !== cursor) })
            }
          >
            Remove key
          </button>
          <button onClick={() => void preview()}>Preview mix</button>
          {url && (
            <audio
              controls
              src={url}
              onLoadedMetadata={(e) =>
                (e.currentTarget.currentTime = Math.max(
                  0,
                  Math.min(n - 1, a.at + cursor) / 30 - 0.4,
                ))
              }
            />
          )}
          <button onClick={() => save(tracks)}>Apply audio edits</button>
        </>
      )}
    </fieldset>
  );
}
