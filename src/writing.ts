import { z } from "zod";
import type { Timeline } from "./model";
export const lineSchema = z.strictObject({
  beat: z
    .enum([
      "Unassigned",
      "You",
      "Need",
      "Go",
      "Search",
      "Find",
      "Take",
      "Return",
      "Change",
    ])
    .optional(),
  cause: z.string().max(1500).optional(),
  reveal: z.string().max(1500).optional(),
  hook: z.boolean().optional(),
  payoff: z.boolean().optional(),
  kind: z.enum(["Narration", "Dialogue", "Action"]),
  speaker: z.string(),
  text: z.string(),
  language: z.string(),
  note: z.string(),
});
export const draftSchema = z.strictObject({
  author: z.string(),
  name: z.string(),
  lines: z.array(lineSchema).min(1),
  created: z.string(),
});
export type Line = z.infer<typeof lineSchema>;
export type Draft = z.infer<typeof draftSchema>;
export function formatLines(lines: Line[]) {
  return lines
    .map((l) =>
      l.kind === "Dialogue"
        ? `${l.speaker}: ${l.text}`
        : l.kind === "Action"
          ? `[${l.text}]`
          : l.text,
    )
    .join("\n");
}
export function parseLines(script: string, language = ""): Line[] {
  return script.split(/\r?\n/).map((line) => {
    const dialogue = /^([^:\n]{1,48}): (.*)$/u.exec(line);
    const action = line.startsWith("[") && line.endsWith("]");
    return {
      kind: action ? "Action" : dialogue ? "Dialogue" : "Narration",
      speaker: action ? "" : (dialogue?.[1] ?? ""),
      text: action ? line.slice(1, -1) : (dialogue?.[2] ?? line),
      language,
      note: "",
    };
  });
}
export function currentLines(t: Timeline, language = "") {
  const previous = t.drafts?.at(-1);
  return previous && formatLines(previous.lines) === t.script
    ? structuredClone(previous.lines)
    : parseLines(t.script, language);
}
export function commitDraft(t: Timeline, draft: Draft) {
  const history = (t.drafts ??= []);
  const last = history.at(-1);
  if (t.script && (!last || formatLines(last.lines) !== t.script))
    history.push({
      author: "Timeline",
      name: "Before revision",
      lines: parseLines(t.script),
      created: draft.created,
    });
  history.push(draftSchema.parse(draft));
  t.script = formatLines(draft.lines);
}
