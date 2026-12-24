import { useLayoutEffect, useRef, useState } from "react";
import { parts } from "./engine/castOptions";
import { castActor } from "./engine/cast";
import { puppet, type Scene } from "./engine/scene";
import { canvasPainter } from "./canvas";
import { look } from "./character";
const tones = [
  "#ffe2c6",
  "#f7c6a2",
  "#ebaf86",
  "#dd996b",
  "#cd885d",
  "#bd7349",
  "#ab6542",
  "#975437",
  "#804329",
  "#6a3826",
  "#522d22",
  "#3d221f",
];

type Design = NonNullable<Scene["puppet"]>;
export function PartsEditor({
  value,
  set,
}: {
  value: Design;
  set: (d: Design) => void;
}) {
  return (
    <fieldset>
      <legend>Body, face, wardrobe & personality</legend>
      {(Object.keys(puppet.shape) as (keyof Design)[]).map((k) => {
        const spec =
            k === "ears" ||
            k === "mouth" ||
            k === "shirt" ||
            k === "jacket" ||
            k === "trousers" ||
            k === "neckwear" ||
            k === "jacketColor"
              ? puppet.shape[k].unwrap()
              : puppet.shape[k],
          v = value[k] ?? (k === "jacketColor" ? value.accent : undefined);
        return (
          <label key={k}>
            {k}
            {"options" in spec ? (
              <select
                value={v}
                onChange={(e) => set({ ...value, [k]: e.target.value })}
              >
                {spec.options.map((opt) => (
                  <option key={opt}>{opt}</option>
                ))}
              </select>
            ) : "minValue" in spec ? (
              <>
                <input
                  type="range"
                  min={spec.minValue!}
                  max={spec.maxValue!}
                  step={k === "age" ? 1 : 0.01}
                  value={v}
                  onChange={(e) => set({ ...value, [k]: +e.target.value })}
                />
                {v}
              </>
            ) : (
              <input
                type="color"
                value={v}
                onChange={(e) => set({ ...value, [k]: e.target.value })}
              />
            )}
          </label>
        );
      })}
    </fieldset>
  );
}
function panel(canvas: HTMLCanvasElement, scene: Scene, expressions: boolean) {
  const c = canvasPainter(canvas),
    ctx = canvas.getContext("2d")!;
  const names = expressions ? parts.Mood : parts.View;
  c.rect(0, 0, canvas.width, canvas.height, "#202532");
  names.forEach((name, i) => {
    const x = (i % 4) * 280,
      y = Math.floor(i / 4) * 480;
    c.rect(x + 5, y + 5, 270, 470, "#323b4c", 15);
    c.save();
    const fit = Math.min(
      0.83,
      0.76 / scene.puppet!.height,
      0.79 / (scene.headSize ?? 1),
    );
    c.translate(x + 140, y + 408 - 196 * fit);
    c.scale(fit, fit);
    castActor(
      c,
      {
        ...scene,
        castBeats: undefined,
        partner: undefined,
        interaction: "Off",
        angle: expressions ? "Front" : parts.View[i],
        expressionName: expressions ? parts.Mood[i] : "Neutral",
        acting: "Idle",
        turn: 0,
        headTilt: 0,
        personality: "Directed",
        fromMood: undefined,
        heldItem: undefined,
      },
      18,
      null,
    );
    c.restore();
    ctx.fillStyle = "#f3f5fa";
    ctx.font = "22px Segoe UI";
    ctx.textAlign = "center";
    ctx.fillText(name, x + 140, y + 452);
  });
}
export function CastSheet({
  scene,
  save,
  identity,
}: {
  scene: Scene;
  save?: (s: Scene) => void;
  identity?: string;
}) {
  const [edit, set] = useState<Scene>(),
    [expressions, toggle] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const s = edit ?? scene;
  useLayoutEffect(
    () => panel(canvas.current!, s, expressions),
    [s, expressions],
  );
  function download() {
    const link = document.createElement("a");
    link.href = canvas.current!.toDataURL();
    link.download = `${s.actor}-${expressions ? "expressions" : "turnaround"}.png`;
    link.click();
  }
  return (
    <div className="cast-sheet">
      <strong>
        {s.actor} · {s.puppet!.age}
      </strong>
      <p>
        {s.puppet!.hair} · {s.puppet!.outfit} · {s.puppet!.personality}
      </p>
      <canvas
        ref={canvas}
        width={1120}
        height={expressions ? 2880 : 960}
        aria-label={`${s.actor} ${expressions ? "expressions" : "turnaround"}`}
      />
      <button onClick={() => toggle(!expressions)}>
        {expressions ? "8 views" : "24 expressions"}
      </button>
      <button onClick={download}>Save PNG</button>
      {identity && (
        <button
          onClick={() => {
            const link = document.createElement("a");
            link.href =
              "data:application/json;charset=utf-8," +
              encodeURIComponent(
                JSON.stringify({ id: identity, ...look(s) }, null, 2),
              );
            link.download = `${s.actor}-character.json`;
            link.click();
          }}
        >
          Save character JSON
        </button>
      )}
      {save && (
        <details>
          <summary>Edit character</summary>
          <label>
            Name
            <input
              maxLength={48}
              value={s.actor}
              onChange={(e) => set({ ...s, actor: e.target.value })}
            />
          </label>
          <div>
            {tones.map((color) => (
              <button
                key={color}
                style={{ background: color, margin: 2 }}
                aria-label={`Skin ${color}`}
                onClick={() => set({ ...s, skin: color })}
              />
            ))}
          </div>
          {(["skin", "hair", "coat"] as const).map((k) => (
            <label key={k}>
              {k} color
              <input
                type="color"
                value={s[k]}
                onChange={(e) => set({ ...s, [k]: e.target.value })}
              />
            </label>
          ))}
          <PartsEditor
            value={s.puppet!}
            set={(puppet) => set({ ...s, puppet })}
          />
          <button
            disabled={!edit || !s.actor.trim()}
            onClick={() => {
              save(s);
              set(undefined);
            }}
          >
            Publish new version
          </button>
          <button onClick={() => set(undefined)}>Reset</button>
        </details>
      )}
    </div>
  );
}
export function Performance({
  scene,
  frame,
  change,
}: {
  scene: Scene;
  frame: number;
  change: (patch: Partial<Scene>) => void;
}) {
  const beats = scene.castBeats ?? [];
  function update(next: typeof beats) {
    change({ castBeats: next.length ? next : undefined });
  }
  return (
    <fieldset>
      <legend>Cast direction</legend>
      {(
        [
          ["angle", parts.View],
          ["acting", parts.Action],
          ["expressionName", parts.Mood],
          ["fromMood", parts.Mood],
          ["heldItem", parts.Prop],
        ] as const
      ).map(([key, values]) => (
        <label key={key}>
          {key}
          <select
            value={scene[key] ?? ""}
            onChange={(e) => change({ [key]: e.target.value || undefined })}
          >
            <option value="">Automatic</option>
            {values.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      ))}
      <label>
        Turn (45° steps)
        <input
          type="range"
          min={-8}
          max={8}
          value={scene.turn ?? 0}
          onChange={(e) => change({ turn: +e.target.value })}
        />
        {scene.turn ?? 0}
      </label>
      <button
        disabled={beats.length >= 80 || beats.some((b) => b.frame === frame)}
        onClick={() =>
          update(
            [
              ...beats,
              {
                frame,
                view: scene.angle ?? "Front",
                action: scene.acting ?? "Idle",
                mood: scene.expressionName ?? scene.mood,
                prop: scene.heldItem ?? scene.puppet!.prop,
              },
            ].sort((a, b) => a.frame - b.frame),
          )
        }
      >
        Add acting beat at F{frame}
      </button>
      {beats.map((b, i) => (
        <details key={b.frame}>
          <summary>
            F{b.frame} · {b.action} · {b.mood}
          </summary>
          {(
            [
              ["action", parts.Action],
              ["mood", parts.Mood],
              ["view", parts.View],
              ["prop", parts.Prop],
            ] as const
          ).map(([key, values]) => (
            <label key={key}>
              {key}
              <select
                value={b[key]}
                onChange={(e) =>
                  update(
                    beats.map((v) =>
                      v === b ? { ...b, [key]: e.target.value } : v,
                    ),
                  )
                }
              >
                {values.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Turn
            <input
              type="range"
              min={-8}
              max={8}
              value={b.turn ?? 0}
              onChange={(e) =>
                update(
                  beats.map((v) =>
                    v === b ? { ...b, turn: +e.target.value } : v,
                  ),
                )
              }
            />
            {b.turn ?? 0}
          </label>
          <button onClick={() => update(beats.filter((_, j) => i !== j))}>
            Remove beat
          </button>
        </details>
      ))}
    </fieldset>
  );
}
