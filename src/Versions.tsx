import React, { useEffect, useState } from "react";
import { history, read, Revision } from "./storage";
import type { Library, Project } from "./model";

export function Versions({
  save,
  restore,
}: {
  save: (name: string) => Promise<void>;
  restore: (project: Project) => void;
}) {
  const [rows, setRows] = useState<Revision[]>([]),
    [error, report] = useState(""),
    [busy, setBusy] = useState(false);
  const [preview, show] = useState<{ id: number; library: Library }>();
  const [invalid, mark] = useState(false);
  useEffect(() => {
    history()
      .then(setRows)
      .catch((e) => report(String(e)));
  }, []);
  async function run(fn: () => Promise<void>) {
    report("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      report(String(e).slice(0, 300));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p>
        Save a named library checkpoint. Restore any project from it as a new
        copy. Media stays linked to the local catalog.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const name = String(new FormData(form).get("name")).trim();
          run(async () => {
            await save(name);
            setRows(await history());
            form.reset();
            mark(false);
            show(undefined);
          });
        }}
      >
        <input
          name="name"
          aria-label="Checkpoint name"
          placeholder="Checkpoint name"
          required
          pattern=".*\S.*"
          maxLength={80}
          aria-invalid={invalid}
          aria-describedby={invalid ? "name-error" : undefined}
          onInvalid={() => mark(true)}
          onInput={(e) => mark(!e.currentTarget.validity.valid)}
          onBlur={(e) => mark(!e.currentTarget.validity.valid)}
        />
        <button className="accent" disabled={busy}>
          Save version
        </button>
      </form>
      <div aria-live="polite">
        <span id="name-error">{invalid ? "Enter a checkpoint name." : ""}</span>
        {error}
      </div>
      <h4>Named versions and autosaves</h4>
      <div style={{ maxHeight: "44vh", overflow: "auto" }}>
        {rows.map((r) => (
          <React.Fragment key={r.id}>
            <button
              className="finding"
              disabled={busy}
              onClick={() =>
                run(async () => show({ id: r.id, library: await read(r.id) }))
              }
            >
              #{r.id} · {r.label ?? "Autosave"} ·{" "}
              {r.created ? new Date(r.created).toLocaleString() : "v0.1.0"}
            </button>
            {preview?.id === r.id &&
              preview.library.projects.map((project, i) => (
                <button
                  key={i}
                  disabled={busy}
                  onClick={() => restore(project)}
                >
                  Restore copy · {project.name} ({project.timelines.length})
                </button>
              ))}
          </React.Fragment>
        ))}
      </div>
    </>
  );
}
