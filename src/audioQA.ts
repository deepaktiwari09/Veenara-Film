import { loudness } from "./engine/master";
import { sound } from "./engine/sound";
import { mix } from "./media";
import { total, type Timeline } from "./model";
import { finding, type Finding, type Report } from "./quality";

export function audioMeter(t: Timeline) {
  const frames = total(t.clips),
    tracks = t.tracks ?? [];
  const speech = new Float64Array(frames),
    bed = new Float64Array(frames);
  const starts = new Map<number, number>(),
    ends = new Map<number, number>();
  const voice = tracks.map((a) => !!(a.cueId || a.strip?.voice));
  function sample(i: number, f: number, x: number) {
    const bus = voice[i] ? speech : bed;
    bus[f] += x * x;
    if (Math.abs(x) > 0.003) {
      if (!starts.has(i)) starts.set(i, f);
      ends.set(i, f);
    }
  }
  function result(pcm: Int16Array): Report {
    const findings: Finding[] = [];
    let peak = 0,
      clipped = 0,
      first = -1,
      masked = 0,
      talking = 0;
    for (let i = 0; i < pcm.length; i++) {
      const x = Math.abs(pcm[i]);
      peak = Math.max(peak, x);
      if (x >= 32767) {
        clipped++;
        if (first < 0) first = Math.floor(i / 3200);
      }
    }
    const lu = loudness(Float32Array.from(pcm, (x) => x / 32768)),
      target = t.master?.target ?? -16;
    if (peak < 33)
      findings.push(
        finding(0, "Mix is effectively silent", "silence", "Error"),
      );
    else if (Math.abs(lu - target) > 2)
      findings.push(
        finding(
          0,
          `Integrated loudness outside ${target} ± 2 LUFS`,
          "loudness",
        ),
      );
    if (clipped)
      findings.push(
        finding(
          first,
          `${clipped} full-scale samples; inspect for clipping`,
          "clip",
        ),
      );
    tracks.forEach((a, i) => {
      const cue = t.cues?.find((c) => c.id === a.cueId);
      if (!a.volume && !cue && !a.foley) return;
      const start = starts.get(i);
      if (start === undefined) {
        findings.push(
          finding(
            Math.min(a.at, frames - 1),
            `${a.name}: no audible contribution`,
            "inaudible",
          ),
        );
        return;
      }
      if (!cue) return;
      const drift = start - cue.at;
      if (Math.abs(drift) > 4)
        findings.push(
          finding(
            start,
            `${cue.role}: onset ${Math.abs(drift)} frames ${drift > 0 ? "late" : "early"}`,
            "voice-sync",
          ),
        );
      const last = ends.get(i)!;
      if (
        t.comedy?.some(
          (e) =>
            e.kind === "Silence" && e.at <= last && e.at + e.frames > start,
        )
      )
        findings.push(
          finding(
            start,
            `${cue.role}: silence window intersects dialogue`,
            "silenced-line",
          ),
        );
    });
    for (let f = 0; f < frames; f++)
      if (speech[f] / 3200 > 1e-5) {
        talking++;
        if (speech[f] < bed[f] * 2) {
          if (!masked)
            findings.push(
              finding(
                f,
                "Dialogue has less than 3 dB margin over other tracks before ducking; audition intelligibility",
                "masking",
              ),
            );
          masked++;
        }
      }
    return {
      stage: "Audio QA",
      summary: `${frames} frames · ${lu.toFixed(1)} LUFS · ${(20 * Math.log10(peak / 32768)).toFixed(2)} dBFS sample peak · ${masked}/${talking} speech frames at masking risk`,
      findings,
    };
  }
  return { sample, result };
}
export async function audioQA(
  t: Timeline,
  signal: AbortSignal,
): Promise<Report> {
  try {
    if (total(t.clips) > 18000) throw Error("Mix up to ten minutes per pass");
    const meter = audioMeter(t);
    const bytes = await mix(t, sound(t), undefined, undefined, meter.sample);
    signal.throwIfAborted();
    return meter.result(new Int16Array(bytes.buffer, 44));
  } catch (e) {
    signal.throwIfAborted();
    return {
      stage: "Audio QA",
      summary: "Mix unavailable",
      findings: [finding(0, String(e), "mix-failed", "Error")],
    };
  }
}
