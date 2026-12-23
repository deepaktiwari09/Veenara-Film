import { useState } from "react";
import { length, total, type Timeline } from "./model";
import { source, decode } from "./media";
import { targetFrames, narrationFrames } from "./timing";
export function PrecisionTiming({
  timeline: t,
  index,
  apply,
}: {
  timeline: Timeline;
  index: number;
  apply: (frames: number) => void;
}) {
  const c = t.clips[index],
    start = total(t.clips.slice(0, index)),
    old = length(c);
  const [unit, mode] = useState("Frames"),
    [value, set] = useState(String(old)),
    [loading, busy] = useState(false),
    [error, report] = useState("");
  const frames = targetFrames(t, index, unit, Number(value)),
    end = start + frames,
    newTotal = total(t.clips) - old + frames;
  const invalid =
    !value ||
    !Number.isSafeInteger(frames) ||
    frames < 1 ||
    newTotal > 18000 ||
    c.start + frames > 18000 ||
    (c.media && c.start + frames > c.scene.frames);
  function choose(unit: string, n: number) {
    mode(unit);
    set(String(n));
    report("");
  }
  async function match(file: Blob | string) {
    busy(true);
    try {
      const audio = await decode(
        typeof file === "string" ? await source(file) : file,
      );
      choose("Frames", narrationFrames(audio.length));
    } catch (e) {
      report(String(e));
    } finally {
      busy(false);
    }
  }
  return (
    <fieldset disabled={loading}>
      <p>
        {c.scene.title} · starts at frame {start}. Later clips ripple; audio
        stays at its original position.
      </p>
      <label>
        Target
        <select
          aria-label="Target"
          value={unit}
          onChange={(e) => {
            const unit = e.target.value;
            choose(
              unit,
              unit === "Seconds"
                ? old / 30
                : unit === "End frame"
                  ? start + old
                  : unit === "Timeline length"
                    ? total(t.clips)
                    : old,
            );
          }}
        >
          {["Frames", "Seconds", "End frame", "Timeline length"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <label>
        {unit}
        <input
          aria-label="Duration"
          type="number"
          min={0}
          step={unit === "Seconds" ? "any" : 1}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <p>
        End frame is exclusive. Timeline length fills the gap to a target total
        in frames. Seconds round to the nearest frame.
      </p>
      <label>
        Match narration duration
        <input
          type="file"
          accept="audio/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void match(file);
          }}
        />
      </label>
      {t.tracks?.map((a, i) => (
        <p key={i}>
          <button onClick={() => void match(a.key)}>Match {a.name}</button>
          <button
            disabled={a.at <= start}
            onClick={() => choose("End frame", a.at)}
          >
            Fill to cue F{a.at}
          </button>
        </p>
      ))}
      <p role="status">
        {loading
          ? "Reading narration…"
          : error ||
            (invalid
              ? "Check frame range, source length and ten-minute limit."
              : `${frames} frames · ${(frames / 30).toFixed(3)}s · [${start}, ${end}) · ${newTotal} total`)}
      </p>
      <button
        disabled={!!invalid || old === frames || !!error}
        className="accent"
        onClick={() => apply(frames)}
      >
        Apply timing
      </button>
    </fieldset>
  );
}
