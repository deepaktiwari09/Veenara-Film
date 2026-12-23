import { z } from "zod";
import { id, type Timeline } from "./model";
import { currentLines } from "./writing";
export const voiceSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  language: z.string(),
  direction: z.string(),
  roles: z.array(z.string()),
  sample: z.object({ key: z.uuid(), name: z.string() }).optional(),
});
export const cueSchema = z.strictObject({
  id: z.uuid(),
  role: z.string(),
  language: z.string(),
  text: z.string(),
  at: z.int().min(0).max(17999),
  voice: z.uuid().optional(),
  direction: z.string(),
});
export type Voice = z.infer<typeof voiceSchema>;
export type Cue = z.infer<typeof cueSchema>;
export function scriptCues(t: Timeline) {
  let at = 0;
  return currentLines(t).flatMap((l): Cue[] => {
    if (!l.text.trim()) return [];
    if (l.kind === "Action") {
      at += 45;
      return [];
    }
    const cue = {
      id: id(),
      role: l.kind === "Dialogue" ? l.speaker : "Narrator",
      text: l.text,
      language: l.language,
      at: Math.min(at, 17999),
      direction: "",
    };
    at += Math.max(30, l.text.trim().split(/\s+/u).length * 12);
    return [cue];
  });
}
export function castVoice(voices: Voice[], role: string, voice: string) {
  return voices.map((v) => ({
    ...v,
    roles: [
      ...v.roles.filter((r) => r !== role),
      ...(v.id === voice ? [role] : []),
    ],
  }));
}
export function resolveVoice(voices: Voice[], cue: Cue) {
  return voices.find((v) =>
    cue.voice ? v.id === cue.voice : v.roles.includes(cue.role),
  );
}
