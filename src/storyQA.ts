import { length, total, type Timeline } from "./model";
import { analyze } from "./story";
import { currentLines } from "./writing";
import type { Finding, Report } from "./quality";

export function storyQA(t: Timeline): Report {
  const lines = currentLines(t),
    n = total(t.clips),
    findings: Finding[] = [];
  const script = analyze(lines, 150);
  const norm = (s: string) =>
    s.trim().normalize().replace(/\s+/gu, " ").toLowerCase();
  const markers = new Map<string, number[]>();
  function mark(text: string, frame: number) {
    const k = norm(text);
    if (!k) return;
    if (!markers.has(k)) markers.set(k, []);
    markers.get(k)!.push(frame);
  }
  function flag(frame: number, code: string, message: string) {
    findings.push({
      frame: Math.min(n - 1, frame),
      severity: "Review",
      code,
      message,
    });
  }
  let at = 0,
    lastChange = 0,
    previous = "";
  for (const c of t.clips) {
    const s = c.scene;
    mark(s.script, at);
    const composition = c.media
      ? c.id
      : JSON.stringify([
          s.actor,
          s.setting,
          s.action,
          s.prop,
          s.camera,
          s.mood,
          s.x,
          s.zoom,
          s.gait,
          s.interaction,
          s.effect,
        ]);
    if (composition !== previous) lastChange = at;
    previous = composition;
    if (!c.media && at + length(c) - lastChange > 300) {
      flag(
        lastChange + 300,
        "visual-hold",
        "Over ten seconds with the same shot setup. Check for a visible change or reaction.",
      );
      lastChange = at + length(c);
    }
    at += length(c);
  }
  const cues = new Map<string, number[]>();
  for (const a of t.cues ?? []) {
    const k = norm(a.text);
    if (!cues.has(k)) cues.set(k, []);
    cues.get(k)!.push(a.at);
  }
  for (const times of cues.values()) times.sort((a, b) => a - b);
  let matched = 0;
  const used = new Map<string, number>();
  const starts = lines.map((line, i) => {
    const k = norm(line.text),
      j = used.get(k) ?? 0;
    used.set(k, j + 1);
    const f = cues.get(k)?.[j] ?? markers.get(k)?.[j];
    if (f !== undefined) matched++;
    return f ?? Math.round(script.rows[i].start * 30);
  });
  for (const issue of script.issues)
    flag(
      starts[issue.line] ?? 0,
      "script-structure",
      `Line ${issue.line + 1}: ${issue.message}`,
    );
  let hook = -1;
  lines.forEach((line, i) => {
    const f = starts[i],
      text = norm(line.text);
    if (!text) return;
    function warn(code: string, msg: string) {
      flag(f, code, `Line ${i + 1}: ${msg}`);
    }
    if (i && text === norm(lines[i - 1].text))
      warn(
        "repetition",
        "Repeated line. Check whether it earns a second beat.",
      );
    if (line.kind === "Dialogue" && !line.speaker.trim())
      warn("speaker", "Dialogue has no speaker.");
    if (line.hook && hook < 0) {
      hook = f;
      if (f > 90 && script.rows[i].start <= 3)
        warn("late-hook", "Edited hook starts after three seconds.");
    }
    if (line.payoff && hook >= 0 && f <= hook)
      warn("payoff-order", "Edited payoff does not follow the hook.");
    if (f >= n) warn("story-overrun", "Line starts beyond the picture edit.");
    const panels = t.board?.filter((p) => p.line === i + 1);
    if (panels?.length && !panels.some((p) => norm(p.source) === text))
      warn("stale-board", "Storyboard text differs from the current script.");
    if (
      line.payoff &&
      !markers.has(text) &&
      !panels?.some((p) => norm(p.source) === text)
    )
      warn(
        "payoff-coverage",
        "No matching shot script or storyboard panel. Confirm the outcome is shown.",
      );
    const next = starts[i + 1] ?? n;
    if (
      line.kind !== "Action" &&
      next > f &&
      text.split(" ").length >= 5 &&
      (text.split(" ").length * 1800) / (next - f) > 210
    )
      warn(
        "speech-pace",
        "Over 210 words per minute before the next beat. Check readability.",
      );
  });
  return {
    stage: "Story QA",
    summary: `${lines.length} script lines · ${matched} cue or shot matches · remaining timings estimated at 150 wpm · ${script.time.toFixed(1)}s read vs ${(n / 30).toFixed(1)}s picture`,
    findings,
  };
}
