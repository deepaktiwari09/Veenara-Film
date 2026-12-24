import { get, set } from "idb-keyval";
import { resolveBinding } from "./audioBindings";
import { gainAt } from "./engine/automation";
import { comedy } from "./engine/comedy";
import { channel, finishMix, flat } from "./engine/master";
import { wave } from "./engine/sound";
import { retime } from "./engine/remap";
import { id, Media, length } from "./model";
import type { Runtime } from "./engine/runtime";
export async function decode(file: Blob) {
  const context = new OfflineAudioContext(2, 1, 48000);
  return context.decodeAudioData(await file.arrayBuffer());
}
export async function storeTrack(file: File, at: number) {
  await decode(file);
  const key = id();
  await set(key, file);
  return { name: file.name, at, volume: 0.7, key };
}
export async function source(key: string) {
  const file = await get<Blob>(key);
  if (!file) throw Error("Missing local media " + key);
  return file;
}
function ready(video: HTMLVideoElement, event: string) {
  return new Promise<void>((resolve, reject) => {
    const done = (e: Event) => {
      video.removeEventListener(event, done);
      video.removeEventListener("error", done);
      e.type === "error"
        ? reject(Error("Unsupported video format"))
        : resolve();
    };
    video.addEventListener(event, done);
    video.addEventListener("error", done);
  });
}
async function open(file: Blob) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = URL.createObjectURL(file);
  try {
    await ready(video, "loadeddata");
    return video;
  } catch (e) {
    URL.revokeObjectURL(video.src);
    throw e;
  }
}
export async function importMovie(file: File) {
  const video = await open(file);
  try {
    const frames = Math.round(video.duration * 30);
    if (!Number.isFinite(frames) || frames < 1 || frames > 18000)
      throw Error("Choose a clip between one frame and ten minutes");
    const canvas = document.createElement("canvas");
    canvas.width = 224;
    canvas.height = 126;
    fit(canvas, video);
    const audio = await decode(file).then(
      () => true,
      () => false,
    );
    const media: Media = {
      key: id(),
      name: file.name,
      thumb: canvas.toDataURL("image/jpeg"),
      audio,
    };
    await set(media.key, file);
    return { media, frames };
  } finally {
    URL.revokeObjectURL(video.src);
  }
}
function fit(canvas: HTMLCanvasElement, v: HTMLVideoElement) {
  const c = canvas.getContext("2d")!,
    w = canvas.width,
    h = canvas.height;
  const k = Math.min(w / v.videoWidth, h / v.videoHeight);
  c.resetTransform();
  c.globalAlpha = 1;
  c.fillStyle = "black";
  c.fillRect(0, 0, w, h);
  c.drawImage(
    v,
    (w - v.videoWidth * k) / 2,
    (h - v.videoHeight * k) / 2,
    v.videoWidth * k,
    v.videoHeight * k,
  );
}
export class Reader {
  private video?: HTMLVideoElement;
  private key = "";
  close() {
    if (this.video) URL.revokeObjectURL(this.video.src);
    this.video = undefined;
    this.key = "";
  }
  async frame(canvas: HTMLCanvasElement, key: string, f: number) {
    if (key !== this.key) {
      this.close();
      this.video = await open(await source(key));
      this.key = key;
    }
    const v = this.video!;
    const seek = ready(v, "seeked");
    v.currentTime = Math.min((f + 0.4) / 30, v.duration - 0.001);
    await seek;
    fit(canvas, v);
  }
}
export async function mix(
  t: Pick<Runtime, "clips" | "comedy" | "master" | "video"> &
    Partial<Pick<Runtime, "tracks">>,
  bytes: Uint8Array<ArrayBuffer>,
  meter?: (stats: { lufs: number; peak: number }) => void,
  stem?: (index: number, data: Uint8Array<ArrayBuffer>) => Promise<void>,
  inspect?: (index: number, frame: number, value: number) => void,
) {
  const view = new DataView(bytes.buffer);
  const pcm = new Int16Array(bytes.buffer, 44);
  const bed = t.master ? Float32Array.from(pcm, (x) => x / 32768) : null;
  const voices = bed ? new Float32Array(bed.length) : null;
  if (stem) await stem(0, bytes);
  const clips = [...(t.tracks ?? [])].map((a) => ({
    ...a,
    inPoint: 0,
    count: Infinity,
    loop: undefined as boolean | undefined,
    mapped: undefined as Runtime["clips"][number] | undefined,
  }));
  let at = 0;
  for (const c of t.clips) {
    for (const a of c.audioBindings ?? []) {
      const position = resolveBinding(c, a);
      if (position)
        clips.push({
          ...a,
          ...position,
          at: at + position.at,
          mapped: undefined,
          strip: {
            ...flat,
            voice: a.role === "Dialogue" || a.role === "Narration",
          },
        });
    }
    if (c.media?.audio)
      clips.push({
        ...c.media,
        loop: false,
        at,
        inPoint: c.start,
        mapped: c.timeMap ? c : undefined,
        count: length(c),
        volume: c.scene.volume,
      });
    at += length(c);
  }
  for (const lane of t.video ?? [])
    if (!lane.mute)
      for (const { shot, at } of lane.items) {
        if (shot.media?.audio)
          clips.push({
            ...shot.media,
            loop: false,
            at,
            inPoint: shot.start,
            mapped: shot.timeMap ? shot : undefined,
            count: length(shot),
            volume: shot.scene.volume,
          });
      }
  const cache = new Map<string, AudioBuffer>();
  for (const [index, a] of clips.entries()) {
    if (!a.volume) continue;
    const buffer = cache.get(a.key) ?? (await decode(await source(a.key)));
    cache.set(a.key, buffer);
    const start = a.mapped || a.loop ? 0 : a.inPoint * 1600,
      stop =
        a.mapped || a.loop
          ? a.count * 1600
          : Math.min(buffer.length, start + a.count * 1600);
    const file = stem ? wave(pcm.length / 2) : null;
    const samples = file ? new Int16Array(file.buffer, 44) : null;
    for (let ch = 0; ch < 2; ch++) {
      const raw = buffer.getChannelData(
        Math.min(ch, buffer.numberOfChannels - 1),
      );
      let x = a.mapped
        ? retime(raw, a.mapped, a.mapped.start, a.mapped.end)
        : raw;
      if (a.loop) {
        x = new Float32Array(stop);
        let at = 0,
          from = (a.inPoint * 1600) % raw.length;
        while (at < stop) {
          const n = Math.min(raw.length - from, stop - at);
          x.set(raw.subarray(from, from + n), at);
          at += n;
          from = 0;
        }
      }
      let j = 44 + 4 * a.at * 1600 + ch * 2;
      const process = channel(x.subarray(start, stop), a.strip ?? flat, ch);
      for (let i = start; i < stop && j + 1 < bytes.length; i++, j += 4) {
        const gain =
          a.volume *
          (a.automation ? gainAt(a.automation, i - start, stop - start) : 1);
        if (bed && voices) {
          const value = process(i - start) * gain,
            k = (j - 44) / 2;
          const bus = a.strip?.voice ? voices : bed;
          bus[k] += value;
          inspect?.(index, Math.floor(k / 3200), value);
          if (samples)
            samples[k] = Math.max(-32768, Math.min(32767, value * 32767));
          continue;
        }
        const sum = view.getInt16(j, true) + x[i] * 32767 * gain;
        inspect?.(index, Math.floor((j - 44) / 12800), x[i] * gain);
        view.setInt16(j, Math.min(32767, Math.max(-32768, sum)), true);
      }
    }
    if (file && stem) await stem(index + 1, file);
  }
  if (bed && voices && t.master) {
    if (t.comedy?.length) {
      const fx = comedy(wave(pcm.length / 2), t.comedy),
        data = new Int16Array(fx.buffer, 44);
      if (stem) await stem(clips.length + 1, fx);
      for (let i = 0; i < data.length; i++) bed[i] += data[i] / 32768;
      for (const e of t.comedy)
        if (e.kind === "Silence") {
          for (const bus of [bed, voices])
            bus.fill(0, e.at * 3200, (e.at + e.frames) * 3200);
        }
    }
    const stats = finishMix(bed, voices, t.master);
    meter?.(stats);
    for (let i = 0; i < pcm.length; i++) pcm[i] = bed[i] * 32767;
    return bytes;
  }
  return comedy(bytes, t.comedy ?? []);
}
