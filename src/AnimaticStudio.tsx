import { useState, useMemo, useLayoutEffect, useRef } from "react";
import { sizes, total, locate, type Timeline } from "./model";
import { animatic } from "./animatic";
import { draw } from "./canvas";
import { source } from "./media";
export function AnimaticStudio({
  timeline: t,
  save,
  locked,
}: {
  timeline: Timeline;
  locked: boolean;
  save: (next: Timeline, convert: boolean) => void;
}) {
  const [board, set] = useState(t.board ?? []),
    [frame, seek] = useState(0),
    [playing, toggle] = useState(false),
    [track, pick] = useState(-1),
    [scratch, file] = useState<File>(),
    [keep, retain] = useState(false),
    [error, report] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const cut = useMemo(() => animatic(t, board, keep), [board, keep, t]);
  const count = total(cut.clips),
    { c, index, local, offset } = locate(cut.clips, Math.min(count - 1, frame));
  const [w, h] = sizes[t.ratio];
  useLayoutEffect(() => {
    draw(canvas.current!, c.scene, local);
  }, [c, local]);
  useLayoutEffect(() => {
    if (!playing) return;
    let stopped = false,
      request = 0,
      url = "",
      audio: HTMLAudioElement | undefined;
    async function start() {
      const a = t.tracks?.[track];
      const blob = scratch ?? (a ? await source(a.key) : undefined);
      if (stopped) return;
      if (blob) {
        url = URL.createObjectURL(blob);
        audio = new Audio(url);
        audio.volume = a?.volume ?? 1;
        await new Promise<void>((resolve, reject) => {
          audio!.onloadedmetadata = () => resolve();
          audio!.onerror = () => reject(Error("Cannot decode temporary audio"));
        });
        if (stopped) return;
      }
      const begin = performance.now();
      let started = false;
      const tick = (now: number) => {
        if (stopped) return;
        const at = frame + Math.floor(Math.max(0, now - begin) * 0.03);
        if (at >= count) {
          toggle(false);
          seek(0);
          return;
        }
        const seconds = (at - (a?.at ?? 0)) / 30;
        if (audio && !started && seconds >= 0 && seconds < audio.duration) {
          started = true;
          audio.currentTime = seconds;
          audio.play().catch((e) => {
            if (!stopped) {
              report(String(e));
              toggle(false);
            }
          });
        }
        seek(at);
        request = requestAnimationFrame(tick);
      };
      request = requestAnimationFrame(tick);
    }
    start().catch((e) => {
      if (!stopped) {
        report(String(e));
        toggle(false);
      }
    });
    return () => {
      stopped = true;
      cancelAnimationFrame(request);
      audio?.pause();
      if (url) URL.revokeObjectURL(url);
    };
  }, [playing, count, track, scratch, t]);
  return (
    <div className="cast-studio">
      <div>
        <canvas
          ref={canvas}
          width={Math.round(720 * Math.min(1, w / h))}
          height={Math.round(720 * Math.min(1, h / w))}
          aria-label="Animatic"
        />
        <label>
          Frame {frame} · {(count / 30).toFixed(2)}s
          <input
            type="range"
            min={0}
            max={count - 1}
            value={frame}
            onChange={(e) => {
              toggle(false);
              seek(+e.target.value);
            }}
          />
        </label>
        <button
          onClick={() => {
            report("");
            toggle(!playing);
          }}
        >
          {playing ? "Pause rough cut" : "Play rough cut"}
        </button>
        <p>
          {index + 1} · {board[index].source}
        </p>
        <p role="status">{error}</p>
      </div>
      <fieldset disabled={playing}>
        <label>
          Panel
          <select
            value={index}
            onChange={(e) => seek(total(cut.clips.slice(0, +e.target.value)))}
          >
            {board.map((p, i) => (
              <option key={p.id} value={i}>
                {i + 1} · {p.scene.frames}f · {p.source.slice(0, 30)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Duration · {c.scene.frames} frames
          <input
            aria-label="Duration"
            type="range"
            min={1}
            max={Math.max(900, c.scene.frames)}
            value={c.scene.frames}
            onChange={(e) => {
              const frames = +e.target.value;
              set(
                board.map((p, i) =>
                  index === i ? { ...p, scene: { ...p.scene, frames } } : p,
                ),
              );
              seek(offset + Math.min(frames - 1, local));
            }}
          />
        </label>
        <label>
          Guide track
          <select
            value={track}
            onChange={(e) => {
              pick(+e.target.value);
              file(undefined);
            }}
          >
            <option value={-1}>{scratch?.name ?? "Silent"}</option>
            {t.tracks?.map((a, i) => (
              <option key={i} value={i}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Temporary audio
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => {
              file(e.target.files?.[0]);
              pick(-1);
            }}
          />
        </label>
        <p>
          Temporary audio is preview-only. Conversion creates a separate
          timeline.
        </p>
        <label>
          Copy original tracks
          <input
            type="checkbox"
            disabled={locked}
            checked={keep}
            onChange={(e) => retain(e.target.checked)}
          />
        </label>
        <button onClick={() => save(cut, false)}>Save timing</button>
        <button
          className="accent"
          disabled={count > 18000}
          onClick={() => save(cut, true)}
        >
          Convert to clips
        </button>
        {count > 18000 && <p>Shorten to 18,000 frames before conversion.</p>}
      </fieldset>
    </div>
  );
}
