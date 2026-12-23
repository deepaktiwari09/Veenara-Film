import { useState, useLayoutEffect, useRef } from "react";
import { draw } from "./canvas";
import { composite, exposureBase, type CutContext } from "./transition";
import { fps, type Scene } from "./engine/scene";
export function ShotPreview({
  cut,
  scene,
  at,
  seek,
  aspect = 1,
  sourceFrame = at,
  frameCount = scene.frames,
}: {
  scene: Scene;
  cut?: CutContext;
  at: number;
  seek: (frame: number) => void;
  aspect?: number;
  sourceFrame?: number;
  frameCount?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [playing, toggle] = useState(false);
  useLayoutEffect(() => {
    draw(ref.current!, exposureBase(scene), sourceFrame);
    composite(ref.current!, scene, sourceFrame, cut);
  }, [scene, sourceFrame, aspect, cut]);
  useLayoutEffect(() => {
    if (!playing) return;
    const start = performance.now();
    let request = 0;
    function frame(now: number) {
      seek(
        (at + Math.floor((Math.max(0, now - start) * fps) / 1000)) % frameCount,
      );
      request = requestAnimationFrame(frame);
    }
    request = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(request);
  }, [playing, frameCount]);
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
          max={frameCount - 1}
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
