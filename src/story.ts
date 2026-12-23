import { lineSchema, type Line } from "./writing";
export const questions = [
  "What changes here?",
  "Who is in their ordinary world?",
  "What do they want?",
  "What choice crosses the threshold?",
  "What obstacle forces adaptation?",
  "What do they get?",
  "What does it cost?",
  "What brings them back?",
  "What is different now?",
];
export function analyze(lines: Line[], wpm: number) {
  const phases = lineSchema.shape.beat.unwrap().options;
  const seen = new Set<number>(),
    issues: { line: number; message: string }[] = [];
  let time = 0,
    lastReveal = 0,
    hook = -1,
    payoff = -1,
    highest = 0;
  const rows = lines.map((l, i) => {
    const start = time,
      phase = phases.indexOf(l.beat ?? "Unassigned");
    const warn = (message: string) => issues.push({ line: i, message });
    if (!l.text.trim()) return { start, end: time };
    const words = l.text.trim().split(/\s+/u).length;
    time += l.kind === "Action" ? 1.5 : Math.max(0.5, (60 * words) / wpm);
    if (l.hook && hook < 0) hook = i;
    if (l.payoff) payoff = i;
    if (phase > 0) {
      if (phase < highest)
        warn("Story Circle moves backward. Check the intended order.");
      if (highest && phase !== highest && !l.cause?.trim())
        warn("Explain how the previous decision causes this beat.");
      seen.add(phase);
      highest = Math.max(highest, phase);
    }
    if (time - lastReveal > 10) {
      warn(
        "Over 10 seconds since a visual change. Add a reveal or shorten this stretch.",
      );
      lastReveal = time;
    }
    if (l.reveal?.trim() || l.kind === "Action") lastReveal = time;
    if (time - start > 8 && l.kind !== "Action")
      warn("Long spoken line. Consider splitting for a reaction.");
    if (l.payoff && !l.reveal?.trim() && l.kind !== "Action")
      warn("Show the payoff on screen.");
    return { start, end: time };
  });
  if (hook < 0) issues.push({ line: 0, message: "Mark the opening hook." });
  else if (rows[hook].start > 3)
    issues.push({ line: hook, message: "Hook starts after three seconds." });
  if (payoff < 0 || payoff <= hook)
    issues.push({
      line: Math.max(0, lines.length - 1),
      message: "Identify a payoff after the hook.",
    });
  return {
    time,
    issues,
    rows,
    missing: phases.filter((_, i) => i > 0 && !seen.has(i)),
  };
}
