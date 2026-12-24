import { listen, sequence3, type Space, type Event3 } from "./space";
export type Cue3 = {
  frame: number;
  source: string;
  pan: number;
  gain: number;
  delay: number;
  bus: string;
  rate: number;
};
// Pick the clearest events from each time window before mixing. A dense crowd
// should not be hundreds of copies of the same footfall in phase.
export function spatialCues(
  space: Space,
  frames: number,
  evaluate: (f: number) => ReturnType<ReturnType<typeof sequence3>> = sequence3(
    space,
  ),
) {
  const cues: Cue3[] = [];
  const last = { step: -10, clash: -10 };
  for (let f = 0; f < frames; f++) {
    const events = evaluate(f).events.filter((e) => e.frame === f);
    const place = (e: Event3) => {
      const { pan, gain, delay } = listen(space, e);
      const { kind } = e;
      const source =
        kind === "step"
          ? "Bamboo Hit"
          : kind === "clash"
            ? e.id % 3
              ? "Metal Pipe Falling"
              : "Punch"
            : kind === "launch"
              ? "Whoosh 3"
              : "Explosion";
      const bus =
        kind === "step"
          ? "March"
          : kind === "clash"
            ? "Contact"
            : kind === "launch"
              ? "Flight"
              : "Impact";
      const rate =
        kind === "step"
          ? 0.58 + (e.id % 7) * 0.03
          : kind === "clash"
            ? 0.85 + (e.id % 9) * 0.05
            : kind === "launch"
              ? 0.78
              : 1;
      cues.push({
        frame: f,
        source,
        bus,
        pan,
        delay,
        rate,
        gain:
          gain *
          (kind === "step"
            ? 0.65
            : kind === "clash"
              ? 0.58
              : kind === "launch"
                ? 0.84
                : 1.35),
      });
    };
    for (const kind of ["step", "clash"] as const) {
      if (f - last[kind] < (kind === "step" ? 3 : 4)) continue;
      const near = events
        .filter((e) => e.kind === kind)
        .map((e) => ({ e, ...listen(space, e) }))
        .sort((a, b) => a.distance - b.distance);
      if (!near.length) continue;
      place(near[0].e);
      last[kind] = f;
      const opposite = near.find((v) => v.pan * near[0].pan < -0.12);
      if (opposite) place(opposite.e);
    }
    for (const e of events)
      if (e.kind === "burst" || e.kind === "launch") place(e);
  }
  return cues;
}
// Existing mono recordings at 48 kHz in, editable stereo submixes out.
export function mixSamples(
  cues: Cue3[],
  samples: Map<string, Float32Array>,
  frames: number,
) {
  const stems = new Map<string, Float32Array>();
  for (const cue of cues) {
    const src = samples.get(cue.source);
    if (!src) throw Error("Missing recording: " + cue.source);
    const bus = stems.get(cue.bus) ?? new Float32Array(frames * 3200);
    stems.set(cue.bus, bus);
    const at = cue.frame * 1600 + Math.round(cue.delay * 48000);
    const count = Math.min(
      Math.floor((src.length - 1) / cue.rate),
      bus.length / 2 - at,
      cue.bus === "Contact" ? 18000 : Infinity,
    );
    const l = Math.sqrt((1 - cue.pan) / 2),
      r = Math.sqrt((1 + cue.pan) / 2);
    for (let i = 0; i < count; i++) {
      const u = i * cue.rate,
        k = Math.floor(u);
      const amp =
        (src[k] + (src[k + 1] - src[k]) * (u - k)) *
        cue.gain *
        Math.min(1, i / 48, (count - i) / 800);
      bus[(i + at) * 2] += amp * l;
      bus[(i + at) * 2 + 1] += amp * r;
    }
  }
  const master = new Float32Array(frames * 3200);
  for (const bus of stems.values())
    for (let i = 0; i < bus.length; i++) master[i] += bus[i];
  let peak = 0;
  for (const bus of [master, ...stems.values()])
    for (const v of bus) peak = Math.max(peak, Math.abs(v));
  const gain = peak > 0.0001 ? 0.82 / peak : 1;
  for (const bus of [master, ...stems.values()])
    for (let i = 0; i < bus.length; i++) bus[i] *= gain;
  return { master, stems };
}
