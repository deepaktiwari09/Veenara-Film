import { useEffect, useRef, useState } from "react";
import { runJob, type Job } from "./batch";
import type { Project } from "./model";
type Row = { job: Job; name: string; result?: string; error?: string };
export function BatchStudio({
  project,
  ti,
  save,
}: {
  project: Project;
  ti: number;
  save: (p: Project) => void;
}) {
  const [rows, set] = useState<Row[]>([]),
    [text, write] = useState(""),
    [running, toggle] = useState(false);
  const work = useRef<Project | null>(null),
    stop = useRef(false);
  useEffect(
    () => () => {
      stop.current = true;
    },
    [],
  );
  const t = project.timelines[ti];
  const episodes =
    project.planning?.seriesPlan?.seasons.flatMap((s, season) =>
      s.episodes.flatMap((e, episode) =>
        e.timeline === undefined && e.title.trim()
          ? [
              {
                name: `Episode · ${e.title}`,
                job: { kind: "Episode" as const, season, episode },
              },
            ]
          : [],
      ),
    ) ?? [];
  const clips = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const variations = t.clips.flatMap((c, index) =>
    c.media
      ? []
      : [
          {
            name: `Takes · ${c.scene.title}`,
            job: { kind: "Variations" as const, index },
          },
        ],
  );
  const done = rows.filter((r) => r.result).length;
  async function run() {
    stop.current = false;
    toggle(true);
    const draft = (work.current ??= structuredClone(project));
    try {
      for (const [i, row] of rows.entries()) {
        if (row.result) continue;
        await new Promise((resolve) => requestAnimationFrame(resolve));
        if (stop.current) break;
        try {
          const result = runJob(draft, ti, row.job);
          set((old) =>
            old.map((r, k) =>
              k === i ? { ...r, result, error: undefined } : r,
            ),
          );
        } catch (e) {
          set((old) =>
            old.map((r, k) => (k === i ? { ...r, error: String(e) } : r)),
          );
          break;
        }
      }
    } finally {
      if (!stop.current || work.current) toggle(false);
    }
  }
  return (
    <div className="cast-studio">
      <div>
        <fieldset disabled={running}>
          <label>
            One clip per line
            <textarea
              rows={6}
              aria-label="Prompts"
              value={text}
              maxLength={32000}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button
            disabled={
              !clips.length ||
              project.locks?.includes("Sequence") ||
              rows.length + clips.length > 200
            }
            onClick={() => {
              set([
                ...rows,
                ...clips.map((prompt) => ({
                  name: `Clip · ${prompt.slice(0, 60)}`,
                  job: { kind: "Clip" as const, prompt },
                })),
              ]);
              write("");
            }}
          >
            Queue clips
          </button>
          <button
            disabled={
              !episodes.length ||
              rows.some((r) => r.job.kind === "Episode") ||
              rows.length + episodes.length > 200 ||
              project.locks?.some((k) => k === "Bible" || k === "Sequence")
            }
            onClick={() => set([...rows, ...episodes])}
          >
            Queue unlinked episodes ({episodes.length})
          </button>
          <button
            disabled={
              !variations.length || rows.length + variations.length > 200
            }
            onClick={() => set([...rows, ...variations])}
          >
            Queue variations ({variations.length})
          </button>
        </fieldset>
        <p>
          Jobs run in order on a working copy. Remove a failed job to continue.
          Apply saves completed jobs together. Closing discards the queue.
        </p>
        {running ? (
          <button onClick={() => (stop.current = true)}>Stop after job</button>
        ) : (
          <button disabled={done === rows.length} onClick={() => void run()}>
            Run queue
          </button>
        )}
        <button
          disabled={!done || running}
          className="accent"
          onClick={() => save(work.current!)}
        >
          Apply completed jobs
        </button>
      </div>
      <div>
        <p role="status">
          {done} / {rows.length} completed · 200 job limit
        </p>
        {rows.map((r, i) => (
          <p key={i}>
            {i + 1} · {r.name}
            <br />
            {r.result ?? r.error ?? "Queued"}{" "}
            {!r.result && (
              <button
                disabled={running}
                onClick={() => set(rows.filter((a) => a !== r))}
              >
                Remove
              </button>
            )}
          </p>
        ))}
      </div>
    </div>
  );
}
