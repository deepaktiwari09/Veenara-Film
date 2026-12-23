import { useState } from "react";
import { panelSchema, panels, panelScene, type Panel } from "./boards";
import { schema, sizes, id, type Timeline } from "./model";
import { ShotPreview } from "./ShotPreview";
export function BoardStudio({
  timeline: t,
  save,
}: {
  timeline: Timeline;
  save: (board: Panel[]) => void;
}) {
  const [board, set] = useState(() => t.board ?? panels(t)),
    [i, select] = useState(0),
    [at, seek] = useState(0);
  const p = board[i],
    [w, h] = sizes[t.ratio];
  function jump(n: number) {
    select(n);
    seek(0);
  }
  function update(patch: Partial<Panel>) {
    set(board.map((b, j) => (i === j ? { ...b, ...patch } : b)));
  }
  function move(delta: number) {
    const copy = board.slice();
    copy.splice(i, 1);
    copy.splice(i + delta, 0, p);
    set(copy);
    jump(i + delta);
  }
  return (
    <div className="cast-studio">
      <div>
        {p && (
          <>
            <ShotPreview
              key={p.id}
              scene={panelScene(p)}
              at={at}
              seek={seek}
              aspect={w / h}
            />
            <p>
              Script line {p.line} · {p.source}
            </p>
            <label>
              Visual alternative
              <select
                aria-label="Alternative"
                value={p.choice}
                onChange={(e) =>
                  update({
                    choice: panelSchema.shape.choice.parse(e.target.value),
                  })
                }
              >
                {panelSchema.shape.choice.options.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            {(["mood", "action", "prop", "setting"] as const).map((k) => (
              <label key={k}>
                {k}
                <select
                  aria-label={k}
                  value={p.scene[k]}
                  onChange={(e) =>
                    update({
                      scene: {
                        ...p.scene,
                        [k]: e.target.value,
                        ...(k === "setting"
                          ? {
                              landscape: "Classic" as const,
                              room: "Outside" as const,
                            }
                          : {}),
                      },
                    })
                  }
                >
                  {schema.shape[k].options.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Annotation
              <textarea
                aria-label="Annotation"
                value={p.note}
                onChange={(e) => update({ note: e.target.value })}
              />
            </label>
          </>
        )}
      </div>
      <div>
        <button
          disabled={!t.script.trim()}
          onClick={() => {
            set(panels(t));
            jump(0);
          }}
        >
          Rebuild from script
        </button>
        <p>
          {board.length} panels · Rebuild replaces this draft. Save to commit.{" "}
          {board.length > 300 ? "Reduce to 300 panels before saving." : ""}
        </p>
        {p && (
          <>
            <button disabled={!i} onClick={() => move(-1)}>
              Move earlier
            </button>
            <button disabled={i === board.length - 1} onClick={() => move(1)}>
              Move later
            </button>
            <button
              disabled={board.length >= 300}
              onClick={() => {
                const copy = board.slice();
                copy.splice(i + 1, 0, { ...structuredClone(p), id: id() });
                set(copy);
                jump(i + 1);
              }}
            >
              Duplicate panel
            </button>
            <button
              onClick={() => {
                set(board.filter((b) => b !== p));
                jump(Math.max(0, i - 1));
              }}
            >
              Remove panel
            </button>
          </>
        )}
        <button
          className="accent"
          disabled={board.length > 300}
          onClick={() => save(board)}
        >
          Save storyboard
        </button>
        {board.map((b, j) => (
          <p key={b.id}>
            <button aria-pressed={i === j} onClick={() => jump(j)}>
              {j + 1} · {b.choice} · {b.scene.actor} · {b.source.slice(0, 40)}
            </button>
          </p>
        ))}
      </div>
    </div>
  );
}
