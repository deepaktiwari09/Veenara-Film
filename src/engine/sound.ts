import { total, fps, samplesPerFrame, sampleRate } from "./scene";
import type { Runtime } from "./runtime";
import { timeAt } from "./remap";
import { resolveBinding } from "../audioBindings";
export function sound(
  t: Pick<Runtime, "clips"> & Partial<Pick<Runtime, "tracks">>,
) {
  const n = total(t.clips) * samplesPerFrame;
  const bytes = wave(n);
  const d = new DataView(bytes.buffer);
  if (t.tracks?.some((a) => a.foley)) return bytes;
  return synth(t, bytes, d);
}
export function wave(n: number) {
  const bytes = new Uint8Array(44 + n * 4),
    d = new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode("RIFF    WAVEfmt "));
  bytes.set(new TextEncoder().encode("data"), 36);
  for (const [i, v] of [
    [4, 36 + n * 4],
    [16, 16],
    [24, sampleRate],
    [28, 192000],
    [40, n * 4],
  ])
    d.setUint32(i, v, true);
  for (const [i, v] of [
    [20, 1],
    [22, 2],
    [32, 4],
    [34, 16],
  ])
    d.setUint16(i, v, true);
  return bytes;
}
function synth(
  t: Pick<Runtime, "clips">,
  bytes: Uint8Array<ArrayBuffer>,
  d: DataView,
) {
  let offset = 44;
  for (const c of t.clips) {
    const { scene: s, start, end, media } = c;
    const active = c.audioBindings?.filter((b) => resolveBinding(c, b)) ?? [];
    const customBed = active.some((b) => b.role === "Ambience");
    const customProp = active.some((b) => b.source === "Prop");
    const customCamera = active.some((b) => b.source === "Camera");
    if (media || s.space) {
      offset += (end - start) * (samplesPerFrame * 4);
      continue;
    }
    const hz = { City: 65, Forest: 110, Laboratory: 82, Observatory: 98 }[
      s.setting
    ];
    for (let j = start * samplesPerFrame; j < end * samplesPerFrame; j++) {
      const i = c.timeMap
        ? timeAt(c, j / samplesPerFrame) * samplesPerFrame
        : j;
      if (
        c.timeMap &&
        i === timeAt(c, (j + 1) / samplesPerFrame) * samplesPerFrame
      ) {
        offset += 4;
        continue;
      }
      const sec = i / sampleRate,
        phase = sec * 2 * Math.PI,
        u = Math.min(1, i / ((s.sourceSpan ?? s.frames) * samplesPerFrame)),
        age =
          sec -
          ((s.sourceSpan ?? s.frames) / fps) *
            (s.action === "Raise" ? 0.54 : 0.12);
      const bed =
        0.16 * Math.sin(hz * phase) + 0.1 * Math.sin((hz * 1.5 + 0.25) * phase);
      const ping =
        customProp || s.prop === "None" || age < 0
          ? 0
          : 0.45 *
            Math.sin(
              age *
                6.283 *
                {
                  Orb: 660,
                  Crystal: 880,
                  Flask: 522,
                  Chest: 246,
                  Lantern: 738,
                  Fan: 392,
                }[s.prop],
            ) *
            Math.exp(-age * 4);
      const air =
        customCamera || s.camera === "Still"
          ? 0
          : 0.05 * Math.sin(u * Math.PI) * Math.sin(i * i * 0.008);
      const gain =
        32000 *
        s.volume *
        Math.min(
          1,
          (j - start * samplesPerFrame) / 500,
          (end * samplesPerFrame - j) / 500,
        );
      for (const pan of [0.65, 1]) {
        d.setInt16(
          offset,
          gain * ((customBed ? 0 : bed) + air + pan * ping),
          true,
        );
        offset += 2;
      }
    }
  }
  return bytes;
}
