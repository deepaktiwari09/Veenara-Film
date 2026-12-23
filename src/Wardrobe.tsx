import { useState, useRef, useLayoutEffect } from "react";
import { type Asset, type Scene } from "./model";
import { wardrobe } from "./engine/scene";
import { draw } from "./canvas";

type Look = Pick<Scene, keyof typeof wardrobe | "coat" | "hair">;
export function costume(s: Scene): Look {
  const {
    coat,
    hair,
    trim,
    headwear,
    hairstyle,
    accessory,
    outfit,
    fabricMotion,
  } = s;
  return {
    coat,
    hair,
    trim,
    headwear,
    hairstyle,
    accessory,
    outfit,
    fabricMotion,
  };
}
export function Wardrobe({
  scene,
  assets,
  apply,
}: {
  scene: Scene;
  assets: Asset[];
  apply: (value: Look, name: string) => void;
}) {
  const [value, set] = useState(() => costume(scene)),
    [name, rename] = useState(`${scene.actor} · Look ${assets.length + 1}`),
    [moving, play] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    let request = 0;
    const start = performance.now();
    function frame(now: number) {
      draw(
        canvas.current!,
        {
          ...scene,
          ...value,
          frames: 240,
          caption: false,
          prop: "None",
          fade: false,
          zoom: 0.82,
          x: 0,
          y: 0,
          actorScale: 1,
          camera: "Still",
        },
        Math.floor(Math.max(0, now - start) * 0.03) % 240,
      );
      if (moving) request = requestAnimationFrame(frame);
    }
    frame(start);
    return () => cancelAnimationFrame(request);
  }, [value, scene, moving]);
  const variants = assets.filter((a) => a.kind === "Character" && !a.archived);
  return (
    <div className="cast-studio">
      <div>
        <canvas
          width="480"
          height="610"
          aria-label="Outfit preview"
          ref={canvas}
        />
        <button onClick={() => play(!moving)}>
          {moving ? "Pause preview" : "Preview motion"}
        </button>
        <button onClick={() => set(costume(scene))}>Reset</button>
        <p>Reuse a character’s wardrobe without changing the actor or face.</p>
        <select
          aria-label="Copy wardrobe"
          value=""
          onChange={(e) => {
            const source = variants.find((a) => a.id === e.target.value);
            if (source) set(costume(source.scene));
          }}
        >
          <option value="">Project looks</option>
          {variants.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        {(["outfit", "hairstyle", "headwear", "accessory"] as const).map(
          (k) => {
            const options = wardrobe[k].unwrap().options;
            return (
              <label key={k}>
                {k}
                <select
                  value={value[k] ?? options[0]}
                  onChange={(e) => set({ ...value, [k]: e.target.value })}
                >
                  {options.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            );
          },
        )}
        {(["coat", "trim", "hair"] as const).map((k) => (
          <label key={k}>
            {k}
            <input
              type="color"
              value={value[k] ?? "#ffbb76"}
              onChange={(e) => set({ ...value, [k]: e.target.value })}
            />
          </label>
        ))}
        <label>
          Fabric motion
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={value.fabricMotion ?? 0.7}
            onChange={(e) => set({ ...value, fabricMotion: +e.target.value })}
          />
        </label>
        <label>
          Variant name
          <input
            maxLength={100}
            value={name}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <button onClick={() => apply(value, "")}>Apply to shot</button>
        <button
          className="accent"
          disabled={!name.trim()}
          onClick={() => apply(value, name.trim())}
        >
          Apply and save variant
        </button>
      </div>
    </div>
  );
}
