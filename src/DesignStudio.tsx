import { useState, useLayoutEffect, useRef } from "react";
import { z } from "zod";
import { invoke } from "@tauri-apps/api/core";
import { id, schema, groups, type Scene } from "./model";
import { runAgent, ResponseStream } from "./agent";
import type { defaultsForSettings } from "./storage";
import { ShotPreview } from "./ShotPreview";
import { chooseShot } from "./engine/director";
import type { StudioSpec } from "./studios";
import type { CutContext } from "./transition";
import { transitionPreset } from "./transition";
import { sourceAt } from "./engine/remap";
export function DesignStudio({
  presets = [],
  cut,
  spec,
  aspect,
  scene,
  frame,
  prefs,
  agent,
  apply,
}: {
  spec: StudioSpec;
  presets?: { name: string; scene: Scene }[];
  cut: CutContext;
  aspect: number;
  scene: Scene;
  frame: number;
  prefs: typeof defaultsForSettings;
  agent: boolean;
  apply: (value: Partial<Scene>, name: string) => void;
}) {
  const transition = spec.name === "Transition Studio";
  const current = cut.clips[cut.index],
    next = cut.clips[cut.index + 1];
  const available = !!next && !next.media;
  const out = Math.min(90, current.end - current.start);
  const [draft, set] = useState<Partial<Scene>>({}),
    [at, seek] = useState(transition ? Math.max(0, out - 6) : frame),
    [name, rename] = useState(""),
    [idea, type] = useState(""),
    [error, report] = useState(""),
    [busy, run] = useState(false);
  const active = useRef("");
  const incoming = at >= out && available;
  const output = incoming ? next.start + at - out : current.end - out + at;
  const s = { ...scene, ...draft };
  const fields = Object.keys(spec.defaults) as (keyof Scene)[];
  function cancel() {
    const job = active.current;
    active.current = "";
    if (job) void invoke("cancel_agent", { job }).catch(() => {});
  }
  useLayoutEffect(() => cancel, []);
  async function generate() {
    const job = id();
    active.current = job;
    report("");
    run(true);
    try {
      const allowed = groups[spec.group];
      const shape = z
        .strictObject(
          Object.fromEntries(allowed.map((k) => [k, schema.shape[k]])),
        )
        .partial();
      const request = `Video Agent: Design an editable ${spec.group} from the brief. Return one JSON object using only the supported fields. No commands, files or tools. ${spec.hint} Schema: ${JSON.stringify(z.toJSONSchema(shape))}. Creative data: ${JSON.stringify({ idea, current: Object.fromEntries(fields.map((k) => [k, s[k]])) })}`;
      const raw = await runAgent(prefs, request, job, () => {});
      if (job !== active.current) return;
      const patch = shape.parse(new ResponseStream(prefs.adapter).json(raw));
      if (!Object.keys(patch).length) throw Error("No design returned");
      set({ ...draft, ...patch });
    } catch (e) {
      if (job === active.current) report(String(e).slice(0, 300));
    } finally {
      if (job === active.current) {
        run(false);
        active.current = "";
      }
    }
  }
  return (
    <div className="cast-studio">
      <div>
        {transition ? (
          <>
            <ShotPreview
              scene={at >= out && available ? next.scene : s}
              at={at}
              seek={seek}
              aspect={aspect}
              sourceFrame={sourceAt(incoming ? next : current, output)}
              frameCount={
                out + (available ? Math.min(next.end - next.start, 90) : 0)
              }
              cut={{
                output,
                clips: cut.clips.map((c, i) =>
                  i === cut.index ? { ...c, scene: s } : c,
                ),
                index: cut.index + (at >= out && available ? 1 : 0),
              }}
            />
            <p role="status">
              {available
                ? `Cut at preview frame ${out} → ${next.scene.title}`
                : "Select a shot followed by a generated shot."}
            </p>
          </>
        ) : (
          <ShotPreview scene={s} at={at} seek={seek} aspect={aspect} />
        )}
        {spec.group === "Camera" && s.flight && s.flight !== "Off" && (
          <p>
            Continuous Cinema is controlling the camera. Set its path to Off to
            use shot controls.
          </p>
        )}
        {spec.group === "Camera" && s.direction && s.direction !== "Manual" && (
          <p role="status">
            Directed shot: {chooseShot(s)} · {s.focusStyle ?? "Natural"} focus
          </p>
        )}
        {spec.describe && (
          <>
            <textarea
              aria-label="Design brief"
              rows={3}
              value={idea}
              placeholder={spec.example}
              onChange={(e) => type(e.target.value)}
            />
            <button
              disabled={busy || !idea.trim()}
              onClick={() => {
                report("");
                set({ ...draft, ...spec.describe!(idea) });
              }}
            >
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
              <button disabled={!agent || !idea.trim()} onClick={generate}>
                Video Agent
              </button>
            )}
            <small role="status">{busy ? "Designing…" : error}</small>
          </>
        )}
      </div>
      <fieldset disabled={busy}>
        <p>{spec.hint}</p>
        {transition && (
          <>
            <label>
              Transition presets
              <select
                aria-label="Transition presets"
                value=""
                onChange={(e) => {
                  const preset = presets[+e.target.value];
                  if (preset) set(transitionPreset(preset.scene));
                }}
              >
                <option value="" disabled>
                  Load transition only
                </option>
                {presets.map((p, i) => (
                  <option key={i} value={i}>
                    {p.name} · {p.scene.transition ?? "Cut"}
                  </option>
                ))}
              </select>
            </label>
            <p>
              Effective duration ·{" "}
              {available && s.transition && s.transition !== "Cut"
                ? Math.min(out, s.bridgeFrames ?? 12)
                : 0}{" "}
              frames
            </p>
            <button
              onClick={() => seek(Math.max(0, out - (s.bridgeFrames ?? 12)))}
            >
              Transition start
            </button>
            <button onClick={() => seek(out - 1)}>Last frame</button>
          </>
        )}
        {fields.map((k) => {
          const raw = schema.shape[k],
            rule = raw instanceof z.ZodOptional ? raw.unwrap() : raw;
          const value = s[k] ?? spec.defaults[k]!;
          const update = (v: unknown) =>
            set({
              ...(spec.name === "Material Studio"
                ? {
                    roughness: s.roughness ?? 0.3,
                    translucency: s.translucency ?? 0.45,
                  }
                : {}),
              ...draft,
              [k]: rule.parse(v),
            });
          return (
            <label key={k}>
              {k.replace(/[A-Z]/g, (c) => " " + c.toLowerCase())}
              {typeof value === "number" ? ` · ${value}` : ""}
              {rule instanceof z.ZodEnum ? (
                <select
                  aria-label={k}
                  value={String(value)}
                  onChange={(e) => update(e.target.value)}
                >
                  {rule.options.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              ) : rule instanceof z.ZodNumber ? (
                <input
                  aria-label={k}
                  type="range"
                  min={rule.minValue!}
                  max={
                    k === "cue" ||
                    k === "hingeFrame" ||
                    k === "releaseFrame" ||
                    k === "effectFrame"
                      ? s.frames - 1
                      : rule.maxValue!
                  }
                  step={rule.isInt || rule.maxValue! > 10 ? 1 : 0.01}
                  value={+value}
                  onChange={(e) => update(+e.target.value)}
                />
              ) : typeof value === "boolean" ? (
                <input
                  aria-label={k}
                  type="checkbox"
                  checked={value}
                  onChange={(e) => update(e.target.checked)}
                />
              ) : (
                <input
                  aria-label={k}
                  type="color"
                  value={String(value)}
                  onChange={(e) => update(e.target.value)}
                />
              )}
            </label>
          );
        })}
        <label>
          Preset name
          <input
            placeholder="Optional"
            value={name}
            maxLength={80}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <button onClick={() => set({})}>Reset</button>
        <button className="accent" onClick={() => apply(draft, name.trim())}>
          Apply {transition ? "transition" : spec.group.toLowerCase()}
        </button>
      </fieldset>
    </div>
  );
}
