import { invoke } from "@tauri-apps/api/core";
import { z } from "zod";
export const jobSchema = z.object({
  id: z.int().positive(),
  method: z.string(),
  status: z.enum([
    "pending",
    "running",
    "canceling",
    "done",
    "failed",
    "canceled",
  ]),
  progress: z.number(),
  result: z.unknown().optional(),
});
export type AudioJob = z.infer<typeof jobSchema>;
export type Client = (
  name: string,
  args?: Record<string, unknown>,
) => Promise<unknown>;
export const audioCall: Client = (name, args = {}) =>
  invoke("audio_agent", { name, args });
export async function discoverAudio() {
  const info = z
    .object({
      path: z.string(),
      version: z.string(),
      tools: z.array(z.string()),
    })
    .parse(await audioCall("discover"));
  const missing = [
    "get_job_status",
    "cancel_job",
    "library",
    "speech_history",
    "list_voices",
    "voice_save",
    "speech_export",
    "export_audio",
    "generate_speech",
    "generate_sound_effect",
  ].filter((k) => !info.tools.includes("audio." + k));
  if (missing.length)
    throw Error("Missing Audio Agent tools: " + missing.join(", "));
  await audioCall("list_jobs");
  return info;
}
export function serialAudio<T>(work: () => Promise<T>) {
  return typeof navigator !== "undefined" && navigator.locks
    ? navigator.locks.request("studio-audio-agent", work)
    : work();
}
export function runAudio(...args: Parameters<typeof submitAudio>) {
  return serialAudio(() => submitAudio(...args));
}
async function submitAudio(
  name: string,
  args: Record<string, unknown>,
  report: (job: AudioJob) => void,
  client: Client = audioCall,
  listening: () => boolean = () => true,
) {
  if (!listening()) throw Error("Audio request stopped.");
  const { job } = z
    .object({ job: z.int().positive() })
    .parse(await client(name, args));
  report({ id: job, method: "audio." + name, status: "pending", progress: 0 });
  for (;;) {
    if (!listening() && name !== "voice_save")
      throw Error(`Check job #${job} in Audio Agent Studio.`);
    const j = jobSchema.parse(await client("get_job_status", { job, wait: 4 }));
    if (j.id !== job || j.method !== "audio." + name)
      throw Error("Audio Agent returned a different job.");
    report(j);
    if (j.status === "done") return j.result;
    if (j.status === "failed" || j.status === "canceled")
      throw Error(`Job #${job} ${j.status}: ${String(j.result ?? "")}`);
  }
}
export type Kind = "speech" | "effect";
export const voicesSchema = z.array(
  z.object({
    id: z.int().positive(),
    name: z.string(),
    reference: z.boolean(),
  }),
);
export function takeList(kind: Kind, value: unknown) {
  return z
    .array(
      z.object({
        id: z.int().positive(),
        settings: z.object({ prompt: z.string() }).optional(),
        recipe: z.object({ source: z.string() }).optional(),
      }),
    )
    .parse(value)
    .map((v) => ({
      id: v.id,
      name:
        (kind === "speech" ? v.recipe?.source : v.settings?.prompt)?.slice(
          0,
          90,
        ) || `${kind} ${v.id}`,
    }));
}
export async function exportTake(
  kind: Kind,
  take: number,
  report: (job: AudioJob) => void,
  client: Client = audioCall,
  listening?: () => boolean,
) {
  let job = 0;
  await runAudio(
    kind === "speech" ? "speech_export" : "export_audio",
    { id: take },
    (j) => {
      job = j.id;
      report(j);
    },
    client,
    listening,
  );
  return job;
}
export async function audioFile(job: number, name: string) {
  const bytes = await invoke<ArrayBuffer>("audio_result", { job });
  return new File([bytes], name + ".wav", { type: "audio/wav" });
}
