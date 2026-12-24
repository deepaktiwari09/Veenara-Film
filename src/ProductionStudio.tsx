import { useEffect, useRef, useState } from "react";
import { setMany } from "idb-keyval";
import { produce } from "./production";
import { id, type Timeline, type Asset } from "./model";
import { align, alignment } from "./align";
import { decode } from "./media";
import { synthesize } from "./speech";
import { audioQA } from "./audioQA";
import { visualQA } from "./visualQA";
export function Production({
  assets,
  t,
  save,
}: {
  t: Timeline;
  assets: Asset[];
  save: (next: Timeline, deliver: boolean) => Promise<void>;
}) {
  const [shots, limit] = useState(30),
    [seconds, duration] = useState(120),
    [speak, voice] = useState(false),
    [deliver, exporting] = useState(true),
    [busy, lock] = useState(false),
    [log, write] = useState<string[]>([]),
    [status, show] = useState("");
  const ref = useRef<AbortController | null>(null);
  useEffect(() => () => ref.current?.abort(), []);
  async function run() {
    const controller = new AbortController(),
      signal = controller.signal;
    ref.current = controller;
    lock(true);
    write([]);
    show("");
    const files: [string, File][] = [];
    const checkpoint = (s: string) => write((old) => [...old, s]);
    try {
      const next = await produce(
        t,
        shots,
        seconds * 30,
        signal,
        checkpoint,
        speak
          ? async (cue) => {
              const result = JSON.parse(
                await synthesize(
                  cue,
                  undefined,
                  {
                    adapter: "System",
                    port: 8188,
                    model: "",
                    voice: "",
                    speed: 1,
                    job: "",
                    seed: 0,
                  },
                  signal,
                ),
              );
              const file = new File(
                [Uint8Array.from(atob(result.audio), (x) => x.charCodeAt(0))],
                `${cue.role} F${cue.at}.wav`,
                { type: "audio/wav" },
              );
              const b = await decode(file),
                markers = alignment.parse(result),
                key = id();
              const data = align([b.getChannelData(0)], cue.text, markers);
              files.push([key, file]);
              return {
                length: Math.ceil(b.length / 1600),
                data,
                track: {
                  key,
                  name: file.name,
                  at: cue.at,
                  volume: 0.85,
                  alignment: markers,
                },
              };
            }
          : undefined,
        assets,
      );
      signal.throwIfAborted();
      if (files.length) await setMany(files);
      for (const scan of [
        () => audioQA(next, signal),
        () => visualQA(next, show, signal),
      ]) {
        signal.throwIfAborted();
        const report = await scan();
        checkpoint(
          `${report.stage} · ${report.summary} · ${report.findings.length} flags`,
        );
        const error = report.findings.find((f) => f.severity === "Error");
        if (error) throw Error(error.message);
      }
      signal.throwIfAborted();
      await save(next, deliver);
    } catch (e) {
      show(signal.aborted ? "Stopped at checkpoint" : String(e));
    } finally {
      lock(false);
    }
  }
  return (
    <div>
      <p>
        Current script → boards → animation → timed captions and sound →
        technical review → new timeline → optional queued MP4. Errors stop the
        run. Review flags remain in Quality Inspector.
      </p>
      <fieldset disabled={busy}>
        <label>
          Shot budget
          <input
            aria-label="Shot budget"
            type="number"
            min={1}
            max={300}
            value={shots}
            onChange={(e) => limit(+e.target.value)}
          />
        </label>
        <label>
          Seconds budget
          <input
            type="number"
            min={1}
            max={600}
            value={seconds}
            onChange={(e) => duration(+e.target.value)}
          />
        </label>
        <label>
          <input
            aria-label="System narration"
            type="checkbox"
            checked={speak}
            onChange={(e) => voice(e.target.checked)}
          />
          Windows system narration and lip sync
        </label>
        <label>
          <input
            type="checkbox"
            checked={deliver}
            onChange={(e) => exporting(e.target.checked)}
          />
          Queue verified MP4 export
        </label>
        <button onClick={() => void run()}>Run production</button>
      </fieldset>
      {busy && (
        <button onClick={() => ref.current?.abort()}>Stop production</button>
      )}
      <p role="status">{status}</p>
      {log.map((s, i) => (
        <p key={i}>{s}</p>
      ))}
    </div>
  );
}
