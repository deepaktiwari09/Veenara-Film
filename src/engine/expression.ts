import { samplesPerFrame, type Scene } from "./scene";
import { acting } from "./behavior";

// Store one four-bit aperture per source frame. Negative offsets allow
// a trimmed clip to start before the voice on the timeline.
export function envelope(
  channels: Float32Array[],
  offset: number,
  frames: number,
) {
  let peak = 0.04;
  const levels: number[] = [];
  for (let f = 0; f < frames; f++) {
    const start = (offset + f) * samplesPerFrame;
    let level = 0;
    if (start >= 0)
      for (const ch of channels) {
        let energy = 0;
        for (
          let j = start;
          j < Math.min(ch.length, start + samplesPerFrame);
          j++
        )
          energy += ch[j] ** 2;
        level = Math.max(level, Math.sqrt(energy / samplesPerFrame));
      }
    peak = Math.max(peak, level);
    levels.push(level);
  }
  return levels
    .map((v) =>
      v < 0.006 ? "0" : Math.round(15 * Math.sqrt(v / peak)).toString(16),
    )
    .join("");
}
export function faceAt(s: Scene, f: number) {
  const behavior = acting(s, f);
  const accent =
    s.lipMode === "Audio" ? parseInt(s.speechEnergy?.[f] ?? "0", 16) / 15 : 0;
  if (accent && s.speechMood) {
    behavior.mood = s.speechMood;
    behavior.raise += accent * 6;
  }
  const period = s.blinkPeriod ?? behavior.period,
    emotion = (s.emotion ?? 1) * (accent ? 0.4 + 0.6 * accent : 1);
  const blink =
    period > 0 && f % period >= period - Math.min(4, Math.ceil(period / 6));
  const scan = s.glance ? Math.tanh(Math.sin(f * 0.082) * 6) * 4 : 0;
  const x = 7 + behavior.x * 9 + scan,
    y = behavior.y * 7;
  let mouth: number | null = null;
  if (s.lipMode === "Audio") mouth = parseInt(s.lipFrames?.[f] ?? "0", 16) / 15;
  if (s.lipMode === "Script") {
    const text = s.script.trim();
    const ch =
      text[Math.floor((f * text.length) / (s.sourceSpan ?? s.frames))] ?? " ";
    mouth = /[\s,.!?।]/u.test(ch)
      ? 0
      : /[bpm]/i.test(ch)
        ? 0.05
        : /[aeiouािीुूेैोौ]/i.test(ch)
          ? 1
          : 0.45;
  }
  return { blink, x, y, emotion, mouth, behavior };
}
