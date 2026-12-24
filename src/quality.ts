import { check, length, total, type Timeline } from "./model";
import { compile } from "./runtimeBridge";
import { characterQA } from "./characterQA";
import { animationQA } from "./animationQA";
import { storyQA } from "./storyQA";
import { stagingQA } from "./stagingQA";
import { spaceQA } from "./spaceQA";
import { sourceAt } from "./engine/remap";
export type Finding = {
  frame: number;
  message: string;
  severity: "Review" | "Error";
  code: string;
};
export type Report = { stage: string; summary: string; findings: Finding[] };
export function finding(
  frame: number,
  message: string,
  code: string,
  severity: Finding["severity"] = "Review",
): Finding {
  return { frame, message, code, severity };
}
export function inspect(t: Timeline) {
  const n = total(t.clips);
  const reports: Report[] = [];
  const schema: Finding[] = [];
  try {
    compile(t);
  } catch (e) {
    schema.push(finding(0, String(e), "runtime", "Error"));
  }
  reports.push({
    stage: "Runtime",
    summary: `${n} frames · ${t.ratio} · 30 fps`,
    findings: schema,
  });
  const cuts = check(t).map((a) => finding(a.frame, a.message, "preflight"));
  const text: Finding[] = [],
    notes: Finding[] = [],
    audio: Finding[] = [];
  let at = 0;
  for (const [i, c] of t.clips.entries()) {
    const next = t.clips[i + 1];
    if (
      !c.media &&
      c.scene.transition &&
      c.scene.transition !== "Cut" &&
      (!next || next.media)
    )
      cuts.push(
        finding(
          at + length(c) - 1,
          "Outgoing transition has no compatible next shot",
          "orphan-transition",
        ),
      );
    if (c.keys?.some((k) => k.at >= c.scene.frames))
      cuts.push(
        finding(at, "Transform keys extend beyond source", "key-range"),
      );
    for (const f of c.feedback ?? [])
      if (!f.resolved) {
        let best = 0,
          d = Infinity;
        for (let j = 0; j < length(c); j++) {
          const diff = Math.abs(sourceAt(c, c.start + j) - f.frame);
          if (diff < d) {
            best = j;
            d = diff;
          }
        }
        notes.push(
          finding(at + best, `${f.target}: ${f.comment}`, "unresolved"),
        );
      }
    at += length(c);
  }
  for (const lane of t.video ?? [])
    for (const a of lane.items)
      if (a.at + length(a.shot) > n)
        cuts.push(
          finding(
            Math.min(a.at, n - 1),
            `${lane.name} extends past V1`,
            "lane-overrun",
          ),
        );
  for (const a of t.tracks ?? [])
    if (a.at >= n)
      audio.push(
        finding(
          n - 1,
          `${a.name} starts after the last frame`,
          "late-track",
          "Error",
        ),
      );
  for (const c of t.cues ?? [])
    if (!t.tracks?.some((a) => a.cueId === c.id))
      audio.push(
        finding(
          Math.min(c.at, n - 1),
          `${c.role} has no linked recording`,
          "unrecorded",
        ),
      );
  let end = 0;
  for (const l of [...(t.captions?.lines ?? [])].sort((a, b) => a.at - b.at)) {
    if (l.at < end)
      text.push(
        finding(l.at, "Caption overlaps an earlier line", "caption-overlap"),
      );
    if (l.end > n)
      text.push(
        finding(n - 1, "Caption exceeds sequence duration", "caption-overrun"),
      );
    if (!l.text.trim())
      text.push(finding(l.at, "Empty caption", "empty-caption"));
    end = Math.max(end, l.end);
  }
  reports.push(
    {
      stage: "Picture edit",
      summary: `${t.clips.length} shots · ${(t.video?.length ?? 0) + 1} lanes`,
      findings: cuts,
    },
    {
      stage: "Text",
      summary: `${t.captions?.lines.length ?? 0} caption lines`,
      findings: text,
    },
    {
      stage: "Sound edit",
      summary: `${t.tracks?.length ?? 0} tracks · ${t.cues?.length ?? 0} cues`,
      findings: audio,
    },
    {
      stage: "Creator review",
      summary: "Unresolved feedback on this edit",
      findings: notes,
    },
  );
  reports.push(characterQA(t));
  reports.push(animationQA(t));
  reports.push(storyQA(t));
  reports.push(stagingQA(t));
  if (t.clips.some((c) => c.scene.space)) reports.push(spaceQA(t));
  return reports;
}
export async function inspectSources(
  t: Timeline,
  load: (key: string) => Promise<Blob>,
): Promise<Report> {
  const files = new Map<string, { name: string; at: number }>();
  let at = 0;
  for (const c of t.clips) {
    if (c.media) files.set(c.media.key, { name: c.media.name, at });
    at += length(c);
  }
  for (const a of t.tracks ?? []) files.set(a.key, a);
  for (const lane of t.video ?? [])
    for (const a of lane.items)
      if (a.shot.media)
        files.set(a.shot.media.key, { name: a.shot.media.name, at: a.at });
  const findings: Finding[] = [];
  for (const [key, a] of files) {
    try {
      if (!(await load(key)).size) throw Error("Empty source");
    } catch {
      findings.push(
        finding(
          a.at,
          `${a.name} is missing or empty`,
          "missing-source",
          "Error",
        ),
      );
    }
  }
  return {
    stage: "Local media",
    summary: `${files.size} distinct sources checked for presence and size`,
    findings,
  };
}
