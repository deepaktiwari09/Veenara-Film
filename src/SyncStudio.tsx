import { useState } from "react";
import { align, syncSpeech } from "./align";
import { decode, source } from "./media";
import { sizes, type Timeline, type Scene } from "./model";
import { ShotPreview } from "./ShotPreview";
export function SyncStudio({
  timeline: t,
  index,
  offset,
  apply,
}: {
  timeline: Timeline;
  index: number;
  offset: number;
  apply: (patch: Partial<Scene>) => void;
}) {
  const tracks = t.tracks ?? [],
    c = t.clips[index],
    s = c.scene;
  const [i, pick] = useState(
      Math.max(
        0,
        tracks.findLastIndex((a) => a.cueId),
      ),
    ),
    [data, set] = useState<ReturnType<typeof align>>(),
    [error, report] = useState(""),
    [loading, busy] = useState(false),
    [at, seek] = useState(0),
    [mood, change] = useState(s.mood);
  const track = tracks[i],
    cue = t.cues?.find((v) => v.id === track?.cueId);
  const [w, h] = sizes[t.ratio],
    shift = offset - c.start - (track?.at ?? 0);
  const patch = data ? syncSpeech(data, shift, s.frames, mood) : {};
  const frame = c.start + at;
  async function analyze() {
    busy(true);
    set(undefined);
    report("");
    try {
      const audio = await decode(await source(track.key));
      const result = align(
        Array.from({ length: audio.numberOfChannels }, (_, i) =>
          audio.getChannelData(i),
        ),
        cue?.text || s.script,
        track.alignment,
      );
      if (
        !/[1-9a-f]/.test(
          syncSpeech(result, shift, s.frames, mood).speechEnergy.slice(
            c.start,
            c.end,
          ),
        )
      )
        throw Error("No audible overlap with this shot");
      set(result);
    } catch (e) {
      report(String(e));
    } finally {
      busy(false);
    }
  }
  return (
    <div className="cast-studio">
      <div>
        <ShotPreview
          scene={{ ...s, ...patch }}
          at={at}
          sourceFrame={frame}
          frameCount={c.end - c.start}
          aspect={w / h}
          seek={seek}
        />
        <p>
          Phoneme:{" "}
          {data?.phones
            .filter((v) => v.ms <= ((frame + shift + 0.5) * 1000) / 30)
            .at(-1)?.text || "—"}
        </p>
      </div>
      <fieldset disabled={loading}>
        <label>
          Voice track
          <select
            aria-label="Recording"
            value={i}
            onChange={(e) => {
              pick(+e.target.value);
              set(undefined);
            }}
          >
            {tracks.map((a, j) => (
              <option key={j} value={j}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <p>{cue?.text || s.script}</p>
        <label>
          Speaking emotion
          <select
            aria-label="Mood"
            value={mood}
            onChange={(e) => change(e.target.value as Scene["mood"])}
          >
            {["Curious", "Happy", "Shocked", "Angry"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <button disabled={!track} onClick={() => void analyze()}>
          Align speech
        </button>
        <p role="status">
          {error ||
            (!track
              ? "Import a recording first."
              : loading
                ? "Analyzing…"
                : data
                  ? `${data.words.length} words · ${data.phones.length} phones · ${track.alignment?.phones.length ? "Engine phonemes" : "Estimated sounds"}`
                  : "")}
        </p>
        {data && (
          <>
            <button className="accent" onClick={() => apply(patch)}>
              Apply speech sync
            </button>
            <p>
              {track.alignment?.words.length
                ? "Engine word markers"
                : "Estimated word markers"}
            </p>
            {data.words.map((v, i) => {
              const f = Math.round(v.ms * 0.03) - shift;
              return (
                <button
                  key={i}
                  disabled={f < c.start || f >= c.end}
                  onClick={() => seek(f - c.start)}
                >
                  {v.text} · F{f}
                </button>
              );
            })}
          </>
        )}
      </fieldset>
    </div>
  );
}
