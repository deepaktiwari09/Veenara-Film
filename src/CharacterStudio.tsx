import { useLayoutEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  character,
  look,
  describe,
  characterRequest,
  type Character,
} from "./character";
import { draw } from "./canvas";
import { PartsEditor } from "./CastSheet";
import { ResponseStream, runAgent } from "./agent";
import { id, type Scene } from "./model";
import type { defaultsForSettings } from "./storage";

export function CharacterStudio({
  scene,
  prefs,
  agent,
  apply,
}: {
  scene: Scene;
  prefs: typeof defaultsForSettings;
  agent: boolean;
  apply: (look: Character, save: boolean) => void;
}) {
  const [draft, set] = useState(() => look(scene)),
    [idea, type] = useState(""),
    [save, catalog] = useState(true),
    [status, report] = useState(""),
    [busy, run] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    job = useRef("");
  useLayoutEffect(() => {
    draw(
      canvas.current!,
      {
        ...scene,
        ...draft,
        castMode: "On screen",
        zoom: 0.86,
        camera: "Still",
        x: 0,
        y: 0,
        actorScale: 1,
        caption: false,
        fade: false,
        prop: "None",
      },
      Math.floor(scene.frames * 0.35),
    );
  }, [scene, draft]);
  function cancel() {
    const key = job.current;
    job.current = "";
    if (key) void invoke("cancel_agent", { job: key }).catch(() => {});
  }
  useLayoutEffect(() => cancel, []);
  async function design(ai: boolean) {
    report("");
    if (!ai) {
      try {
        set({ ...draft, ...describe(idea) });
      } catch (e) {
        report(String(e));
      }
      return;
    }
    const key = id();
    job.current = key;
    run(true);
    try {
      const raw = await runAgent(
        prefs,
        characterRequest({ ...scene, ...draft }, idea),
        key,
        () => {},
      );
      if (job.current !== key) return;
      set(character.parse(new ResponseStream(prefs.adapter).json(raw)));
    } catch (e) {
      if (job.current === key) report(String(e).slice(0, 300));
    } finally {
      if (job.current === key) {
        job.current = "";
        run(false);
      }
    }
  }
  return (
    <div className="cast-studio">
      <div>
        <canvas
          ref={canvas}
          width={480}
          height={610}
          aria-label="Character preview"
        />
        <textarea
          placeholder="A tall inventor named Asha, silver hair, teal coat, freckles, pointed ears and square glasses"
          aria-label="Character idea"
          rows={4}
          value={idea}
          onChange={(e) => type(e.target.value)}
        />
        <button disabled={!idea.trim() || busy} onClick={() => design(false)}>
          Match keywords
        </button>
        {busy ? (
          <button
            onClick={() => {
              cancel();
              run(false);
            }}
          >
            Cancel
          </button>
        ) : (
          <button
            disabled={!agent || !idea.trim()}
            onClick={() => design(true)}
          >
            Video Agent
          </button>
        )}
        <small role="status">{busy ? "Designing…" : status}</small>
      </div>
      <fieldset disabled={busy}>
        <legend>Character identity</legend>
        <label>
          Name
          <input
            data-initial
            value={draft.actor}
            maxLength={48}
            onChange={(e) => set({ ...draft, actor: e.target.value })}
          />
        </label>
        {(["skin", "hair", "coat"] as const).map((k) => (
          <label key={k}>
            {k}
            <input
              type="color"
              value={draft[k]}
              onChange={(e) => set({ ...draft, [k]: e.target.value })}
            />
          </label>
        ))}
        {draft.puppet ? (
          <PartsEditor
            value={draft.puppet}
            set={(puppet) => set({ ...draft, puppet })}
          />
        ) : (
          <>
            {(["face", "eyes", "ears", "nose", "glasses"] as const).map((k) => {
              const options =
                k === "glasses"
                  ? character.shape.glasses.options
                  : character.shape[k].unwrap().options;
              return (
                <label key={k}>
                  {k}
                  <select
                    value={draft[k] ?? options[0]}
                    onChange={(e) => set({ ...draft, [k]: e.target.value })}
                  >
                    {options.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              );
            })}
            <label>
              Freckles
              <input
                type="checkbox"
                checked={!!draft.freckles}
                onChange={(e) => set({ ...draft, freckles: e.target.checked })}
              />
            </label>
          </>
        )}
        {(draft.puppet
          ? (["headSize", "build"] as const)
          : (["headSize", "build", "torso", "reach"] as const)
        ).map((k) => {
          const spec = character.shape[k].unwrap();
          return (
            <label key={k}>
              {k} · {Math.round((draft[k] ?? 1) * 100)}%
              <input
                type="range"
                min={spec.minValue!}
                max={spec.maxValue!}
                step={0.01}
                value={draft[k] ?? 1}
                onChange={(e) => set({ ...draft, [k]: +e.target.value })}
              />
            </label>
          );
        })}
        <label>
          Save new project character
          <input
            type="checkbox"
            checked={save}
            onChange={(e) => catalog(e.target.checked)}
          />
        </label>
        <button onClick={() => set(look(scene))}>Reset</button>
        <button
          className="accent"
          disabled={!draft.actor.trim()}
          onClick={() =>
            apply(
              character.parse({ ...draft, actor: draft.actor.trim() }),
              save,
            )
          }
        >
          Apply character
        </button>
      </fieldset>
    </div>
  );
}
