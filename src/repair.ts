import { locate, revise, length, type Timeline, type Scene } from "./model";
import { inspect, type Finding } from "./quality";
import { sourceAt } from "./engine/remap";
import { relayPlan } from "./engine/ensemble";

export const remedies: Record<
  string,
  { cause: string; changes: Partial<Scene>[] }
> = {
  "invalid-relay": {
    cause:
      "The next throw starts too early or lands outside this shot. Keep the cast and reorder the throws by catch time with a four-frame hold.",
    changes: [],
  },
  "arm-reach": {
    cause:
      "The wrist target lies outside the two-bone reach envelope. Bring the targets nearer the shoulders.",
    changes: [
      { rightOffsetX: 0, rightOffsetY: 0, leftWristX: -86, leftWristY: 174 },
      { rightOffsetX: -25, rightOffsetY: 15, leftWristX: -70, leftWristY: 145 },
      { rightOffsetX: -48, rightOffsetY: 32, leftWristX: -65, leftWristY: 130 },
    ],
  },
  grip: {
    cause:
      "The prop offset separates it from its grip anchor. Center the prop on the attachment.",
    changes: [{ propX: 0, propY: 0 }],
  },
  "orphan-transition": {
    cause:
      "The transition needs a generated neighbor. Replace the outgoing effect with a cut.",
    changes: [{ transition: "Cut" }],
  },
  proportion: {
    cause:
      "Head-to-build ratio exceeds the silhouette threshold. Reduce head scale.",
    changes: [{ headSize: 1 }],
  },
  gravity: {
    cause: "Low gravity prolongs free flight. Restore standard acceleration.",
    changes: [{ gravity: 960 }],
  },
  "body-jump": {
    cause: "The actor root jumps across the cut. Match the previous blocking.",
    changes: [],
  },
};
export function repair(t: Timeline, issue: Finding) {
  const rule = remedies[issue.code],
    { index, c, local, offset } = locate(t.clips, issue.frame);
  if (!rule || c.media || /^V(?!1 ·)\d+ ·/.test(issue.message))
    throw Error("Only supported V1 generated shots can be repaired.");
  const before = inspect(t).flatMap((r) => r.findings);
  if (
    !before.some(
      (f) =>
        f.frame === issue.frame &&
        f.message === issue.message &&
        f.code === issue.code,
    )
  )
    throw Error("Finding changed. Recheck first.");
  const prev = t.clips[index - 1]?.scene;
  const choices: Partial<Scene>[] =
    issue.code === "body-jump" && prev
      ? [{ x: prev.x, y: prev.y }]
      : [...rule.changes];
  if (issue.code === "invalid-relay" && c.scene.ensemble) {
    const ensemble = structuredClone(c.scene.ensemble);
    let free = (c.scene.cue ?? 0) + (c.scene.duration ?? 24) + 4;
    const ordered = ensemble
      .filter((a) => a.receiveAt !== undefined)
      .sort((a, b) => a.receiveAt! - b.receiveAt!);
    for (const a of ordered) {
      a.receiveAt = Math.max(a.receiveAt!, free + (a.airtime ?? 18));
      free = a.receiveAt + 4;
    }
    let end =
      Math.min(c.scene.frames, c.scene.sourceSpan ?? c.scene.frames) - 1;
    for (const a of [...ordered].reverse()) {
      a.receiveAt = Math.min(a.receiveAt!, end);
      end = a.receiveAt - (a.airtime ?? 18) - 4;
    }
    if (
      ordered.length &&
      relayPlan({ ...c.scene, ensemble }).length === ordered.length
    )
      choices.push({ ensemble });
  }
  const signature = (f: Finding) =>
    JSON.stringify([f.code, f.frame, f.message]);
  const known = new Set(before.map(signature));
  let reason = "No candidate passed technical recheck.";
  for (const patch of choices) {
    const next = structuredClone(t),
      clip = next.clips[index];
    try {
      revise(clip, patch, `Agent Repair · ${issue.code} F${issue.frame}`);
    } catch (e) {
      reason = String(e);
      continue;
    }
    const after = inspect(next).flatMap((r) => r.findings);
    if (
      after.some(
        (f) =>
          f.code === issue.code &&
          f.frame >= offset &&
          f.frame < offset + length(c) &&
          !/^V(?!1 ·)\d+ ·/.test(f.message),
      )
    )
      continue;
    if (after.some((f) => !known.has(signature(f)))) {
      reason = "Candidate introduced a new technical finding.";
      continue;
    }
    return {
      cause: rule.cause,
      patch,
      clip,
      index,
      source: sourceAt(c, local),
      frame: issue.frame,
      before: before.length,
      after: after.length,
    };
  }
  throw Error(reason);
}
