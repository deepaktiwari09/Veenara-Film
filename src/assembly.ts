import { z } from "zod";
import { length, total, locate, revise, type Timeline } from "./model";
import { duplicate } from "./sequences";
export const cutPlan = z.strictObject({
  reason: z.string().min(1).max(500),
  order: z.array(z.int().nonnegative()).min(1),
  target: z.int().min(1).max(18000),
  trim: z.enum(["Head", "Tail", "Center"]),
});
export type Plan = z.infer<typeof cutPlan>;
export function suggestions(t: Timeline, text: string): Plan[] {
  const n = total(t.clips),
    base = t.clips.map((_, i) => i);
  const duration = text.match(
    /(\d+(?:\.\d+)?)\s*(seconds?|secs?|s\b|frames?)/i,
  );
  const factor = /fast|tight|quick|snapp|short/i.test(text)
    ? 0.72
    : /slow|linger|breath/i.test(text)
      ? 0.95
      : 0.85;
  const target = duration
    ? Math.round(+duration[1] * (duration[2].startsWith("f") ? 1 : 30))
    : Math.round(n * factor);
  const order = [...base];
  const first = text.match(
    /(?:open|start|lead)(?:\s+with)?\s+(?:shot\s*)?#?(\d+)/i,
  );
  if (/reverse/i.test(text)) order.reverse();
  else if (first) {
    const pos = Number(first[1]) - 1;
    if (pos < 0 || pos >= order.length) throw Error("Unknown opening shot");
    order.unshift(...order.splice(pos, 1));
  } else if (/hook|action|dynamic/i.test(text)) {
    const score = t.clips.map(
      (c) =>
        (c.scene.gait === "Run" ? 3 : 0) +
        (c.scene.mood === "Shocked" ? 2 : 0) +
        (c.scene.camera !== "Still" ? 1 : 0),
    );
    order.unshift(...order.splice(score.indexOf(Math.max(...score)), 1));
  } else if (/story|script/i.test(text) && t.script.trim()) {
    const rank = (i: number) => {
      const line = t.clips[i].scene.script.trim();
      const at = line ? t.script.indexOf(line) : -1;
      return at < 0 ? Infinity : at;
    };
    order.sort((a, b) => rank(a) - rank(b));
  }
  return [
    {
      order,
      target,
      trim: /head|beginning/i.test(text) ? "Head" : "Tail",
      reason: "Follow the brief and distribute trims by available footage.",
    },
    {
      order,
      target,
      trim: "Center",
      reason: "Keep the center of each performance and trim both ends.",
    },
    {
      order: base,
      target: Math.round((n + target) / 2),
      trim: "Tail",
      reason: "Keep the original order with more breathing room.",
    },
  ];
}
export function assemble(t: Timeline, raw: Plan) {
  const plan = cutPlan.parse(raw);
  if (
    plan.order.length !== t.clips.length ||
    new Set(plan.order).size !== t.clips.length ||
    plan.order.some((i) => i >= t.clips.length)
  )
    throw Error("Each source shot must appear exactly once");
  if (t.video?.some((l) => l.locked))
    throw Error("Unlock video lanes before assembling");
  const out = duplicate(t, t.name + " · " + plan.trim + " cut");
  const n = total(t.clips),
    remove = n - plan.target;
  const handles = t.clips.map((c) =>
    c.locks.length
      ? 0
      : Math.max(
          0,
          length(c) -
            Math.max(
              8,
              Math.min(
                45,
                Math.ceil(c.scene.script.trim().split(/\s+/).length * 3),
              ),
            ),
        ),
  );
  const available = handles.reduce((a, b) => a + b, 0);
  if (remove < 0 || remove > available)
    throw Error(
      `Choose ${n - available}–${n} frames. Protected shots and minimum holds are reserved.`,
    );
  let sum = 0,
    used = 0,
    at = 0;
  const offsets: number[] = [],
    heads: number[] = [];
  const original = out.clips;
  out.clips = plan.order.map((i) => {
    const c = original[i];
    sum += handles[i];
    const trim = Math.round((remove * sum) / Math.max(1, available)) - used;
    used += trim;
    const head =
      plan.trim === "Center"
        ? Math.floor(trim / 2)
        : plan.trim === "Head"
          ? trim
          : 0;
    if (trim)
      revise(c, {}, "AI Editor · " + plan.trim, [
        c.start + head,
        c.end - trim + head,
      ]);
    offsets[i] = at;
    heads[i] = head;
    at += length(c);
    return c;
  });
  function move(f: number) {
    if (f >= n) return f;
    const { index, offset } = locate(t.clips, f);
    return (
      offsets[index] +
      Math.min(
        length(original[index]) - 1,
        Math.max(0, f - offset - heads[index]),
      )
    );
  }
  for (const a of [
    ...(out.cues ?? []),
    ...(out.comedy ?? []),
    ...(out.graphics ?? []),
  ])
    a.at = move(a.at);
  for (const a of out.tracks ?? []) if (a.cueId) a.at = move(a.at);
  for (const line of out.captions?.lines ?? []) {
    const delta = move(line.at) - line.at;
    line.at += delta;
    line.end += delta;
    line.starts = line.starts.map((f) => Math.max(0, f + delta));
  }
  return out;
}
