import { useState, useEffect } from "react";
import { id, type Project, type Timeline } from "./model";
import {
  castVoice,
  scriptCues,
  resolveVoice,
  type Voice,
  type Cue,
} from "./voices";
import { source } from "./media";
export function VoiceStudio({
  project: p,
  timeline: t,
  save,
}: {
  project: Project;
  timeline: Timeline;
  save: (voices: Voice[], cues: Cue[]) => void;
}) {
  const [voices, set] = useState<Voice[]>(p.voices ?? []),
    [cues, write] = useState<Cue[]>(() => t.cues ?? scriptCues(t)),
    [vi, pick] = useState(0),
    [ci, select] = useState(0),
    [url, play] = useState("");
  const v = voices[vi],
    c = cues[ci];
  const roles = [
    ...new Set([
      "Narrator",
      ...t.clips.map((c) => c.scene.actor),
      ...cues.map((c) => c.role),
      ...voices.flatMap((v) => v.roles),
    ]),
  ].filter(Boolean);
  useEffect(() => {
    let active = true,
      uri = "";
    play("");
    if (v?.sample)
      source(v.sample.key)
        .then((blob) => {
          if (active) {
            uri = URL.createObjectURL(blob);
            play(uri);
          }
        })
        .catch(() => {
          if (active) play("missing");
        });
    return () => {
      active = false;
      if (uri) URL.revokeObjectURL(uri);
    };
  }, [v?.sample?.key]);
  function update(patch: Partial<Voice>) {
    set(voices.map((a) => (a === v ? { ...v, ...patch } : a)));
  }
  function change(patch: Partial<Cue>) {
    write(cues.map((a) => (a === c ? { ...c, ...patch } : a)));
  }
  return (
    <div className="cast-studio">
      <div>
        <h4>Project voice catalog</h4>
        <button
          onClick={() => {
            pick(voices.length);
            set([
              ...voices,
              {
                id: id(),
                name: `Voice ${voices.length + 1}`,
                roles: [],
                direction: "",
                language: "",
              },
            ]);
          }}
        >
          New voice
        </button>
        {v && (
          <>
            <label>
              Profile
              <select value={vi} onChange={(e) => pick(+e.target.value)}>
                {voices.map((a, i) => (
                  <option key={a.id} value={i}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Voice name
              <input
                aria-label="Voice"
                value={v.name}
                onChange={(e) => update({ name: e.target.value })}
              />
            </label>
            <label>
              Language
              <input
                aria-label="Language"
                value={v.language}
                onChange={(e) => update({ language: e.target.value })}
              />
            </label>
            <label>
              Performance
              <textarea
                aria-label="Performance"
                value={v.direction}
                onChange={(e) => update({ direction: e.target.value })}
              />
            </label>
            <label>
              Audition sample
              <select
                aria-label="Sample"
                value={v.sample?.key ?? ""}
                onChange={(e) => {
                  const track = t.tracks?.find((a) => a.key === e.target.value);
                  update({
                    sample: track
                      ? { key: track.key, name: track.name }
                      : undefined,
                  });
                }}
              >
                <option value="">None</option>
                {v.sample &&
                  !t.tracks?.some((a) => a.key === v.sample?.key) && (
                    <option value={v.sample.key}>{v.sample.name}</option>
                  )}
                {t.tracks?.map((a, i) => (
                  <option key={i} value={a.key}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            {url === "missing" ? (
              <p>Sample missing</p>
            ) : (
              url && <audio style={{ width: "100%" }} controls src={url} />
            )}
            <h4>Default roles</h4>
            {roles.map((role) => (
              <label key={role}>
                {role}
                <input
                  type="checkbox"
                  aria-label={role}
                  checked={v.roles.includes(role)}
                  onChange={(e) =>
                    set(castVoice(voices, role, e.target.checked ? v.id : ""))
                  }
                />
              </label>
            ))}
          </>
        )}
      </div>
      <div>
        <h4>Timeline dialogue and narration</h4>
        <button
          onClick={() => {
            write(scriptCues(t));
            select(0);
          }}
        >
          Rebuild from script
        </button>
        <button
          onClick={() => {
            select(cues.length);
            write([
              ...cues,
              {
                id: id(),
                role: "Narrator",
                text: "",
                language: "",
                direction: "",
                at: 0,
              },
            ]);
          }}
        >
          Add cue
        </button>
        {c && (
          <>
            <label>
              Cue
              <select
                aria-label="Cue"
                value={ci}
                onChange={(e) => select(+e.target.value)}
              >
                {cues.map((a, i) => (
                  <option key={a.id} value={i}>
                    F{a.at} · {a.role} · {a.text.slice(0, 30)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Role
              <input
                aria-label="Role"
                list="roles"
                value={c.role}
                onChange={(e) => change({ role: e.target.value })}
              />
              <datalist id="roles">
                {roles.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </datalist>
            </label>
            <label>
              Override
              <select
                aria-label="Override"
                value={c.voice ?? ""}
                onChange={(e) => change({ voice: e.target.value || undefined })}
              >
                <option value="">Role default</option>
                {voices.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <p>Assigned: {resolveVoice(voices, c)?.name ?? "Unassigned"}</p>
            <label>
              Start frame
              <input
                aria-label="Start"
                type="number"
                min={0}
                max={17999}
                value={c.at}
                onChange={(e) =>
                  change({
                    at: Math.min(
                      17999,
                      Math.max(0, Math.round(+e.target.value)),
                    ),
                  })
                }
              />
            </label>
            <label>
              Spoken line
              <textarea
                aria-label="Line"
                dir="auto"
                value={c.text}
                onChange={(e) => change({ text: e.target.value })}
              />
            </label>
            <label>
              Language
              <input
                aria-label="Locale"
                value={c.language}
                onChange={(e) => change({ language: e.target.value })}
              />
            </label>
            <label>
              Direction
              <textarea
                aria-label="Direction"
                value={c.direction}
                onChange={(e) => change({ direction: e.target.value })}
              />
            </label>
            <button
              onClick={() => {
                write(cues.filter((a) => a !== c));
                select(0);
              }}
            >
              Remove cue
            </button>
          </>
        )}
        <p>
          Rebuilding replaces cue edits. Voice cues are separate from the
          script.
        </p>
        <button
          className="accent"
          disabled={
            voices.some((v) => !v.name.trim()) ||
            cues.some((c) => !c.role.trim() || !c.text.trim())
          }
          onClick={() => save(voices, cues)}
        >
          Save voices
        </button>
      </div>
    </div>
  );
}
