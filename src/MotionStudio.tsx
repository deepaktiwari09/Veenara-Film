import { useState } from "react";
import { motion, type Scene } from "./engine/scene";
import { encode, keys, interpolate } from "./engine/motion";
import { ShotPreview } from "./ShotPreview";

type Draft = Pick<Scene, keyof typeof motion>;
export function MotionStudio({
  scene,
  frame,
  apply,
}: {
  scene: Scene;
  frame: number;
  apply: (patch: Draft, name: string) => void;
}) {
  const [draft, set] = useState<Draft>({}),
    [at, seek] = useState(frame),
    [name, rename] = useState("");
  const current = { ...scene, ...draft },
    list = keys(current.motionKeys);
  const pose = interpolate(list, at, current);
  const existing = list.some((k) => k.frame === at);
  function change(k: "x" | "y" | "wrist", value: number) {
    const key = {
      frame: at,
      x: Math.round(pose.x),
      y: Math.round(pose.y),
      wrist: Math.round(pose.wrist),
      [k]: value,
    };
    set({
      ...draft,
      motionKeys: encode(
        [...list.filter((p) => p.frame !== at), key].sort(
          (a, b) => a.frame - b.frame,
        ),
      ),
    });
  }
  return (
    <div className="cast-studio">
      <div>
        <ShotPreview scene={current} at={at} seek={seek} />
        <p>
          Pause and adjust an offset to key the current source frame. Values
          ease between keys.
        </p>
        <div style={{ maxHeight: 110, overflow: "auto" }}>
          {list.map((k) => (
            <button
              key={k.frame}
              disabled={k.frame >= scene.frames}
              onClick={() => seek(k.frame)}
            >
              F{k.frame}
            </button>
          ))}
        </div>
      </div>
      <div>
        {(["gait", "gesture"] as const).map((k) => {
          const options = motion[k].unwrap().options;
          return (
            <label key={k}>
              {k}
              <select
                aria-label={k}
                value={current[k] ?? options[0]}
                onChange={(e) => set({ ...draft, [k]: e.target.value })}
              >
                {options.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          );
        })}
        {(["tempo", "blend", "travel"] as const).map((k) => {
          const value = current[k] ?? (k === "travel" ? 0 : 1),
            spec = motion[k].unwrap();
          return (
            <label key={k}>
              {k} · {value}
              <input
                aria-label={k}
                type="range"
                min={spec.minValue!}
                max={spec.maxValue!}
                step={k === "travel" ? 1 : 0.05}
                value={value}
                onChange={(e) => set({ ...draft, [k]: +e.target.value })}
              />
            </label>
          );
        })}
        <h4>Pose offsets · {list.length}/80 keys</h4>
        {(["x", "y", "wrist"] as const).map((k) => (
          <label key={k}>
            {k} · {Math.round(pose[k])}
            <input
              disabled={!existing && list.length >= 80}
              type="range"
              aria-label={k}
              min={-180}
              max={180}
              value={Math.round(pose[k])}
              onChange={(e) => change(k, +e.target.value)}
            />
          </label>
        ))}
        <button
          disabled={!existing}
          onClick={() =>
            set({
              ...draft,
              motionKeys: encode(list.filter((k) => k.frame !== at)),
            })
          }
        >
          Remove key
        </button>
        <button onClick={() => set({ ...draft, motionKeys: "" })}>
          Clear keys
        </button>
        <label>
          Preset name
          <input
            placeholder="Optional"
            value={name}
            maxLength={80}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <button className="accent" onClick={() => apply(draft, name.trim())}>
          Apply motion
        </button>
      </div>
    </div>
  );
}
