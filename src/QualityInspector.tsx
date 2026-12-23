import { useEffect, useState } from "react";
import { inspect, inspectSources, type Report } from "./quality";
import { total, type Timeline } from "./model";
import { source } from "./media";
import { visualQA } from "./visualQA";
import { audioQA } from "./audioQA";
import { repair, remedies } from "./repair";
import { ShotPreview } from "./ShotPreview";
import { sizes } from "./model";
import { compare, record, type History } from "./regression";
export function QualityInspector({
  t,
  go,
  apply,
  saveHistory,
}: {
  t: Timeline;
  go: (f: number) => void;
  apply: (candidate: ReturnType<typeof repair>) => boolean;
  saveHistory: (h: History) => void;
}) {
  const [pixels, capture] = useState<string[]>([]);
  const [candidate, show] = useState<ReturnType<typeof repair>>(),
    [message, notice] = useState(""),
    [at, seek] = useState(0);
  const [w, h] = sizes[t.ratio];
  const [reports, set] = useState<Report[]>([]),
    [stage, pick] = useState("All"),
    [level, filter] = useState("All"),
    [run, again] = useState(0),
    [busy, lock] = useState(true),
    [progress, update] = useState(""),
    [error, report] = useState("");
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    lock(true);
    capture([]);
    show(undefined);
    notice("");
    update("Checking sound…");
    report("");
    async function scan() {
      const result = inspect(t);
      result.push(await inspectSources(t, source));
      if (!active) return;
      result.push(await audioQA(t, controller.signal));
      if (!active) return;
      set([...result]);
      const frames: string[] = [];
      result.push(await visualQA(t, update, controller.signal, frames));
      if (active) {
        if (
          frames.length === total(t.clips) &&
          !result.at(-1)!.findings.some((a) => a.severity === "Error")
        ) {
          result.push(compare(t.qualityHistory?.baseline, frames, t.ratio));
          capture(frames);
        }
        set(result);
      }
    }
    void scan()
      .catch((e) => {
        if (active) report(String(e));
      })
      .finally(() => {
        if (active) lock(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [t, run]);
  const rows = reports.flatMap((r) =>
    r.findings.map((f) => ({ ...f, stage: r.stage })),
  );
  const visible = rows.filter(
    (a) =>
      (stage === "All" || a.stage === stage) &&
      (level === "All" || level === a.severity),
  );
  return (
    <div>
      <p role="status">
        {error ||
          (busy
            ? progress || "Inspecting…"
            : `${reports.length} stages · ${rows.filter((f) => f.severity === "Error").length} errors · ${rows.filter((f) => f.severity === "Review").length} review flags`)}
      </p>
      <button disabled={busy} onClick={() => again(run + 1)}>
        Recheck
      </button>
      <button
        disabled={busy || !pixels.length || !!error}
        onClick={() =>
          saveHistory(record(t.qualityHistory, pixels, t.ratio, reports, false))
        }
      >
        Log review
      </button>
      <button
        disabled={
          busy ||
          !pixels.length ||
          !!error ||
          rows.some((f) => f.severity === "Error")
        }
        onClick={() =>
          saveHistory(record(t.qualityHistory, pixels, t.ratio, reports, true))
        }
      >
        {t.qualityHistory?.baseline
          ? "Replace approved reference"
          : "Approve picture reference"}
      </button>
      <details>
        <summary>Quality history · {t.qualityHistory?.log.length ?? 0}</summary>
        {t.qualityHistory?.log.map((r, i) => (
          <p key={i}>
            {r.date} · {r.label} · {r.frames}f · {r.errors} errors · {r.reviews}{" "}
            flags · {r.changed} changed runs
          </p>
        ))}
      </details>
      <button
        disabled={busy || !!error}
        onClick={() => {
          filter("All");
          pick("All");
        }}
      >
        All stages
      </button>
      <select
        aria-label="Severity"
        value={level}
        onChange={(e) => filter(e.target.value)}
      >
        <option>All</option>
        <option>Error</option>
        <option>Review</option>
      </select>
      <div>
        {reports.map((r) => (
          <button
            key={r.stage}
            aria-pressed={stage === r.stage}
            onClick={() => pick(r.stage)}
          >
            {r.stage} · {r.findings.length}
          </button>
        ))}
      </div>
      {reports
        .filter((r) => stage === "All" || stage === r.stage)
        .map((r) => (
          <p key={r.stage}>
            {r.stage} — {r.summary}
          </p>
        ))}
      {!busy && !error && !visible.length && (
        <p>
          No matching findings. Export decoding and creative approval are
          separate checks.
        </p>
      )}
      <p role="alert">{message}</p>
      {candidate && (
        <fieldset>
          <legend>Agent Repair · Shot {candidate.index + 1}</legend>
          <p>{candidate.cause}</p>
          <p>
            {JSON.stringify(candidate.patch)} · structural and motion findings{" "}
            {candidate.before} → {candidate.after}
          </p>
          <div className="cast-studio">
            {[t.clips[candidate.index], candidate.clip].map((c, i) => (
              <div key={i}>
                <strong>
                  {i ? "Regenerated" : "Original"} · source frame {at}
                </strong>
                <ShotPreview
                  scene={c.scene}
                  at={at}
                  seek={seek}
                  aspect={w / h}
                />
              </div>
            ))}
          </div>
          <p>
            Source preview. Applying triggers a fresh mix and picture review.
          </p>
          <button
            onClick={() => {
              if (!apply(candidate))
                notice("Edit rejected. Check creative locks.");
            }}
          >
            Apply verified repair
          </button>
          <button onClick={() => show(undefined)}>Discard proposal</button>
        </fieldset>
      )}
      {visible.map((a, i) => (
        <div key={i}>
          <button
            className="finding"
            onClick={() => go(Math.min(total(t.clips) - 1, a.frame))}
          >
            {a.severity} · {a.stage} · F{a.frame} · {a.message}
          </button>
          {remedies[a.code] && !/^V(?!1 ·)\d+ ·/.test(a.message) && (
            <button
              onClick={() => {
                show(undefined);
                notice("");
                try {
                  const result = repair(t, a);
                  show(result);
                  seek(result.source);
                } catch (e) {
                  notice(String(e));
                }
              }}
            >
              Propose repair · F{a.frame}
            </button>
          )}
        </div>
      ))}
      <details>
        <summary>Copyable stage report</summary>
        <textarea
          aria-label="Quality report"
          readOnly
          rows={12}
          value={JSON.stringify(
            { timeline: t.name, frames: total(t.clips), reports },
            null,
            2,
          )}
        />
      </details>
    </div>
  );
}
