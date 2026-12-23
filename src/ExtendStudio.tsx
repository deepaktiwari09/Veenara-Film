import { useState } from "react";
import { sizes, total, type Timeline } from "./model";
import { ShotPreview } from "./ShotPreview";
export function ExtendStudio({
  timeline: t,
  index,
  apply,
}: {
  timeline: Timeline;
  index: number;
  apply: (extra: number) => void;
}) {
  const c = t.clips[index],
    max = 18000 - total(t.clips);
  const [extra, set] = useState(Math.min(60, max, 18000 - c.end)),
    [at, seek] = useState(0);
  const start = Math.max(c.start, c.end - 15),
    [w, h] = sizes[t.ratio];
  const valid =
    Number.isSafeInteger(extra) &&
    extra > 0 &&
    extra <= max &&
    c.end + extra <= 18000;
  return (
    <div className="cast-studio">
      <div>
        {valid && (
          <ShotPreview
            scene={{
              ...c.scene,
              sourceSpan: c.scene.sourceSpan ?? c.scene.frames,
              frames: Math.max(c.scene.frames, c.end + extra),
            }}
            at={at}
            seek={seek}
            frameCount={c.end + extra - start}
            sourceFrame={start + at}
            aspect={w / h}
          />
        )}
      </div>
      <div>
        <label>
          Extra frames
          <input
            aria-label="Extension"
            type="number"
            min={1}
            max={Math.min(max, 18000 - c.end)}
            value={extra}
            onChange={(e) => {
              set(+e.target.value);
              seek(0);
            }}
          />
        </label>
        <p>
          {valid
            ? `Source F${start + at} · extension starts at F${c.end}`
            : "Choose a positive length within the ten-minute limit."}
        </p>
        <p>
          Reveal trimmed frames first, then continue the original motion clock.
          End fades move to the new ending. Later clips shift; audio tracks stay
          fixed.
        </p>
        <button
          className="accent"
          disabled={!valid}
          onClick={() => apply(extra)}
        >
          Extend clip
        </button>
      </div>
    </div>
  );
}
