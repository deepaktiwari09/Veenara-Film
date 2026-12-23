import { length, revise, total, type Timeline } from "./model";
import { fps, samplesPerFrame } from "./engine/scene";
export function narrationFrames(samples: number) {
  return Math.ceil(samples / samplesPerFrame);
}
export function extend(t: Timeline, index: number, extra: number) {
  const c = t.clips[index],
    end = c.end + extra;
  if (
    !Number.isSafeInteger(extra) ||
    extra < 1 ||
    end > 18000 ||
    total(t.clips) + extra > 18000
  )
    throw Error("Invalid extension length");
  if (c.media) throw Error("Use trim controls for imported clips");
  revise(
    c,
    {
      frames: Math.max(c.scene.frames, end),
      sourceSpan: c.scene.sourceSpan ?? c.scene.frames,
    },
    "Seamless extension",
    [c.start, end],
  );
}
export function targetFrames(
  t: Timeline,
  index: number,
  unit: string,
  value: number,
) {
  const start = total(t.clips.slice(0, index));
  switch (unit) {
    case "Seconds":
      return Math.round(value * fps);
    case "End frame":
      return value - start;
    case "Timeline length":
      return value - total(t.clips) + length(t.clips[index]);
    default:
      return value;
  }
}
export function resize(t: Timeline, index: number, frames: number) {
  const c = t.clips[index],
    end = c.start + frames;
  if (!Number.isSafeInteger(frames) || frames < 1)
    throw Error("Choose a positive whole frame count.");
  if (end > 18000 || total(t.clips) - length(c) + frames > 18000)
    throw Error("Source or timeline exceeds ten minutes.");
  if (c.media && end > c.scene.frames)
    throw Error("Not enough imported source frames.");
  revise(
    c,
    end > c.scene.frames ? { frames: end } : {},
    `Precision timing · ${frames} frames`,
    [c.start, end],
  );
}
