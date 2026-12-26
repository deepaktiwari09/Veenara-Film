import { invoke } from "@tauri-apps/api/core";
import type { Cue, Voice } from "./voices";
export const adapters = ["System", "Drama 3", "Local speech API"] as const;
export type Settings = {
  adapter: (typeof adapters)[number];
  port: number;
  model: string;
  voice: string;
  speed: number;
  job: string;
  seed: number;
};
export function payload(c: Cue, v: Voice | undefined, s: Settings) {
  if (s.adapter === "Drama 3") {
    if (!s.job.trim() || !Number.isSafeInteger(s.seed) || s.seed < 0)
      throw Error("Enter the approved job ID and seed.");
    return {
      prompt: {
        "1": {
          class_type: "OpenCodeDrama3Vulkan",
          inputs: { text: c.text, job_id: s.job.trim(), seed: s.seed },
        },
        "2": { class_type: "PreviewAudio", inputs: { audio: ["1", 0] } },
      },
    };
  }
  return {
    input: c.text,
    language: c.language || v?.language || undefined,
    model: s.model,
    voice: s.voice || (s.adapter === "System" ? "" : v?.name),
    speed: s.speed,
    response_format: "wav",
    instructions: [v?.direction, c.direction].filter(Boolean).join(". "),
  };
}
import { exclusive } from "./engineQueue";
export function synthesize(...args: Parameters<typeof speak>) {
  return exclusive("Speech", () => speak(...args), args[3]);
}
async function speak(
  c: Cue,
  v: Voice | undefined,
  s: Settings,
  signal: AbortSignal,
) {
  const call = (path: string, data?: unknown) =>
    invoke<string>("speech", { port: s.port, path, payload: data ?? null });
  const body = payload(c, v, s);
  if (s.adapter !== "Drama 3")
    return call(s.adapter === "System" ? "system" : "/v1/audio/speech", body);
  const { prompt_id } = JSON.parse(await call("/prompt", body));
  if (!prompt_id) throw Error("No ComfyUI prompt ID");
  const started = Date.now();
  while (Date.now() - started < 900000) {
    await new Promise((r) => setTimeout(r, 1500));
    const item = JSON.parse(await call("/history/" + prompt_id))[prompt_id];
    if (!item) continue;
    signal.throwIfAborted();
    if (item.status?.status_str === "error")
      throw Error("Drama 3 job failed. Check the local job record.");
    const file = item.outputs?.["2"]?.audio?.[0];
    if (!file) throw Error("Missing Drama 3 preview audio");
    return call(
      "/view?" +
        new URLSearchParams({
          filename: file.filename,
          subfolder: file.subfolder ?? "",
          type: file.type ?? "temp",
        }),
    );
  }
  throw Error(
    "Stopped waiting for Drama 3. Check the job before resubmitting.",
  );
}
