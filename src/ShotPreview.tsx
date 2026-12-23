import { useState, useLayoutEffect, useRef } from "react";
import { draw } from "./canvas";
import { fps, type Scene } from "./engine/scene";
export function ShotPreview({
  scene,
  at,
  seek,
  aspect = 1,
}: {
  scene: Scene;
  at: number;
  seek: (frame: number) => void;
  aspect?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [playing, toggle] = useState(false);
  useLayoutEffect(() => {
    draw(ref.current!, scene, at);
  }, [scene, at, aspect]);
  useLayoutEffect(() => {
    if (!playing) return;
    const start = performance.now();
    let request = 0;
    function frame(now: number) {
      seek(
        (at + Math.floor((Math.max(0, now - start) * fps) / 1000)) %
          scene.frames,
      );
      request = requestAnimationFrame(frame);
    }
    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  }, [playing, scene.frames]);
  return (
    <>
      <canvas
        ref={ref}
        width={Math.round(720 * Math.min(1, aspect))}
        height={Math.round(720 * Math.min(1, 1 / aspect))}
        aria-label="Motion preview"
      />
      <label>
        Frame {at}
        <input
          aria-label="Source frame"
          type="range"
          min={0}
          max={scene.frames - 1}
          value={at}
          onChange={(e) => {
            toggle(false);
            seek(+e.target.value);
          }}
        />
      </label>
      <button onClick={() => toggle(!playing)}>
        {playing ? "Pause preview" : "Play preview"}
      </button>
    </>
  );
}
