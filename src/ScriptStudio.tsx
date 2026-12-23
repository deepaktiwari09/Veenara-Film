import { useState } from "react";
import {
  currentLines,
  lineSchema,
  type Line,
  type Draft,
  formatLines,
} from "./writing";
import type { Timeline } from "./model";
export function ScriptStudio({
  timeline: t,
  language,
  save,
}: {
  timeline: Timeline;
  language: string;
  save: (draft: Draft) => void;
}) {
  const [lines, set] = useState(() => currentLines(t, language)),
    [i, select] = useState(0),
    [author, by] = useState(""),
    [name, title] = useState(""),
    [version, view] = useState(-1),
    [comment, note] = useState("");
  const l = lines[i],
    history = t.drafts ?? [],
    previous = history[version];
  const actors = Array.from(new Set(t.clips.map((c) => c.scene.actor)));
  function update(patch: Partial<Line>) {
    set(lines.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  }
  function move(delta: number) {
    const copy = lines.slice();
    copy.splice(i, 1);
    copy.splice(i + delta, 0, l);
    set(copy);
    select(i + delta);
  }
  const valid =
    author.trim() &&
    name.trim() &&
    lines.every((l) => l.kind !== "Dialogue" || l.speaker.trim());
  return (
    <div className="cast-studio">
      <div>
        <label>
          Contributor
          <input
            aria-label="Contributor"
            value={author}
            onChange={(e) => by(e.target.value)}
          />
        </label>
        <label>
          Version name
          <input
            aria-label="Version"
            value={name}
            onChange={(e) => title(e.target.value)}
          />
        </label>
        <label>
          History
          <select
            aria-label="History"
            value={version}
            onChange={(e) => view(+e.target.value)}
          >
            <option value={-1}>Working script</option>
            {history.map((v, j) => (
              <option key={j} value={j}>
                {j + 1} · {v.name} · {v.author}
              </option>
            ))}
          </select>
        </label>
        {previous && (
          <>
            <p>{previous.created}</p>
            <button
              onClick={() => {
                set(structuredClone(previous.lines));
                select(0);
                view(-1);
              }}
            >
              Load as new draft
            </button>
          </>
        )}
        <textarea
          rows={8}
          readOnly
          aria-label="Script preview"
          value={formatLines(previous?.lines ?? lines)}
        />
        <p>
          Line notes and language tags stay in the version. Save to update the
          timeline script.
        </p>
        <button
          className="accent"
          disabled={!valid || !!previous || !!comment.trim()}
          onClick={() =>
            save({
              author: author.trim(),
              name: name.trim(),
              lines,
              created: new Date().toISOString(),
            })
          }
        >
          Save script version
        </button>
      </div>
      <fieldset disabled={!!previous}>
        <label>
          Line
          <select
            aria-label="Line"
            value={i}
            onChange={(e) => select(+e.target.value)}
            disabled={!!comment.trim()}
          >
            {lines.map((v, j) => (
              <option key={j} value={j}>
                {j + 1} · {v.speaker || v.kind} · {v.text.slice(0, 32)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Type
          <select
            aria-label="Type"
            value={l.kind}
            onChange={(e) =>
              update({ kind: lineSchema.shape.kind.parse(e.target.value) })
            }
          >
            {lineSchema.shape.kind.options.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        {l.kind === "Dialogue" && (
          <label>
            Speaker
            <input
              aria-label="Speaker"
              list="speakers"
              value={l.speaker}
              onChange={(e) => update({ speaker: e.target.value })}
            />
            <datalist id="speakers">
              {actors.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </datalist>
          </label>
        )}
        <label>
          Language
          <input
            aria-label="Language"
            value={l.language}
            onChange={(e) => update({ language: e.target.value })}
          />
        </label>
        <label>
          Text
          <textarea
            aria-label="Text"
            dir="auto"
            rows={4}
            value={l.text}
            onChange={(e) => update({ text: e.target.value })}
          />
        </label>
        <fieldset disabled={!!comment.trim()}>
          <button disabled={!i} onClick={() => move(-1)}>
            Move up
          </button>
          <button disabled={i === lines.length - 1} onClick={() => move(1)}>
            Move down
          </button>
          <button
            onClick={() => {
              const copy = lines.slice();
              copy.splice(i + 1, 0, {
                kind: l.kind,
                speaker: l.speaker,
                language: l.language,
                text: "",
                note: "",
              });
              set(copy);
              select(i + 1);
            }}
          >
            Insert line
          </button>
          <button
            disabled={lines.length < 2}
            onClick={() => {
              set(lines.filter((_, j) => j !== i));
              select(Math.max(0, i - 1));
            }}
          >
            Remove line
          </button>
        </fieldset>
        {l.note && <p style={{ whiteSpace: "pre-wrap" }}>{l.note}</p>}
        <label>
          Review note
          <textarea
            aria-label="Review"
            value={comment}
            onChange={(e) => note(e.target.value)}
          />
        </label>
        <button
          disabled={!author.trim() || !comment.trim()}
          onClick={() => {
            update({
              note: [l.note, `${author.trim()}: ${comment.trim()}`]
                .filter(Boolean)
                .join("\n"),
            });
            note("");
          }}
        >
          Add note
        </button>
      </fieldset>
    </div>
  );
}
