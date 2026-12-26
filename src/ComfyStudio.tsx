import { useState, useEffect, useRef } from "react";
import { invoke } from "@tauri-apps/api/core";
import { graph, outputs, type Output } from "./comfy";
import { id } from "./model";
import { exclusive } from "./engineQueue";
export function ComfyStudio({ ingest }: { ingest: (file: File) => void }) {
  const [text, write] = useState(""),
    [prompt, describe] = useState(""),
    [reference, ref] = useState(""),
    [seed, choose] = useState(1),
    [port, connect] = useState(8188),
    [job, select] = useState(""),
    [files, list] = useState<Output[]>([]),
    [message, say] = useState(""),
    [busy, lock] = useState(false);
  const stop = useRef(false);
  useEffect(
    () => () => {
      stop.current = true;
    },
    [],
  );
  const call = async (route: string, payload?: unknown) =>
    JSON.parse(
      await invoke<string>("comfy", { route, port, payload: payload ?? null }),
    );
  async function run(fn: () => Promise<void>) {
    stop.current = false;
    lock(true);
    try {
      await fn();
    } catch (e) {
      say(String(e));
    } finally {
      lock(false);
    }
  }
  async function watch(key: string, owned = false) {
    if (!/^[a-f0-9-]{1,64}$/i.test(key)) throw Error("Invalid job ID");
    list([]);
    for (let i = 0; i < 1800 && (owned || !stop.current); i++) {
      if (!stop.current) say(`Monitoring ${key}`);
      const result = outputs(await call("/history/" + key), key);
      if (result) {
        if (stop.current) return;
        list(result);
        say(`${result.length} image or video outputs`);
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
    say("Monitoring stopped. Resume with the job ID.");
    if (owned) throw Error("ComfyUI timed out. Check the local server.");
  }
  async function submit() {
    const data = graph(text, prompt, reference, seed);
    const q = await call("/queue");
    if (q.queue_running.length || q.queue_pending.length)
      throw Error("Local GPU queue is busy");
    const nodes = await call("/object_info");
    for (const a of Object.values(data))
      if (!Object.hasOwn(nodes, a.class_type))
        throw Error("Unavailable node: " + a.class_type);
    if (stop.current) return;
    const { prompt_id } = await call("/prompt", { prompt: data });
    select(prompt_id);
    await watch(prompt_id, true);
  }
  async function collect(file: Output) {
    const route = "/view?" + new URLSearchParams(file).toString();
    const bytes = await invoke<string>("comfy", { port, route, payload: null });
    const image = !/\.(mp4|webm)$/i.test(file.filename);
    const video = image
      ? await invoke<string>("still_clip", { job: id(), data: bytes })
      : bytes;
    if (!stop.current)
      ingest(
        new File(
          [Uint8Array.from(atob(video), (x) => x.charCodeAt(0))],
          image ? file.filename + ".mp4" : file.filename,
          { type: /\.webm$/i.test(file.filename) ? "video/webm" : "video/mp4" },
        ),
      );
  }
  return (
    <div>
      <fieldset disabled={busy}>
        <label>
          Loopback port
          <input
            aria-label="Port"
            type="number"
            value={port}
            onChange={(e) => connect(+e.target.value)}
          />
        </label>
        <label>
          API workflow
          <input
            type="file"
            accept=".json"
            onChange={(e) => void e.target.files?.[0]?.text().then(write)}
          />
        </label>
        <textarea
          aria-label="Workflow"
          rows={6}
          value={text}
          onChange={(e) => write(e.target.value)}
        />
        <p>
          Use API JSON for image or image-to-video jobs. Exact input values
          $prompt, $reference and $seed are replaced below.
        </p>
        <label>
          Prompt
          <input
            aria-label="Prompt"
            value={prompt}
            onChange={(e) => describe(e.target.value)}
          />
        </label>
        <label>
          Reference · ComfyUI input folder
          <input
            aria-label="Reference"
            value={reference}
            onChange={(e) => ref(e.target.value)}
          />
        </label>
        <label>
          Seed
          <input
            type="number"
            value={seed}
            onChange={(e) => choose(+e.target.value)}
          />
        </label>
        <button onClick={() => void run(() => exclusive("ComfyUI", submit))}>
          Queue local workflow
        </button>
        <label>
          Job ID
          <input
            aria-label="Job"
            value={job}
            onChange={(e) => {
              select(e.target.value);
              list([]);
            }}
          />
        </label>
        <button onClick={() => void run(() => watch(job))}>Monitor job</button>
        {files.map((a, i) => (
          <button key={i} onClick={() => void run(() => collect(a))}>
            Import {a.filename}
          </button>
        ))}
      </fieldset>
      <p role="status">{message}</p>
      {busy && (
        <button onClick={() => (stop.current = true)}>Stop monitoring</button>
      )}
    </div>
  );
}
