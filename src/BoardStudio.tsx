import { useState } from "react";
import { panelSchema, panels, panelScene, type Panel } from "./boards";
import {
  castClip,
  groups,
  schema,
  sizes,
  id,
  type Timeline,
  type Asset,
} from "./model";
import { ShotPreview } from "./ShotPreview";
export function BoardStudio({
  assets,
  timeline: t,
  save,
}: {
  timeline: Timeline;
  assets: Asset[];
  save: (board: Panel[]) => void;
}) {
  const [board, set] = useState(() => t.board ?? panels(t, assets)),
    [i, select] = useState(0),
    [at, seek] = useState(0);
  const p = board[i],
    [w, h] = sizes[t.ratio];
  const cast = assets.filter(
    (a) => a.kind === "Character" && a.scene.puppet && !a.archived,
  );
  const sets = assets.filter((a) => a.kind === "Environment" && !a.archived);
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
              Cast ·{" "}
              {p.scene.castMode === "Off screen" ? "Off screen" : p.scene.actor}
              <select
                aria-label="Panel character"
                value=""
                onChange={(e) => {
                  if (e.target.value === "hide") {
                    update({
                      scene: { ...p.scene, castMode: "Off screen" },
                      characterOrigin: undefined,
                    });
                    return;
                  }
                  const a = cast[Number(e.target.value)];
                  const shot = castClip(
                    { ...p.scene, castMode: "On screen" },
                    [a],
                    a.name,
                  );
                  update({
                    scene: shot.scene,
                    characterOrigin: shot.origins?.Character,
                  });
                }}
              >
                <option value="" disabled>
                  Change character
                </option>
                <option value="hide">Off screen</option>
                {cast.map((a, j) => (
                  <option key={j} value={j}>
                    {a.name} · v{1 + (a.history?.length ?? 0)}
                  </option>
                ))}
              </select>
            </label>
            {sets.length > 0 && (
              <label>
                Catalog environment
                <select
                  aria-label="Panel environment"
                  value=""
                  onChange={(e) => {
                    const set = sets[Number(e.target.value)].scene;
                    update({
                      scene: schema.parse({
                        ...p.scene,
                        ...Object.fromEntries(
                          groups.Environment.map((k) => [k, set[k]]),
                        ),
                      }),
                    });
                  }}
                >
                  <option value="" disabled>
                    Apply environment
                  </option>
                  {sets.map((a, j) => (
                    <option key={j} value={j}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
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
                  value={
                    k === "setting" && p.scene.backdrop === "Custom"
                      ? ""
                      : p.scene[k]
                  }
                  onChange={(e) =>
                    update({
                      scene: {
                        ...p.scene,
                        [k]: e.target.value,
                        ...(k === "setting"
                          ? {
                              landscape: "Classic" as const,
                              backdrop: "Standard" as const,
                              room: "Outside" as const,
                            }
                          : {}),
                      },
                    })
                  }
                >
                  {k === "setting" && (
                    <option value="" disabled>
                      Custom backdrop
                    </option>
                  )}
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
            set(panels(t, assets));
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
