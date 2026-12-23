import { useEffect, useRef, useState } from "react";
import { reactions, type Gag } from "./engine/comedy";
import { mix } from "./media";
import { sound } from "./engine/sound";
import { total, type Timeline } from "./model";
export function ComedyStudio({
  t,
  frame,
  save,
}: {
  t: Timeline;
  frame: number;
  save: (events: Gag[]) => void;
}) {
  const [events, set] = useState(t.comedy ?? []),
    [index, pick] = useState(-1),
    [loading, busy] = useState(false),
    [url, play] = useState(""),
    [error, report] = useState("");
  const n = total(t.clips),
    audio = useRef<HTMLAudioElement>(null);
  const [draft, change] = useState<Gag>({
    kind: "Laugh",
    at: frame,
    frames: 45,
    gain: 0.7,
    crowd: 8,
  });
  const next =
    index < 0
      ? [...events, draft]
      : events.map((a, i) => (i === index ? draft : a));
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function preview() {
    busy(true);
    report("");
    play("");
    try {
      if (n > 18000) throw Error("Preview up to ten minutes");
      const timeline = { ...t, comedy: next };
      const bytes = await mix(timeline, sound(timeline));
      play(URL.createObjectURL(new Blob([bytes], { type: "audio/wav" })));
    } catch (e) {
      report(String(e));
    } finally {
      busy(false);
    }
  }
  return (
    <fieldset disabled={loading}>
      <p>
        Preview includes the pending cue. Silence mutes all tracks and
        reactions.
      </p>
      <label>
        Reaction
        <select
          aria-label="Reaction"
          value={draft.kind}
          onChange={(e) => {
            play("");
            change({ ...draft, kind: reactions.parse(e.target.value) });
          }}
        >
          {reactions.options.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      {(
        [
          ["at", "Start frame", 0, Math.min(n - 1, 17999), 1],
          ["frames", "Duration in frames", 1, 150, 1],
          ["gain", "Level", 0, 1, 0.05],
          ["crowd", "Audience size", 1, 24, 1],
        ] as const
      ).map(([k, label, min, max, step]) =>
        (k === "gain" && draft.kind === "Silence") ||
        (k === "crowd" &&
          !["Laugh", "Applause", "Gasp"].includes(draft.kind)) ? null : (
          <label key={k}>
            {label} · {draft[k]}
            <input
              aria-label={k}
              type="range"
              min={min}
              max={max}
              step={step}
              value={draft[k]}
              onChange={(e) => {
                play("");
                change({ ...draft, [k]: +e.target.value });
              }}
            />
          </label>
        ),
      )}
      <button onClick={() => void preview()}>Preview timing</button>
      {url && (
        <audio
          controls
          ref={audio}
          src={url}
          onLoadedMetadata={() => {
            audio.current!.currentTime = Math.max(0, draft.at / 30 - 0.65);
          }}
        />
      )}
      <p role="status">{error}</p>
      <button
        onClick={() => {
          set(next);
          pick(-1);
          play("");
        }}
      >
        {index < 0 ? "Add cue" : "Update cue"}
      </button>
      {events.map((a, i) => (
        <div key={i}>
          <button
            onClick={() => {
              pick(i);
              change(a);
              play("");
            }}
          >
            {a.kind} · F{a.at} · {a.frames}f
          </button>
          <button
            onClick={() => {
              set(events.filter((_, j) => i !== j));
              pick(-1);
              play("");
            }}
          >
            Remove
          </button>
        </div>
      ))}
      <button disabled={index >= 0} onClick={() => save(events)}>
        Save {events.length} cues
      </button>
    </fieldset>
  );
}
