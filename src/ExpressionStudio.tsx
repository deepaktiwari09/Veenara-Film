import { useLayoutEffect, useRef, useState } from "react";
import { expression, schema } from "./engine/scene";
import { type Scene, type Track, type Clip } from "./model";
import { decode, source } from "./media";
import { envelope } from "./engine/expression";
import { draw } from "./canvas";

type Draft = Pick<Scene, keyof typeof expression | "mood">;
export function ExpressionStudio({
  clip,
  tracks,
  offset,
  frame,
  apply,
}: {
  clip: Clip;
  tracks: Track[];
  offset: number;
  frame: number;
  apply: (value: Draft) => void;
}) {
  const s = clip.scene;
  const [draft, set] = useState<Draft>({ mood: s.mood }),
    [at, seek] = useState(frame),
    [track, pick] = useState(0),
    [busy, loading] = useState(false),
    [status, report] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = { ...s, ...draft };
  useLayoutEffect(() => {
    draw(
      canvas.current!,
      {
        ...s,
        ...draft,
        camera: "Still",
        zoom: 1.6,
        actorScale: 1,
        x: 22,
        y: 72,
        caption: false,
        fade: false,
        prop: "None",
      },
      at,
    );
  }, [draft, at, s]);
  async function analyze() {
    const a = tracks[track];
    loading(true);
    report("");
    try {
      const data = await decode(await source(a.key));
      const lipFrames = envelope(
        Array.from({ length: data.numberOfChannels }, (_, i) =>
          data.getChannelData(i),
        ),
        offset - clip.start - a.at,
        s.frames,
      );
      if (!/[1-9a-f]/.test(lipFrames.slice(clip.start, clip.end)))
        throw Error(
          "No audible overlap. Check placement or choose another track.",
        );
      set({
        ...draft,
        lipFrames,
        lipMode: "Audio",
        speechEnergy: undefined,
        speechMood: undefined,
      });
      report(`Synced to ${a.name}. Scrub to review.`);
    } catch (e) {
      report(String(e));
    } finally {
      loading(false);
    }
  }
  return (
    <div className="cast-studio">
      <div>
        <canvas
          width={480}
          height={510}
          ref={canvas}
          aria-label="Expression preview"
        />
        <label>
          Frame {at}
          <input
            type="range"
            min={clip.start}
            max={clip.end - 1}
            value={at}
            onChange={(e) => seek(+e.target.value)}
          />
        </label>
        <p>{s.script || "Add caption text in Story for script timing."}</p>
      </div>
      <fieldset disabled={busy}>
        <label>
          Emotion
          <select
            value={current.mood}
            onChange={(e) =>
              set({ ...draft, mood: schema.shape.mood.parse(e.target.value) })
            }
          >
            {schema.shape.mood.options.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        {(["emotion", "gazeX", "gazeY", "blinkPeriod"] as const).map((k, i) => {
          const spec = expression[k].unwrap(),
            v = current[k] ?? [1, 0, 0, 103][i];
          return (
            <label key={k}>
              {["Strength", "Look X", "Look Y", "Blink interval"][i]} · {v}
              <input
                aria-label={k}
                type="range"
                min={spec.minValue!}
                max={spec.maxValue!}
                step={i === 3 ? 1 : 0.05}
                value={v}
                onChange={(e) => set({ ...draft, [k]: +e.target.value })}
              />
            </label>
          );
        })}
        <label>
          Glance
          <input
            type="checkbox"
            checked={!!current.glance}
            onChange={(e) => set({ ...draft, glance: e.target.checked })}
          />
        </label>
        <label>
          Lip sync
          <select
            aria-label="Lip sync"
            value={current.lipMode ?? "Off"}
            onChange={(e) =>
              set({
                ...draft,
                lipMode: expression.lipMode.parse(e.target.value),
              })
            }
          >
            <option>Off</option>
            <option>Script</option>
            <option disabled={!current.lipFrames}>Audio</option>
          </select>
        </label>
        {tracks.length ? (
          <>
            <label>
              Voice track
              <select value={track} onChange={(e) => pick(+e.target.value)}>
                {tracks.map((a, i) => (
                  <option key={i} value={i}>
                    {a.name} · F{a.at}
                  </option>
                ))}
              </select>
            </label>
            <button onClick={analyze}>Sync from audio</button>
          </>
        ) : (
          <small>Import a voice track to sync from audio.</small>
        )}
        <p role="status">{busy ? "Reading audio…" : status}</p>
        <button className="accent" onClick={() => apply(draft)}>
          Apply expression
        </button>
      </fieldset>
    </div>
  );
}
