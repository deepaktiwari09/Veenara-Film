import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { createStore, set, get, entries, del, update } from "idb-keyval";
import { refs } from "./pack";
import { id, type Project, type Timeline } from "./model";
import { decode, importMovie } from "./media";
import { compile } from "./runtimeBridge";
import { engines } from "./engines";
import type { Backend } from "./skia";
import type { RenderQueue } from "./renderQueue";
const journal = createStore("vas-recovery", "renders");
const running = new Set<string>();
type Snapshot = {
  delivery?: import("./delivery").Delivery;
  slot: number;
  timeline: Timeline;
  backend: Backend;
  stamp: string;
};
export async function enqueue(
  queue: RenderQueue,
  s: Snapshot,
  key: string = id(),
) {
  if (running.has(key)) return;
  compile(s.timeline);
  running.add(key);
  try {
    await set(key, s, journal);
  } catch (e) {
    running.delete(key);
    throw e;
  }
  return queue.add(
    s.delivery
      ? `${s.timeline.name} · ${s.delivery.codec} ${s.delivery.video}k`
      : s.timeline.name,
    (c) =>
      engines.execute(
        "render",
        "studio.mp4",
        { timeline: s.timeline, backend: s.backend, delivery: s.delivery },
        c,
      ),
    (state) => {
      if (state === "Failed") {
        running.delete(key);
        return;
      }
      void del(key, journal)
        .catch(console.error)
        .finally(() => running.delete(key));
    },
  );
}
type Missing = { key: string; video: boolean; name: string };
async function relink(a: Missing, file: File) {
  if (a.video) {
    const { media } = await importMovie(file);
    await del(media.key);
  } else await decode(file);
  await update<Blob>(a.key, (old) => {
    if (old?.size) throw Error("This source has already been restored");
    return file;
  });
}
export function Recovery({
  p,
  slot,
  queue,
}: {
  p: Project;
  slot: number;
  queue: RenderQueue;
}) {
  const [missing, list] = useState<Missing[]>([]),
    [jobs, show] = useState<[string, Snapshot][]>([]),
    [message, say] = useState(""),
    [busy, lock] = useState(false);
  async function run(fn: () => Promise<string>) {
    lock(true);
    say("Checking…");
    try {
      say(await fn());
    } catch (e) {
      say(String(e));
    } finally {
      lock(false);
    }
  }
  async function scan() {
    const items = new Map<string, Missing>();
    for (const a of refs(p))
      items.set(a.key, {
        key: a.key,
        name: "name" in a ? String(a.name) : a.key,
        video: "thumb" in a,
      });
    const absent: Missing[] = [];
    for (const a of items.values())
      if (!(await get<Blob>(a.key))?.size) absent.push(a);
    list(absent);
    const saved = (await entries<string, Snapshot>(journal)).filter(
      ([key, s]) => s.slot === slot && !running.has(key),
    );
    show(saved);
    return `${items.size} sources · ${absent.length} missing · ${saved.length} recoverable renders`;
  }
  return (
    <details>
      <summary>Recovery Engine</summary>
      <fieldset disabled={busy}>
        <button
          onClick={() =>
            void run(() => invoke("verify_library", { backup: false }))
          }
        >
          Check database
        </button>
        <button
          onClick={() =>
            void run(() => invoke("verify_library", { backup: true }))
          }
        >
          Back up database
        </button>
        <button onClick={() => void run(scan)}>Scan sources and jobs</button>
        <p role="status">{message}</p>
        {missing.map((a) => (
          <label key={a.key}>
            Relink {a.name}
            <input
              type="file"
              accept={a.video ? "video/*" : "audio/*"}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f)
                  void run(async () => {
                    await relink(a, f);
                    return scan();
                  });
              }}
            />
          </label>
        ))}
        {jobs.map(([key, s]) => (
          <div key={key}>
            {s.timeline.name} · {s.stamp}
            <button
              onClick={() =>
                void run(async () => {
                  await enqueue(queue, s, key);
                  return scan();
                })
              }
            >
              Restart render
            </button>
            <button
              onClick={() =>
                void run(async () => {
                  await del(key, journal);
                  return scan();
                })
              }
            >
              Forget job
            </button>
          </div>
        ))}
      </fieldset>
    </details>
  );
}
