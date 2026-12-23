import { useLayoutEffect, useRef, useState } from "react";
import { rig, type Scene } from "./engine/scene";
import { pose } from "./engine/stage";
import { draw } from "./canvas";

const controls = {
  shoulderWidth: ["Shoulder span", 54],
  upperArm: ["Upper arm", 68],
  forearm: ["Forearm", 78],
  leftWristX: ["Left wrist X", -86],
  leftWristY: ["Left wrist Y", 174],
  rightOffsetX: ["Right offset X", 0],
  rightOffsetY: ["Right offset Y", 0],
  headTilt: ["Head tilt", 0],
} as const;
type Settings = Pick<Scene, keyof typeof rig>;
export function RigStudio({
  scene,
  frame,
  apply,
}: {
  scene: Scene;
  frame: number;
  apply: (value: Settings, name: string) => void;
}) {
  const [settings, set] = useState<Settings>(() => ({
    ...Object.fromEntries(
      Object.keys(rig).map((k) => [k, scene[k as keyof Scene]]),
    ),
    ik: true,
  }));
  const [name, rename] = useState(""),
    [at, seek] = useState(frame);
  const preview = useRef<HTMLCanvasElement>(null);
  const [warning, report] = useState("");
  useLayoutEffect(() => {
    const canvas = preview.current!,
      ctx = canvas.getContext("2d")!;
    const s: Scene = {
      ...scene,
      ...settings,
      x: 0,
      y: 0,
      actorScale: 1,
      camera: "Still",
      cameraMove: "Off",
      direction: "Manual",
      flight: "Off",
      framing: "Manual",
      cameraX: 0,
      cameraY: 0,
      roll: 0,
      defocus: 0,
      focalLength: 50,
      interaction: "Off",
      gait: "Still",
      zoom: 0.84,
      fade: false,
      caption: false,
    };
    draw(canvas, s, at);
    const { bones, x, y, z } = pose(s, at, canvas.width, canvas.height);
    if (!bones) {
      report("");
      return;
    }
    ctx.save();
    ctx.translate(canvas.width / 2 + x * z, canvas.height / 2 + y * z);
    ctx.scale(z, z);
    ctx.lineWidth = 3;
    const stroke = (ax: number, ay: number, bx: number, by: number) => {
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    };
    ctx.strokeStyle = "#fff";
    stroke(0, -62, 0, 166);
    stroke(bones.left.root.x, 79, bones.right.root.x, 79);
    for (const { root, elbow, wrist, clamped } of Object.values(bones)) {
      ctx.strokeStyle = clamped ? "#ff955d" : "#aaff42";
      stroke(root.x, root.y, elbow.x, elbow.y);
      stroke(elbow.x, elbow.y, wrist.x, wrist.y);
      for (const p of [root, elbow, wrist]) {
        ctx.fillStyle = "#131320";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
    report(
      Object.values(bones).some((a) => a.clamped)
        ? "Orange: wrist limited by bone lengths."
        : "Both targets in reach.",
    );
  }, [scene, settings, at]);
  return (
    <div className="cast-studio">
      <div>
        <canvas
          ref={preview}
          width={520}
          height={620}
          aria-label="Arm skeleton"
        />
        <label>
          Source frame {at}
          <input
            type="range"
            min={0}
            max={scene.frames - 1}
            value={at}
            onChange={(e) => seek(+e.target.value)}
          />
        </label>
        <small role="status">{warning}</small>
        <p>
          Left wrist targets are relative to the body. Right offsets follow the
          action and carry the prop.
        </p>
      </div>
      <div>
        <label>
          Use custom rig
          <input
            type="checkbox"
            checked={settings.ik}
            onChange={(e) => set({ ...settings, ik: e.target.checked })}
          />
        </label>
        <fieldset disabled={!settings.ik}>
          {(Object.keys(controls) as (keyof typeof controls)[]).map((k) => {
            const spec = rig[k].unwrap(),
              v = settings[k] ?? controls[k][1];
            return (
              <label key={k}>
                {controls[k][0]} · {v}
                <input
                  aria-label={controls[k][0]}
                  type="range"
                  min={spec.minValue!}
                  max={spec.maxValue!}
                  value={v}
                  onChange={(e) => set({ ...settings, [k]: +e.target.value })}
                />
              </label>
            );
          })}
          <label>
            Reverse elbows
            <input
              type="checkbox"
              checked={!!settings.reverseElbows}
              onChange={(e) =>
                set({ ...settings, reverseElbows: e.target.checked })
              }
            />
          </label>
        </fieldset>
        <label>
          Save as preset
          <input
            placeholder="Optional name"
            maxLength={80}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <button
          onClick={() =>
            set({
              ...Object.fromEntries(
                Object.keys(rig).map((k) => [k, undefined]),
              ),
              ik: true,
            })
          }
        >
          Reset rig
        </button>
        <button className="accent" onClick={() => apply(settings, name.trim())}>
          Apply rig
        </button>
      </div>
    </div>
  );
}
