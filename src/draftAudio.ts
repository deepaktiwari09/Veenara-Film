import { z } from "zod";
import { audioCall, audioFile, jobSchema, voicesSchema } from "./audioClient";
import { audioBinding } from "./audioBindings";
import { align, syncSpeech } from "./align";
import { decode, storeTrack } from "./media";
import { id, total, type Project } from "./model";
import { finishBuild } from "./projectBuild";

export const studioAudio = {
  call: audioCall,
  file: audioFile,
  decode,
  store: storeTrack,
  encode: (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    }),
};

const positive = z.int().positive();
const ticket = z.object({ job: positive });
const take = z.object({ take: positive });
const profile = z.object({ voice: positive });
const active = z.array(z.object({ status: z.string() }));

// Called under the shared Audio Agent lock. Persist the ticket before waiting:
// a paused or restarted dashboard must follow the same job, even during export.
export async function recordTask(
  source: Project,
  checkpoint: (p: Project) => Promise<void>,
  stopped: () => boolean,
  io = studioAudio,
): Promise<Project> {
  const p = structuredClone(source),
    b = p.build!,
    r = b.recording!,
    task = r.tasks[r.cursor];
  const t = p.timelines[0],
    clip = t.clips[task.shot];
  const reference = task.kind === "Reference",
    speech = !!task.speaker;
  const narrator = task.kind === "Narration" || task.speaker === "Narrator";
  const actor = p.assets.find(
    (a) => a.kind === "Character" && a.name === task.speaker,
  );
  if (speech && !narrator && !actor)
    throw Error("Missing character: " + task.speaker);
  const voice = narrator ? p.narratorVoice : actor?.audioVoice;
  const label =
    `${task.speaker} · ${b.id.slice(0, 8)} · ${p.name.slice(0, 15)}`.trim();
  const language = b.outline!.language ?? "Auto";
  const check = () => {
    if (stopped()) throw Error("Audio paused");
  };
  const job = async (method: string, args: Record<string, unknown> = {}) => {
    check();
    if (!r.job) {
      if (
        active
          .parse(await io.call("list_jobs"))
          .some((j) => ["pending", "running", "canceling"].includes(j.status))
      )
        throw Error(
          "Audio Agent Studio is busy. Retry after its current job finishes.",
        );
      check();
      r.job = ticket.parse(await io.call(method, args)).job;
      r.method = method;
      await checkpoint(p);
    }
    if (r.method !== method) throw Error("Audio checkpoint method mismatch.");
    for (;;) {
      check();
      const result = jobSchema.parse(
        await io.call("get_job_status", { job: r.job, wait: 4 }),
      );
      if (result.id !== r.job || result.method !== "audio." + method)
        throw Error("Audio Agent job mismatch.");
      if (["pending", "running", "canceling"].includes(result.status)) {
        const pending = result.status === "pending";
        if (!!r.pending !== pending) {
          r.pending = pending;
          await checkpoint(p);
        }
        continue;
      }
      delete r.job;
      delete r.method;
      delete r.pending;
      if (result.status !== "done") {
        await checkpoint(p);
        throw Error(
          `Audio job #${result.id} ${result.status}: ${String(result.result ?? "")}`,
        );
      }
      return result;
    }
  };
  const verify = async (n: number | undefined) => {
    const list = await job("list_voices");
    await checkpoint(p);
    if (
      !n ||
      !voicesSchema
        .parse(list.result)
        .some((v) => v.id === n && v.reference && v.name === label)
    )
      throw Error(
        `Missing or changed Voice Lab reference for ${task.speaker}. Restore it before retrying.`,
      );
  };
  check();
  if (!r.take) {
    if (speech && !reference && r.method !== "narrate") await verify(voice);
    const result = speech
      ? await job("narrate", {
          seed: task.seed,
          script: {
            source: task.text,
            language,
            speed: 1,
            ...(reference ? {} : { voice }),
          },
        })
      : await job("generate_sound_effect", {
          prompt: task.text,
          seconds: Math.min(30, Math.ceil((clip.end - task.offset) / 30)),
        });
    r.take = take.parse(result.result).take;
    await checkpoint(p);
  }
  if (!r.exported) {
    r.exported = (
      await job(speech ? "speech_export" : "export_audio", { id: r.take })
    ).id;
    await checkpoint(p);
  }
  check();
  const file = await io.file(
    r.exported,
    `${task.speaker ?? task.kind} · ${task.shot + 1} · ${r.take}`,
  );
  const buffer = await io.decode(file);
  if (buffer.sampleRate !== 48000 || !buffer.length)
    throw Error("Invalid recording");
  const frames = Math.ceil(buffer.length / 1600);
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i),
  );
  if (reference) {
    if (buffer.duration < 3 || buffer.duration > 20) {
      delete r.take;
      delete r.exported;
      for (const item of r.tasks)
        if (item.speaker === task.speaker) item.seed = (item.seed ?? 1) + 101;
      await checkpoint(p);
      throw Error(
        `Reference for ${task.speaker} must be 3–20 seconds. Check the audition in Audio Agent Studio.`,
      );
    }
    align(channels, task.text);
    if (!r.profile) {
      const result = await job("voice_save", {
        name: label,
        transcript: task.text,
        data: await io.encode(file),
        authorization:
          "Original synthetic voice generated by Audio Agent Studio for this Live Draft.",
      });
      r.profile = profile.parse(result.result).voice;
      await checkpoint(p);
    }
    const n = r.profile;
    await verify(n);
    if (narrator) p.narratorVoice = n;
    else actor!.audioVoice = n;
  } else {
    if (speech) {
      const data = align(channels, task.text);
      if (total(t.clips) + Math.max(0, frames - clip.end) > 18000)
        throw Error(
          `Shot ${task.shot + 1} speech exceeds the ten-minute timeline. Keep draft and shorten the line.`,
        );
      clip.scene.frames = clip.end = Math.max(clip.end, frames);
      if (!narrator)
        Object.assign(
          clip.scene,
          syncSpeech(data, 0, clip.end, clip.scene.mood),
        );
      (t.cues ??= []).push({
        id: id(),
        at: total(t.clips.slice(0, task.shot)),
        text: task.text,
        role: task.speaker!,
        language,
        direction: "",
      });
    }
    check();
    const stored = await io.store(file, 0);
    const ambient = task.kind === "Ambience";
    (clip.audioBindings ??= []).push(
      audioBinding.parse({
        key: stored.key,
        name: stored.name,
        role: task.kind,
        trigger: "Start",
        offset: task.offset,
        loop: ambient,
        frames: ambient ? clip.end : frames,
        volume: speech ? 0.9 : ambient ? 0.16 : 0.38,
        take: r.take,
        ...(speech ? { speaker: task.speaker, line: task.text, voice } : {}),
      }),
    );
    t.master ??= { duck: 7, threshold: -15, ratio: 3, target: -15 };
  }
  b.recording = { tasks: r.tasks, cursor: r.cursor + 1 };
  b.status = "queued";
  if (b.recording.cursor < r.tasks.length) return p;
  p.chat.push(
    `Audio Agent Studio · ${t.clips.reduce((n, c) => n + (c.audioBindings?.length ?? 0), 0)} editable recordings · ${total(t.clips)} frames. Review timing and mix.`,
  );
  return finishBuild(p);
}
