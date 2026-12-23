import { useState } from "react";
import { analyze, questions } from "./story";
import { currentLines, lineSchema, type Line, type Draft } from "./writing";
import type { Timeline } from "./model";
export function StoryStudio({
  timeline,
  save,
}: {
  timeline: Timeline;
  save: (draft: Draft) => void;
}) {
  const [lines, set] = useState(() => currentLines(timeline)),
    [at, select] = useState(0),
    [wpm, rate] = useState(150);
  const report = analyze(lines, wpm),
    line = lines[at],
    phases = lineSchema.shape.beat.unwrap().options;
  function change(patch: Partial<Line>) {
    set(lines.map((l, i) => (i === at ? { ...l, ...patch } : l)));
  }
  return (
    <div className="cast-studio">
      <div>
        <label>
          Words/min · {wpm}
          <input
            type="range"
            min={80}
            max={240}
            value={wpm}
            onChange={(e) => rate(+e.target.value)}
          />
        </label>
        <p>
          Estimated {report.time.toFixed(1)}s · 1.5s per action. Editorial
          prompts, not measured retention.
        </p>
        <p>Unmapped: {report.missing.join(", ") || "None"}</p>
        {report.issues.map((issue, i) => (
          <p key={i}>
            <button onClick={() => select(issue.line)}>
              L{issue.line + 1} · {report.rows[issue.line].start.toFixed(1)}s
            </button>{" "}
            {issue.message}
          </p>
        ))}
      </div>
      <div>
        <label>
          Script line
          <select
            aria-label="Line"
            value={at}
            onChange={(e) => select(+e.target.value)}
          >
            {lines.map((l, i) => (
              <option key={i} value={i}>
                {i + 1} · {l.beat ?? "—"} · {l.text.slice(0, 28)}
              </option>
            ))}
          </select>
        </label>
        <p>{line.text}</p>
        <label>
          Story Circle
          <select
            aria-label="Beat"
            value={line.beat ?? "Unassigned"}
            onChange={(e) =>
              change({ beat: lineSchema.shape.beat.parse(e.target.value) })
            }
          >
            {phases.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <p>{questions[phases.indexOf(line.beat ?? "Unassigned")]}</p>
        <label>
          Cause
          <textarea
            aria-label="Cause"
            maxLength={1500}
            value={line.cause ?? ""}
            onChange={(e) => change({ cause: e.target.value })}
          />
        </label>
        <label>
          Visible change
          <textarea
            aria-label="Reveal"
            maxLength={1500}
            value={line.reveal ?? ""}
            onChange={(e) => change({ reveal: e.target.value })}
          />
        </label>
        <label>
          Hook
          <input
            aria-label="Hook"
            type="checkbox"
            checked={!!line.hook}
            onChange={(e) => change({ hook: e.target.checked })}
          />
        </label>
        <label>
          Payoff
          <input
            aria-label="Payoff"
            type="checkbox"
            checked={!!line.payoff}
            onChange={(e) => change({ payoff: e.target.checked })}
          />
        </label>
        <button
          className="accent"
          disabled={!timeline.script.trim()}
          onClick={() =>
            save({
              lines,
              author: "Story Intelligence",
              name: "Story map",
              created: new Date().toISOString(),
            })
          }
        >
          Save story map
        </button>
      </div>
    </div>
  );
}
