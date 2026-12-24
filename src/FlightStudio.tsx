import { useMemo, useState } from "react";
import { type Clip, type Scene, revise } from "./model";
import { planFlight } from "./engine/flight";
import { ShotPreview } from "./ShotPreview";
import { lens } from "./engine/scene";
export function applyFlight(
  clips: Clip[],
  start: number,
  patches: Partial<Scene>[],
) {
  for (const [i, patch] of patches.entries()) {
    const clip = clips[start + i];
    if (clip.media || clip.locks.includes("Camera"))
      throw Error("Camera path crosses an unavailable shot");
    revise(clip, patch, "Continuous Cinema");
  }
}
export function FlightStudio({
  clips,
  index,
  aspect,
  apply,
}: {
  clips: Clip[];
  index: number;
  aspect: number;
  apply: (patches: Partial<Scene>[]) => void;
}) {
  const first = clips[index].scene;
  const [last, end] = useState(index),
    [mode, choose] = useState(first.flight ?? "Fly through"),
    [span, travel] = useState(first.flightSpan ?? 440),
    [altitude, height] = useState(first.flightAltitude ?? 0),
    [avoid, enable] = useState(true),
    [at, seek] = useState(0);
  const range = clips.slice(index, last + 1);
  const frames = range.reduce((a, c) => a + c.end - c.start, 0);
  const plan = useMemo(() => {
    try {
      const parts = clips.slice(index, last + 1);
      if (parts.some((c) => c.media || c.locks.includes("Camera")))
        throw Error("Select a range without movies or camera locks.");
      return { patches: planFlight(parts, mode, span, altitude, avoid) };
    } catch (e) {
      return { error: String(e) };
    }
  }, [clips, index, last, mode, span, altitude, avoid]);
  let local = at,
    i = 0;
  while (i < range.length - 1 && local >= range[i].end - range[i].start) {
    local -= range[i].end - range[i].start;
    i++;
  }
  const clip = range[i];
  return (
    <div className="cast-studio">
      <div>
        <ShotPreview
          scene={{ ...clip.scene, ...plan.patches?.[i] }}
          at={at}
          sourceFrame={clip.start + local}
          frameCount={frames}
          seek={seek}
          aspect={aspect}
        />
        <p>
          Shot {index + i + 1} · {clip.scene.title}
        </p>
      </div>
      <div>
        <label>
          Through shot
          <select
            aria-label="Through shot"
            value={last}
            onChange={(e) => {
              end(+e.target.value);
              seek(0);
            }}
          >
            {clips.slice(index).map((c, i) => (
              <option key={c.id} value={index + i}>
                {index + i + 1} · {c.scene.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Path
          <select
            aria-label="Path"
            value={mode}
            onChange={(e) => choose(lens.flight.unwrap().parse(e.target.value))}
          >
            {lens.flight.unwrap().options.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Travel · {span}
          <input
            type="range"
            aria-label="Travel"
            disabled={mode === "Story journey"}
            min={-1000}
            max={1000}
            value={span}
            onChange={(e) => travel(+e.target.value)}
          />
        </label>
        <label>
          Camera Y · {altitude}
          <input
            type="range"
            min={-300}
            max={300}
            value={altitude}
            onChange={(e) => height(+e.target.value)}
            disabled={mode === "Story journey"}
          />
        </label>
        <label>
          Avoid foreground
          <input
            type="checkbox"
            checked={avoid}
            onChange={(e) => enable(e.target.checked)}
          />
        </label>
        <p>
          {mode === "Story journey" &&
            "Follows blocking, prop contact and the receiver’s reaction. "}
          One camera path overrides individual cameras. Use matching worlds for
          a seamless set. Reapply after trimming or moving obstacles.
        </p>
        <p role="status">
          {plan.error ?? `${frames} frames across ${range.length} shots`}
        </p>
        <button
          className="accent"
          disabled={!plan.patches}
          onClick={() => apply(plan.patches!)}
        >
          Apply path
        </button>
      </div>
    </div>
  );
}
