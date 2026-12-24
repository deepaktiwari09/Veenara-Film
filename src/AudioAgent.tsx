import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import {
  audioCall,
  audioFile,
  discoverAudio,
  exportTake,
  jobSchema,
  runAudio,
  takeList,
  voicesSchema,
  type AudioJob,
  type Kind,
} from "./audioClient";
import {
  audioBinding,
  resolveBinding,
  type AudioBinding,
} from "./audioBindings";
import { decode, source, storeTrack, mix } from "./media";
import { sound } from "./engine/sound";
import { flat } from "./engine/master";
import { total, type Track } from "./model";
import { align, syncSpeech } from "./align";
import { scriptCues } from "./voices";
import {
  type Asset,
  type Project,
  type Clip,
  type Timeline,
  defaults,
  id,
} from "./model";
import { publish } from "./assets";
import "./audioAgent.css";

function useAudio() {
  const [state, show] = useState(""),
    [job, progress] = useState<AudioJob>(),
    [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function task(fn: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    show("Connecting…");
    progress(undefined);
    try {
      show(await fn());
    } catch (e) {
      show(String(e));
    } finally {
      setBusy(false);
    }
  }
  function report(j: AudioJob) {
    progress(j);
    show(
      `Job #${j.id} · ${j.method.slice(6)} · ${j.status}${j.status === "pending" ? " — check Agent for approval" : ""}`,
    );
  }
  const status = (
    <>
      <div role="status">{state}</div>
      {busy && job && (
        <div>
          <progress
            aria-label="Audio Agent job"
            max={100}
            value={job.status === "pending" ? undefined : job.progress}
          />
          <button
            type="button"
            disabled={!["pending", "running"].includes(job.status)}
            onClick={() =>
              audioCall("cancel_job", { job: job.id }).catch((e) =>
                show(String(e)),
              )
            }
          >
            Cancel #{job.id}
          </button>
        </div>
      )}
    </>
  );
  return {
    task,
    busy,
    status,
    report,
    mounted,
    run: (name: string, args = {}) =>
      runAudio(name, args, report, audioCall, () => mounted.current),
  };
}
export function AudioConnection() {
  const { task, busy, status, run } = useAudio();
  const [info, set] = useState<Awaited<ReturnType<typeof discoverAudio>>>();
  const [jobs, list] = useState<AudioJob[]>([]);
  return (
    <fieldset className="audio-agent">
      <legend>Audio Agent Studio</legend>
      <p>
        Local MCP · Keep the audio app open and allow local clients in Agent →
        Connections. Review queued requests there.
      </p>
      {info && (
        <>
          <strong>
            Connected · v{info.version} · {info.tools.length} tools
          </strong>
          <small>{info.path}</small>
        </>
      )}
      <div className="audio-actions">
        <button
          disabled={busy}
          onClick={() =>
            task(async () => {
              set(undefined);
              set(await discoverAudio());
              return "MCP access verified.";
            })
          }
        >
          Test connection
        </button>
        <button
          disabled={busy}
          onClick={() =>
            task(async () => {
              await audioCall("open");
              return "Audio app launched.";
            })
          }
        >
          Open audio app
        </button>
        <button
          disabled={busy}
          onClick={() =>
            task(async () => {
              const models = z
                .record(z.string(), z.boolean())
                .parse(await run("list_models"));
              return Object.entries(models)
                .map(([k, v]) => `${k}: ${v ? "registered" : "missing"}`)
                .join(" · ");
            })
          }
        >
          Check models
        </button>
        <button
          disabled={busy}
          onClick={() =>
            task(async () => {
              list(jobSchema.array().parse(await audioCall("list_jobs")));
              return "External jobs refreshed.";
            })
          }
        >
          Refresh jobs
        </button>
      </div>
      {status}
      {jobs.map((j) => (
        <div key={j.id}>
          #{j.id} · {j.method} · {j.status} {j.progress}%
          <button
            disabled={busy}
            onClick={() =>
              task(async () => {
                const result = jobSchema.parse(
                  await audioCall("get_job_status", { job: j.id }),
                );
                return `#${result.id} ${result.status} · ${Array.isArray(result.result) ? result.result.length + " entries" : JSON.stringify(result.result ?? null).slice(0, 400)}`;
              })
            }
          >
            Details
          </button>
        </div>
      ))}
    </fieldset>
  );
}
type Recording = { file: File; take?: number; seconds: number; key?: string };
function Listen({ mediaKey, file }: { mediaKey?: string; file?: File }) {
  const [url, set] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!file || !canvas.current) return;
    let active = true;
    void decode(file)
      .then((buffer) => {
        const ctx = canvas.current?.getContext("2d");
        if (!active || !ctx) return;
        const pcm = buffer.getChannelData(0);
        ctx.clearRect(0, 0, 300, 48);
        ctx.fillStyle = "#b4eb76";
        for (let i = 0; i < 150; i++) {
          let peak = 0;
          for (
            let j = Math.floor((i * pcm.length) / 150);
            j < ((i + 1) * pcm.length) / 150;
            j++
          )
            peak = Math.max(peak, Math.abs(pcm[j]));
          ctx.fillRect(i * 2, 24 - 22 * peak, 1, 1 + 44 * peak);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [file]);
  useEffect(() => {
    let alive = true,
      link = "";
    set("");
    if (file || mediaKey)
      void (file ? Promise.resolve(file) : source(mediaKey!))
        .then((b) => {
          if (alive) set((link = URL.createObjectURL(b)));
        })
        .catch(() => set("missing"));
    return () => {
      alive = false;
      if (link) URL.revokeObjectURL(link);
    };
  }, [mediaKey, file]);
  return (
    <>
      {file && (
        <canvas
          aria-label="Audio waveform"
          ref={canvas}
          width={300}
          height={48}
          style={{ width: "100%" }}
        />
      )}
      {url === "missing" ? (
        <small>Missing local audio</small>
      ) : url ? (
        <audio controls preload="metadata" src={url} />
      ) : null}
    </>
  );
}
function VoicePicker({
  name,
  value,
  save,
}: {
  name: string;
  value?: number;
  save: (v?: number) => void;
}) {
  const { task, run, status, busy } = useAudio();
  const [voices, list] = useState<z.infer<typeof voicesSchema>>([]),
    [file, choose] = useState<File>(),
    [transcript, write] = useState(""),
    [authorization, authorize] = useState("");
  return (
    <div className="audio-agent">
      <label>
        {name} · Voice Lab
        <select
          disabled={busy}
          value={value ?? ""}
          onChange={(e) => save(+e.target.value || undefined)}
        >
          <option value="">No linked voice</option>
          {value && !voices.some((v) => v.id === value) && (
            <option value={value}>Voice #{value}</option>
          )}
          {voices.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name} · #{v.id}
              {v.reference ? " · Reference" : ""}
            </option>
          ))}
        </select>
      </label>
      <button
        disabled={busy}
        onClick={() =>
          task(async () => {
            const vs = voicesSchema.parse(await run("list_voices"));
            list(vs);
            return `${vs.length} voices available.`;
          })
        }
      >
        Load voices
      </button>
      <details>
        <summary>New reference · 3–20 s</summary>
        <label>
          Reference recording
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => choose(e.target.files?.[0])}
          />
        </label>
        <Listen file={file} />
        <label>
          Reference transcript
          <textarea
            maxLength={600}
            value={transcript}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <label>
          Authorization record
          <input
            maxLength={300}
            value={authorization}
            onChange={(e) => authorize(e.target.value)}
          />
        </label>
        <button
          disabled={
            busy || !file || !transcript.trim() || !authorization.trim()
          }
          onClick={() =>
            task(async () => {
              if (!file || file.size > 16 * 1024 * 1024)
                throw Error("Choose a recording under 16 MiB.");
              const { duration } = await decode(file);
              if (duration < 3 || duration > 20)
                throw Error("Choose a 3–20 second recording.");
              const data = await new Promise<string>((ok, no) => {
                const r = new FileReader();
                r.onload = () => ok(String(r.result).split(",")[1]);
                r.onerror = no;
                r.readAsDataURL(file);
              });
              const { voice } = z.object({ voice: z.int().positive() }).parse(
                await run("voice_save", {
                  name,
                  transcript,
                  authorization,
                  data,
                }),
              );
              list((v) => [...v, { name, id: voice, reference: true }]);
              return `Voice #${voice} created. Select it above to link.`;
            })
          }
        >
          Create in Voice Lab
        </button>
      </details>
      {status}
    </div>
  );
}
function TakePicker({
  kind,
  text,
  voice,
  sounds,
  commit,
  action,
  blocked,
}: {
  kind: Kind;
  text?: string;
  voice?: number;
  sounds: Asset[];
  commit: (r: Recording, key: string) => void;
  action: string;
  blocked?: (r: Recording) => string;
}) {
  const { task, busy, status, run, report, mounted } = useAudio();
  const [rows, list] = useState<{ id: number; name: string }[]>([]),
    [take, select] = useState(0),
    [recording, choose] = useState<Recording>(),
    [prompt, write] = useState(""),
    [seconds, duration] = useState(3),
    [job, resume] = useState("");
  const latest = useRef(commit);
  latest.current = commit;
  const input = useRef(text);
  input.current = text;
  async function load(file: File, take?: number, key?: string) {
    if (file.size > 160 * 1024 * 1024)
      throw Error("Choose a file under 160 MiB.");
    const buffer = await decode(file);
    if (!buffer.length) throw Error("Empty recording");
    if (input.current !== text)
      throw Error("Line changed. Fetch the correct take from history.");
    if (!file.type)
      file = new File([file], file.name, { type: "audio/unknown" });
    choose({ file, seconds: buffer.duration, take, key });
    return "Ready to preview.";
  }
  async function fetchTake(id: number) {
    const exportId = await exportTake(
      kind,
      id,
      report,
      audioCall,
      () => mounted.current,
    );
    return load(await audioFile(exportId, `${kind} #${id}`), id);
  }
  const warning = recording && blocked?.(recording);
  return (
    <div className="audio-agent">
      <fieldset disabled={busy}>
        <label>
          Upload audio
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) task(() => load(f));
              e.target.value = "";
            }}
          />
        </label>
        {sounds.length > 0 && (
          <label>
            Project sounds
            <select
              value=""
              onChange={(e) => {
                const a = sounds[+e.target.value];
                if (a)
                  task(async () => {
                    const key = a.sound!.key;
                    return load(
                      new File([await source(key)], a.name),
                      undefined,
                      key,
                    );
                  });
              }}
            >
              <option value="" disabled>
                Choose recording…
              </option>
              {sounds.map((a, i) => (
                <option key={a.id} value={i}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <button
          onClick={() =>
            task(async () => {
              const data = takeList(
                kind,
                await run(kind === "speech" ? "speech_history" : "library"),
              );
              list(data);
              select(data[0]?.id ?? 0);
              return `${data.length} ${kind} takes.`;
            })
          }
        >
          Browse Audio Agent {kind === "speech" ? "speech" : "effects"}
        </button>
        {rows.length > 0 && (
          <>
            <select
              aria-label="Audio Agent take"
              value={take}
              onChange={(e) => select(+e.target.value)}
            >
              {rows.map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.id} · {r.name}
                </option>
              ))}
            </select>
            <button onClick={() => task(() => fetchTake(take))}>
              Fetch WAV
            </button>
          </>
        )}
        <details>
          <summary>
            {kind === "speech" ? "Drama-3 speech" : "MOSS sound effect"}
          </summary>
          {kind === "effect" ? (
            <>
              <label>
                Describe the sound
                <textarea
                  value={prompt}
                  maxLength={1000}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <label>
                Seconds · 1–30
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={seconds}
                  onChange={(e) => duration(+e.target.value)}
                />
              </label>
            </>
          ) : (
            <p>
              {voice ? `Voice #${voice}` : "Default seeded voice"} ·{" "}
              {text || "Enter a line above."}
            </p>
          )}
          <button
            disabled={
              kind === "speech"
                ? !text?.trim()
                : !prompt.trim() ||
                  seconds < 1 ||
                  seconds > 30 ||
                  !Number.isInteger(seconds)
            }
            onClick={() =>
              task(async () => {
                const result =
                  kind === "speech"
                    ? await run("generate_speech", {
                        text,
                        ...(voice ? { voice } : {}),
                      })
                    : await run("generate_sound_effect", { prompt, seconds });
                const { take } = z
                  .object({ take: z.int().positive() })
                  .parse(result);
                if (!mounted.current) return "Saved in Audio Agent";
                return fetchTake(take);
              })
            }
          >
            Generate and fetch
          </button>
        </details>
        <details>
          <summary>Recover completed export</summary>
          <label>
            WAV export job #
            <input
              type="number"
              min="1"
              value={job}
              onChange={(e) => resume(e.target.value)}
            />
          </label>
          <button
            disabled={!+job}
            onClick={() =>
              task(async () => load(await audioFile(+job, `Export ${job}`)))
            }
          >
            Recover WAV
          </button>
        </details>
      </fieldset>
      {status}
      {recording && (
        <>
          <strong>
            {recording.file.name} · {recording.seconds.toFixed(2)} s
          </strong>
          <Listen file={recording.file} />
          {warning && <p role="alert">{warning}</p>}
          <button
            className="accent"
            disabled={busy || !!warning}
            onClick={() =>
              task(async () => {
                const key =
                  recording.key ?? (await storeTrack(recording.file, 0)).key;
                if (mounted.current) {
                  latest.current(recording, key);
                  choose(undefined);
                }
                return "Saved locally.";
              })
            }
          >
            {action}
          </button>
        </>
      )}
    </div>
  );
}
export function NewSound({ add }: { add: (a: Asset) => void }) {
  return (
    <details className="audio-agent">
      <summary>+ Import or generate sound</summary>
      <TakePicker
        kind="effect"
        sounds={[]}
        action="Save to Catalog"
        commit={(r, key) =>
          add({
            id: id(),
            kind: "Sound",
            name: r.file.name,
            scene: defaults,
            sound: { key, volume: 0.8 },
          })
        }
      />
    </details>
  );
}
export function TimelineNarration({
  project,
  timeline,
  save,
  voice,
}: {
  project: Project;
  timeline: Timeline;
  save: (track: Track) => boolean;
  voice: (value?: number) => void;
}) {
  const [text, write] = useState(() =>
    scriptCues(timeline)
      .filter((c) => c.role === "Narrator")
      .map((c) => c.text)
      .join("\n"),
  );
  const frames = total(timeline.clips);
  return (
    <details className="audio-agent">
      <summary>Whole timeline narration · {(frames / 30).toFixed(2)} s</summary>
      <p>One recording from frame 0, continuous across shot boundaries.</p>
      <VoicePicker name="Narrator" value={project.narratorVoice} save={voice} />
      <label>
        Narration text
        <textarea value={text} onChange={(e) => write(e.target.value)} />
      </label>
      <TakePicker
        key={project.narratorVoice}
        kind="speech"
        text={text}
        voice={project.narratorVoice}
        sounds={project.assets.filter((a) => a.sound && !a.archived)}
        action="Add narration track"
        blocked={(r) =>
          r.seconds > frames / 30 + 0.00001
            ? "Recording exceeds the timeline. Extend the picture or choose a shorter take."
            : ""
        }
        commit={(r, key) => {
          if (
            !save({
              name: `Narration · ${r.file.name}`,
              key,
              at: 0,
              volume: 1,
              strip: { ...flat, voice: true },
            })
          )
            throw Error("Narration rejected. Check audio locks.");
        }}
      />
    </details>
  );
}
type Target = {
  project: Project;
  asset?: Asset;
  clip?: Clip;
  timeline?: Timeline;
  start?: number;
  save: (list: AudioBinding[]) => boolean;
  voice: (v?: number) => void;
  disabled?: boolean;
  sync?: (value: ReturnType<typeof syncSpeech>) => boolean;
};
export function ItemAudio({
  project,
  asset,
  clip,
  timeline,
  start = 0,
  save,
  voice,
  disabled,
  sync,
}: Target) {
  const owner = asset ?? clip!,
    bindings = owner.audioBindings ?? [],
    character = asset?.kind === "Character";
  const [role, mode] = useState<AudioBinding["role"]>(
    asset?.kind === "Environment" ? "Ambience" : clip ? "Dialogue" : "Effect",
  );
  const [preview, play] = useState<File>();
  useEffect(() => play(undefined), [clip]);
  const [trigger, change] = useState<AudioBinding["trigger"]>("Start"),
    [offset, move] = useState(0),
    [frames, span] = useState(0),
    [volume, gain] = useState(0.8),
    [loop, repeat] = useState(role === "Ambience");
  const [line, write] = useState(clip?.scene.script ?? ""),
    [speaker, cast] = useState(clip?.scene.actor ?? ""),
    [editing, edit] = useState<number>();
  const speech = role === "Dialogue" || role === "Narration";
  const actors = project.assets.filter(
    (a) => a.kind === "Character" && !a.archived,
  );
  const actor =
    actors.find(
      (a) =>
        a.id === clip?.origins?.Character?.asset && a.scene.actor === speaker,
    ) ?? actors.find((a) => a.name === speaker || a.scene.actor === speaker);
  const voiceId =
    role === "Narration" ? project.narratorVoice : actor?.audioVoice;
  const length = clip ? clip.end - clip.start : 18000;
  const cues = (timeline ? (timeline.cues ?? scriptCues(timeline)) : [])
    .filter((c) => c.at >= start && c.at < start + length)
    .sort((a, b) => a.at - b.at);
  const { task, status, busy, mounted } = useAudio();
  const current = useRef(clip);
  current.current = clip;
  const lines = bindings.filter(
    (b) =>
      b.role === "Dialogue" &&
      b.speaker === clip?.scene.actor &&
      b.trigger === "Start",
  );
  async function syncLines() {
    if (!clip || !sync) throw Error("Choose a speaking clip");
    const n = clip.scene.frames;
    const lip = Array(n).fill("0"),
      energy = Array(n).fill("0");
    for (const b of lines) {
      const buffer = await decode(await source(b.key));
      const data = align(
        Array.from({ length: buffer.numberOfChannels }, (_, i) =>
          buffer.getChannelData(i),
        ),
        b.line ?? "",
      );
      const motion = syncSpeech(
        data,
        0,
        Math.min(b.frames ?? n, data.energy.length),
        clip.scene.mood,
      );
      for (let f = 0; f < motion.lipFrames.length && b.offset + f < n; f++) {
        lip[b.offset + f] = motion.lipFrames[f];
        energy[b.offset + f] = motion.speechEnergy[f];
      }
    }
    if (!mounted.current || current.current !== clip)
      throw Error("Clip changed. Retry sync.");
    if (
      !sync({
        lipFrames: lip.join(""),
        speechEnergy: energy.join(""),
        lipMode: "Audio",
        speechMood: clip.scene.mood,
      })
    )
      throw Error("Check performance locks.");
    return "Estimated mouth motion applied. Review playback.";
  }
  function binding(r: Recording, key: string) {
    return audioBinding.parse({
      key,
      name: r.file.name,
      role,
      volume,
      trigger: speech ? "Start" : trigger,
      offset: offset + (speech || trigger === "Start" ? (clip?.start ?? 0) : 0),
      frames: frames || undefined,
      loop: !speech && loop,
      take: r.take,
      ...(speech
        ? {
            speaker: role === "Narration" ? "Narrator" : speaker,
            line,
            voice: voiceId,
          }
        : {}),
    });
  }
  return (
    <details className="audio-agent">
      <summary>
        {character
          ? "Voice · Audio Agent Studio"
          : `Audio · ${bindings.length} assigned`}
      </summary>
      <fieldset disabled={disabled}>
        {character ? (
          <VoicePicker
            name={asset.name}
            value={asset.audioVoice}
            save={voice}
          />
        ) : (
          <>
            {clip && (
              <>
                <button
                  disabled={busy}
                  onClick={() =>
                    task(async () => {
                      const t = { clips: [clip!], master: timeline?.master };
                      const data = await mix(t, sound(t));
                      if (current.current !== clip)
                        throw Error("Clip changed. Retry preview.");
                      play(
                        new File([data], "Clip preview.wav", {
                          type: "audio/wav",
                        }),
                      );
                      return "Clip mix ready · excludes timeline tracks.";
                    })
                  }
                >
                  Preview clip mix
                </button>
                <Listen file={preview} />
              </>
            )}
            {bindings.map((b, i) => (
              <div className="audio-entry" key={`${i}-${b.key}`}>
                <strong>
                  {b.role} · {b.name}
                </strong>
                <small>
                  {b.speaker} {b.trigger} +{b.offset}f ·{" "}
                  {b.frames ? `${b.frames}f` : "To end"}{" "}
                  {b.loop ? "· Loop" : ""}{" "}
                  {clip && !resolveBinding(clip, b) ? "· Inactive" : ""}
                </small>
                {b.line && <p>{b.line}</p>}
                <Listen mediaKey={b.key} />
                <label>
                  Level
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step=".01"
                    value={b.volume}
                    onChange={(e) =>
                      save(
                        bindings.map((v, j) =>
                          i === j ? { ...v, volume: +e.target.value } : v,
                        ),
                      )
                    }
                  />
                </label>
                <button
                  onClick={() => {
                    edit(i);
                    mode(b.role);
                    change(b.trigger);
                    move(
                      Math.max(
                        0,
                        b.offset -
                          (b.trigger === "Start" ? (clip?.start ?? 0) : 0),
                      ),
                    );
                    span(b.frames ?? 0);
                    gain(b.volume);
                    repeat(b.loop);
                    write(b.line ?? "");
                    cast(b.speaker ?? clip?.scene.actor ?? "");
                  }}
                >
                  Edit / replace
                </button>
                <button
                  onClick={() => {
                    edit(undefined);
                    save(bindings.filter((_, j) => i !== j));
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
            {sync && lines.length > 0 && (
              <button disabled={busy} onClick={() => task(syncLines)}>
                Sync {clip?.scene.actor} mouth · estimated
              </button>
            )}
            {status}
            {editing !== undefined && (
              <button onClick={() => edit(undefined)}>
                Cancel replacement
              </button>
            )}
            {cues.length > 0 && (
              <small>
                {timeline?.cues
                  ? "Voice Studio slots"
                  : "Estimated script slots"}{" "}
                · select a line
              </small>
            )}
            {cues.map((c, i) => (
              <button
                key={c.id}
                onClick={() => {
                  mode(c.role === "Narrator" ? "Narration" : "Dialogue");
                  change("Start");
                  cast(c.role);
                  write(c.text);
                  move(c.at - start);
                  span((cues[i + 1]?.at ?? start + length) - c.at);
                }}
              >
                {c.role} · {c.at - start}f · {c.text}
              </button>
            ))}
            <label>
              Audio role
              <select
                value={role}
                onChange={(e) => {
                  const v = e.target.value as typeof role;
                  mode(v);
                  repeat(v === "Ambience");
                  change("Start");
                }}
              >
                {[
                  "Effect",
                  "Ambience",
                  ...(clip ? ["Dialogue", "Narration"] : []),
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            {speech ? (
              <>
                {role === "Narration" ? (
                  <VoicePicker
                    name="Narrator"
                    value={project.narratorVoice}
                    save={voice}
                  />
                ) : (
                  <label>
                    Speaker ·{" "}
                    {voiceId ? `Voice #${voiceId}` : "Link a voice in Catalog"}
                    <select
                      value={speaker}
                      onChange={(e) => cast(e.target.value)}
                    >
                      {[
                        ...new Set([
                          speaker,
                          clip?.scene.actor,
                          ...actors.map((a) => a.scene.actor),
                        ]),
                      ]
                        .filter(Boolean)
                        .map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                    </select>
                  </label>
                )}
                <label>
                  Spoken text
                  <textarea
                    value={line}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
              </>
            ) : (
              <>
                <label>
                  Trigger
                  <select
                    value={trigger}
                    onChange={(e) => change(e.target.value as typeof trigger)}
                  >
                    {audioBinding.shape.trigger.options.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={loop}
                    onChange={(e) => repeat(e.target.checked)}
                  />{" "}
                  Loop recording
                </label>
              </>
            )}
            <label>
              Offset · frames
              <input
                type="number"
                min={0}
                value={offset}
                onChange={(e) => move(+e.target.value)}
              />
            </label>
            <label>
              Length · frames (0 = to end)
              <input
                type="number"
                min={0}
                value={frames}
                onChange={(e) => span(+e.target.value)}
              />
            </label>
            <small>
              30 fps · {(offset / 30).toFixed(2)} s{" "}
              {clip &&
                `· ${((frames || length - offset) / 30).toFixed(2)} s available`}
            </small>
            {editing !== undefined && bindings[editing] && (
              <button
                disabled={busy}
                onClick={() =>
                  task(async () => {
                    const b = bindings[editing!];
                    const seconds = (await decode(await source(b.key)))
                      .duration;
                    if (
                      offset >= length ||
                      frames < 0 ||
                      frames > length - offset ||
                      (speech &&
                        seconds > (frames || length - offset) / 30 + 0.00001)
                    )
                      throw Error("Recording does not fit this slot.");
                    if (current.current !== clip || !mounted.current)
                      throw Error("Item changed.");
                    const value = audioBinding.parse({
                      ...b,
                      role,
                      trigger: speech ? "Start" : trigger,
                      offset:
                        offset +
                        (speech || trigger === "Start"
                          ? (clip?.start ?? 0)
                          : 0),
                      frames: frames || undefined,
                      loop: !speech && loop,
                      line: speech ? line : undefined,
                      speaker: speech
                        ? role === "Narration"
                          ? "Narrator"
                          : speaker
                        : undefined,
                    });
                    if (
                      !save(bindings.map((v, i) => (i === editing ? value : v)))
                    )
                      throw Error("Check locks.");
                    edit(undefined);
                    return "Timing saved.";
                  })
                }
              >
                Save timing
              </button>
            )}
            <TakePicker
              key={`${role}/${editing}/${voiceId}/${speaker}`}
              text={line}
              voice={voiceId}
              kind={speech ? "speech" : "effect"}
              sounds={project.assets.filter((a) => a.sound && !a.archived)}
              action={
                editing === undefined ? "Assign recording" : "Replace recording"
              }
              blocked={(r) =>
                !Number.isInteger(offset) ||
                !Number.isInteger(frames) ||
                offset < 0 ||
                frames < 0 ||
                offset >= length ||
                frames > length - offset
                  ? "Check frame range."
                  : speech &&
                      r.seconds > (frames || length - offset) / 30 + 0.00001
                    ? "Recording exceeds this slot. Extend it or choose a shorter take."
                    : ""
              }
              commit={(r, key) => {
                const b = binding(r, key);
                if (
                  !save(
                    editing === undefined
                      ? [...bindings, b]
                      : bindings.map((v, i) => (i === editing ? b : v)),
                  )
                )
                  throw Error("Audio edit rejected. Check locks.");
                edit(undefined);
              }}
            />
          </>
        )}
      </fieldset>
    </details>
  );
}
export function AssetAudio({
  project,
  asset,
  disabled,
  update,
}: {
  project: Project;
  asset: Asset;
  disabled?: boolean;
  update: (fn: (a: Asset) => void) => boolean;
}) {
  if (asset.sound)
    return (
      <details className="audio-agent">
        <summary>Replace audio</summary>
        <fieldset disabled={disabled}>
          <TakePicker
            kind="effect"
            sounds={[]}
            action="Publish recording"
            commit={(_, key) =>
              update((a) =>
                publish(
                  a,
                  { ...a, sound: { key, volume: a.sound!.volume } },
                  "Replace audio",
                ),
              )
            }
          />
        </fieldset>
      </details>
    );
  return (
    <ItemAudio
      project={project}
      asset={asset}
      disabled={disabled}
      save={(audioBindings) =>
        update((a) => publish(a, { ...a, audioBindings }, "Sound assignment"))
      }
      voice={(audioVoice) =>
        update((a) => publish(a, { ...a, audioVoice }, "Voice Lab link"))
      }
    />
  );
}
