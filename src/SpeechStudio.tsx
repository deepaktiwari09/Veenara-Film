import { useState, useEffect, useRef } from "react";
import { alignment, type Alignment } from "./align";
import { adapters, synthesize, type Settings } from "./speech";
import { resolveVoice, type Cue, type Voice } from "./voices";
import { decode, storeTrack } from "./media";
import type { Track } from "./model";
const defaults: Settings = {
  adapter: "System",
  model: "tts-1",
  voice: "",
  speed: 1,
  port: 8188,
  job: "",
  seed: 123,
};
export function SpeechStudio({
  voices,
  cues,
  save,
}: {
  voices: Voice[];
  cues: Cue[];
  save: (track: Track) => void;
}) {
  const [i, select] = useState(0),
    [settings, set] = useState<Settings>(() => ({
      ...defaults,
      ...JSON.parse(localStorage.getItem("speech-settings") ?? "{}"),
    })),
    [error, report] = useState(""),
    [loading, busy] = useState(false),
    [file, result] = useState<File>(),
    [url, play] = useState("");
  const controller = useRef(new AbortController());
  const timing = useRef<Alignment | undefined>(undefined);
  const c = cues[i],
    voice = resolveVoice(voices, c);
  useEffect(() => {
    const uri = file ? URL.createObjectURL(file) : "";
    play(uri);
    return () => {
      if (uri) URL.revokeObjectURL(uri);
    };
  }, [file]);
  useEffect(() => {
    controller.current = new AbortController();
    return () => controller.current.abort();
  }, []);
  function change(patch: Partial<Settings>) {
    set({ ...settings, ...patch });
    result(undefined);
    report("");
  }
  async function run() {
    busy(true);
    report("");
    result(undefined);
    try {
      localStorage.setItem(
        "speech-settings",
        JSON.stringify({ ...settings, job: "" }),
      );
      const data = await synthesize(
        c,
        voice,
        settings,
        controller.current.signal,
      );
      const response =
        settings.adapter === "System" ? JSON.parse(data) : undefined;
      timing.current = response ? alignment.parse(response) : undefined;
      const bytes = Uint8Array.from(atob(response?.audio ?? data), (ch) =>
        ch.charCodeAt(0),
      );
      const flac = String.fromCharCode(...bytes.slice(0, 4)) === "fLaC";
      const audio = new File(
        [bytes],
        `${c.role} · F${c.at}.${flac ? "flac" : "wav"}`,
        { type: flac ? "audio/flac" : "audio/wav" },
      );
      const decoded = await decode(audio);
      if (!decoded.length) throw Error("Empty recording");
      result(audio);
    } catch (e) {
      report(String(e));
    } finally {
      busy(false);
    }
  }
  const drama = settings.adapter === "Drama 3";
  return (
    <fieldset disabled={loading}>
      <label>
        Cue
        <select
          aria-label="Cue"
          value={i}
          onChange={(e) => {
            select(+e.target.value);
            result(undefined);
          }}
        >
          {cues.map((v, j) => (
            <option key={v.id} value={j}>
              {v.role} · F{v.at}
            </option>
          ))}
        </select>
      </label>
      <p>{c.text}</p>
      <p>
        {voice?.name} · {c.language || voice?.language} ·{" "}
        {c.direction || voice?.direction}
      </p>
      <label>
        Adapter
        <select
          aria-label="Adapter"
          value={settings.adapter}
          onChange={(e) =>
            change({ adapter: e.target.value as Settings["adapter"] })
          }
        >
          {adapters.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
      {settings.adapter !== "System" && (
        <label>
          Localhost port
          <input
            type="number"
            min={1}
            max={65535}
            value={settings.port}
            onChange={(e) => change({ port: +e.target.value })}
          />
        </label>
      )}
      {drama ? (
        <>
          <p>
            Requires an approved ComfyUI Drama 3 job matching text and seed.
            Single invented voice. Closing stops waiting, not the server job.
          </p>
          <label>
            Approved job
            <input
              value={settings.job}
              onChange={(e) => change({ job: e.target.value })}
            />
          </label>
          <label>
            Seed
            <input
              type="number"
              min={0}
              value={settings.seed}
              onChange={(e) => change({ seed: +e.target.value })}
            />
          </label>
        </>
      ) : (
        <>
          {settings.adapter === "Local speech API" && (
            <label>
              Model
              <input
                value={settings.model}
                onChange={(e) => change({ model: e.target.value })}
              />
            </label>
          )}
          <label>
            Voice ID
            <input
              placeholder={
                settings.adapter === "System"
                  ? "Installed Windows voice or automatic"
                  : voice?.name
              }
              value={settings.voice}
              onChange={(e) => change({ voice: e.target.value })}
            />
          </label>
          <label>
            Speed · {settings.speed}
            <input
              aria-label="Speed"
              type="range"
              min={0.5}
              max={2}
              step={0.1}
              value={settings.speed}
              onChange={(e) => change({ speed: +e.target.value })}
            />
          </label>
        </>
      )}
      <button onClick={() => void run()}>Generate speech</button>
      <p role="status">{loading ? "Generating…" : error}</p>
      {file && (
        <>
          <audio controls src={url} />
          <button
            className="accent"
            onClick={async () => {
              busy(true);
              try {
                save({
                  ...(await storeTrack(file, c.at)),
                  cueId: c.id,
                  alignment: timing.current,
                });
              } catch (e) {
                report(String(e));
              } finally {
                busy(false);
              }
            }}
          >
            Add recording
          </button>
        </>
      )}
    </fieldset>
  );
}
