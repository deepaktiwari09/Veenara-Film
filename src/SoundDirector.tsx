import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { buses, trace } from "./foley";
import { id, type Timeline, type Track } from "./model";
import { storeTrack, decode } from "./media";
type Pass = { audio: string; report: string; path: string; events: string };
export function SoundDirector({
  timeline: t,
  python,
  save,
}: {
  timeline: Timeline;
  python: string;
  save: (track: Track) => void;
}) {
  const [muted, set] = useState<string[]>([]),
    [loading, busy] = useState(false),
    [seed, choose] = useState(42),
    [message, report] = useState(""),
    [events, list] = useState(""),
    [file, result] = useState<File>(),
    [url, play] = useState("");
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
        data: JSON.stringify(trace(t, muted, seed)),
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
        <button onClick={() => void run()}>Render Foley</button>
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
                  save({ ...(await storeTrack(file, 0)), foley: true });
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
