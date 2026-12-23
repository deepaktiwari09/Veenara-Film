import { get, set } from "idb-keyval";
import { comedy } from "./engine/comedy";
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
  t: Pick<Runtime, "clips" | "comedy"> & Partial<Pick<Runtime, "tracks">>,
  bytes: Uint8Array<ArrayBuffer>,
) {
  const view = new DataView(bytes.buffer);
  const clips = [...(t.tracks ?? [])].map((a) => ({
    ...a,
    inPoint: 0,
    count: Infinity,
  }));
  let at = 0;
  for (const c of t.clips) {
    if (c.media?.audio)
      clips.push({
        ...c.media,
        at,
        inPoint: c.start,
        count: length(c),
        volume: c.scene.volume,
      });
    at += length(c);
  }
  const cache = new Map<string, AudioBuffer>();
  for (const a of clips) {
    if (!a.volume) continue;
    const buffer = cache.get(a.key) ?? (await decode(await source(a.key)));
    cache.set(a.key, buffer);
    const start = a.inPoint * 1600,
      stop = Math.min(buffer.length, start + a.count * 1600);
    for (let ch = 0; ch < 2; ch++) {
      const x = buffer.getChannelData(
        Math.min(ch, buffer.numberOfChannels - 1),
      );
      let j = 44 + 4 * a.at * 1600 + ch * 2;
      for (let i = start; i < stop && j + 1 < bytes.length; i++, j += 4) {
        const sum = view.getInt16(j, true) + x[i] * 32767 * a.volume;
        view.setInt16(j, Math.min(32767, Math.max(-32768, sum)), true);
      }
    }
  }
  return comedy(bytes, t.comedy ?? []);
}
