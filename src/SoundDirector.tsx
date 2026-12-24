import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { buses, trace } from "./foley";
import { directorSchema } from "./director";
import { acousticControls } from "./spatial";
import { id, type Timeline, type Track } from "./model";
import { storeTrack, decode } from "./media";
import { spatialCues, mixSamples, type Cue3 } from "./engine/spatialMix";
import { wave } from "./engine/sound";
import { total } from "./model";
import {
  performer,
  performerSchema,
  type Director,
  type Performer,
} from "./director";
type Pass = { audio: string; report: string; path: string; events: string };
export function SoundDirector({
  timeline: t,
  python,
  save,
  saveSpatial,
}: {
  timeline: Timeline;
  python: string;
  save: (track: Track | undefined, director: Director) => void;
  saveSpatial: (tracks: Track[]) => void;
}) {
  const [muted, set] = useState<string[]>(t.director?.muted ?? []),
    [performers, update] = useState(() =>
      [
        ...new Set(t.clips.filter((c) => !c.media).map((c) => c.scene.actor)),
      ].map(
        (name) =>
          t.director?.performers.find((a) => a.name === name) ??
          performer(name),
      ),
    ),
    [actor, pick] = useState(0),
    [world, configure] = useState<Partial<Director>>(t.director ?? {}),
    [loading, busy] = useState(false),
    [seed, choose] = useState(t.director?.seed ?? 42),
    [message, report] = useState(""),
    [events, list] = useState(""),
    [file, result] = useState<File>(),
    [url, play] = useState("");
  const current = performers[actor],
    director = { ...world, performers, muted, seed };
  const [samples, chooseSamples] = useState<File[]>([]);
  async function spatial() {
    busy(true);
    try {
      const frames = total(t.clips);
      if (
        frames > 9000 ||
        t.clips.some((c) => c.scene.space && c.timeMap?.length)
      )
        throw Error(
          "Use up to five minutes and constant speed for XYZ spatial mixing.",
        );
      const cues: Cue3[] = [];
      let at = 0;
      for (const c of t.clips) {
        if (c.scene.space && !c.media)
          for (const cue of spatialCues(c.scene.space, c.end))
            if (cue.frame >= c.start)
              cues.push({ ...cue, frame: at + cue.frame - c.start });
        at += c.end - c.start;
      }
      const bank = new Map<string, Float32Array>();
      for (const name of new Set(cues.map((c) => c.source))) {
        const file = samples.find(
          (a) =>
            a.name.replace(/\.[^.]+$/, "").toLowerCase() === name.toLowerCase(),
        );
        if (!file) continue;
        const audio = await decode(file),
          mono = new Float32Array(audio.length);
        for (let ch = 0; ch < audio.numberOfChannels; ch++) {
          const data = audio.getChannelData(ch);
          for (let i = 0; i < data.length; i++)
            mono[i] += data[i] / audio.numberOfChannels;
        }
        bank.set(name, mono);
      }
      const matched = cues.filter((c) => bank.has(c.source));
      if (!matched.length)
        throw Error("No matching recorded effects for these events.");
      const { stems } = mixSamples(matched, bank, frames);
      const tracks: Track[] = [];
      for (const [bus, data] of stems) {
        const bytes = wave(frames * 1600),
          pcm = new Int16Array(bytes.buffer, 44);
        for (let i = 0; i < data.length; i++)
          pcm[i] = Math.round(data[i] * 32767);
        const track = await storeTrack(
          new File([bytes], `XYZ · ${bus}.wav`, { type: "audio/wav" }),
          0,
        );
        tracks.push({ ...track, volume: 1 });
      }
      saveSpatial(tracks);
    } catch (e) {
      report(String(e));
    } finally {
      busy(false);
    }
  }
  function patch(change: Partial<Performer>) {
    update(performers.map((a) => (a === current ? { ...a, ...change } : a)));
    result(undefined);
  }
  useEffect(() => {
    const uri = file ? URL.createObjectURL(file) : "";
    play(uri);
    return () => {
      if (uri) URL.revokeObjectURL(uri);
    };
  }, [file]);
  async function run() {
    busy(true);
    list("");
    result(undefined);
    report("Evaluating motion and rendering stems…");
    try {
      const pass = await invoke<Pass>("direct_sound", {
        python,
        job: id(),
        data: JSON.stringify(trace({ ...t, director }, muted, seed)),
      });
      const audio = new File(
        [Uint8Array.from(atob(pass.audio), (c) => c.charCodeAt(0))],
        "Director · " + seed + ".wav",
        { type: "audio/wav" },
      );
      await decode(audio);
      result(audio);
      report(pass.report + " · " + pass.path);
      list(pass.events);
    } catch (e) {
      report(String(e));
    } finally {
      busy(false);
    }
  }
  return (
    <div className="cast-studio">
      {t.clips.some((c) => c.scene.space) && (
        <fieldset disabled={loading}>
          <legend>XYZ spatial mix</legend>
          <label htmlFor="xyz-effects">Local effect recordings</label>
          <input
            type="file"
            id="xyz-effects"
            multiple
            accept="audio/*"
            onChange={(e) => chooseSamples(Array.from(e.target.files ?? []))}
          />
          <p>
            Match by filename: Bamboo Hit, Metal Pipe Falling, Punch, Whoosh 3,
            Explosion. Unmatched events stay silent. Replaces tracks named XYZ ·
            [bus].wav.
          </p>
          <button
            type="button"
            disabled={!samples.length}
            onClick={() => void spatial()}
          >
            Mix XYZ stems
          </button>
        </fieldset>
      )}
      <fieldset disabled={loading}>
        <p>
          30 fps · 48 kHz stereo · 0.5–120 seconds. Uses the installed
          animate-true-shorts director, Python and FFmpeg.
        </p>
        <label>
          Seed
          <input
            type="number"
            value={seed}
            onChange={(e) => {
              choose(Math.trunc(+e.target.value));
              result(undefined);
            }}
          />
        </label>
        {current && (
          <details open>
            <summary>Character Foley</summary>
            <label>
              Performer
              <select
                aria-label="Performer"
                value={actor}
                onChange={(e) => pick(+e.target.value)}
              >
                {performers.map((a, i) => (
                  <option key={a.name} value={i}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Mass · {current.mass} kg
              <input
                type="range"
                min={5}
                max={250}
                value={current.mass}
                onChange={(e) => patch({ mass: +e.target.value })}
              />
            </label>
            {(["shoes", "fabric"] as const).map((k) => (
              <label key={k}>
                {k}
                <select
                  aria-label={k}
                  value={current[k]}
                  onChange={(e) => patch({ [k]: e.target.value })}
                >
                  {performerSchema.shape[k].options.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Exertion breaths
              <input
                type="checkbox"
                checked={current.breathing}
                onChange={(e) => patch({ breathing: e.target.checked })}
              />
            </label>
            <label>
              Comic blinks
              <input
                type="checkbox"
                checked={current.blinks}
                onChange={(e) => patch({ blinks: e.target.checked })}
              />
            </label>
          </details>
        )}
        <details>
          <summary>World Foley</summary>
          {(["bed", "surface"] as const).map((k) => (
            <label key={k}>
              {k}
              <select
                aria-label={k}
                value={world[k] ?? "Auto"}
                onChange={(e) => {
                  configure({ ...world, [k]: e.target.value });
                  result(undefined);
                }}
              >
                {directorSchema.shape[k].unwrap().options.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Contact reactions
            <input
              type="checkbox"
              checked={world.impacts ?? true}
              onChange={(e) => {
                configure({ ...world, impacts: e.target.checked });
                result(undefined);
              }}
            />
          </label>
        </details>
        <details>
          <summary>Spatial Audio</summary>
          <p>
            Camera-relative distance drives attenuation and Doppler. Foreground
            obstacles filter the sound.
          </p>
          {acousticControls.map(([key, label, min, max, step, initial]) => (
            <label key={key}>
              {label} · {world[key] ?? (key === "wet" ? "Auto" : initial)}
              <input
                aria-label={key}
                type="range"
                min={min}
                max={max}
                step={step}
                value={world[key] ?? initial}
                onChange={(e) => {
                  configure({ ...world, [key]: +e.target.value });
                  result(undefined);
                }}
              />
            </label>
          ))}
          <button
            onClick={() => {
              configure({
                ...world,
                width: undefined,
                units: undefined,
                wet: undefined,
                occlusion: undefined,
                roomScale: undefined,
              });
              result(undefined);
            }}
          >
            Reset acoustics
          </button>
        </details>
        {buses.map((bus) => (
          <label key={bus}>
            {bus}
            <input
              type="checkbox"
              checked={!muted.includes(bus)}
              onChange={(e) => {
                set(
                  e.target.checked
                    ? muted.filter((b) => b !== bus)
                    : [...muted, bus],
                );
                result(undefined);
              }}
            />
          </label>
        ))}
        <button
          disabled={t.clips.some((c) => c.scene.space)}
          onClick={() => void run()}
        >
          Render Foley
        </button>
        <button onClick={() => save(undefined, director)}>
          Save sound settings
        </button>
      </fieldset>
      <div>
        <p style={{ overflowWrap: "anywhere" }} role="status">
          {message}
        </p>
        {file && (
          <>
            <audio controls style={{ width: "100%" }} src={url} />
            <p>
              Replace the director pass and basic synth bed. Other timeline
              tracks stay separate. Render again after editing motion.
            </p>
            <button
              disabled={loading}
              className="accent"
              onClick={async () => {
                busy(true);
                try {
                  save(
                    { ...(await storeTrack(file, 0)), foley: true },
                    director,
                  );
                } catch (e) {
                  report(String(e));
                } finally {
                  busy(false);
                }
              }}
            >
              Apply director mix
            </button>
            <textarea aria-label="Events" readOnly rows={10} value={events} />
          </>
        )}
      </div>
    </div>
  );
}
