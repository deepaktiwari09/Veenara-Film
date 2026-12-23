import { z } from "zod";
import { envelope } from "./engine/expression";
import type { Scene } from "./model";
const events = z.array(
  z.object({ text: z.string(), ms: z.number().nonnegative() }),
);
export const alignment = z.object({ words: events, phones: events });
export type Alignment = z.infer<typeof alignment>;
export function align(
  channels: Float32Array[],
  text: string,
  markers?: Alignment,
) {
  const length = Math.min(18000, Math.ceil(channels[0].length / 1600));
  const energy = envelope(channels, 0, length);
  const active = Array.from(energy, (v, i) => (v === "0" ? -1 : i)).filter(
    (i) => i >= 0,
  );
  if (!active.length) throw Error("No audible speech found");
  const tokens = text.trim().split(/\s+/u).filter(Boolean);
  const units = tokens.reduce((n, w) => n + w.length, 0);
  let cursor = 0;
  const words = markers?.words.length
    ? markers.words
    : tokens.map((text) => {
        const at = active[Math.floor((cursor / units) * active.length)];
        cursor += text.length;
        return { text, ms: (at * 1000) / 30 };
      });
  const phones = markers?.phones.length
    ? markers.phones
    : words.flatMap((w, i) => {
        const stop = words[i + 1]?.ms ?? ((active.at(-1)! + 1) * 1000) / 30;
        const chars =
          w.text.toLowerCase().match(/ch|sh|th|oo|ee|[\p{L}\p{M}]/gu) ?? [];
        return chars.map((text, j) => ({
          text,
          ms: w.ms + (Math.max(0, stop - w.ms) * j) / chars.length,
        }));
      });
  return { energy, words, phones };
}
export function syncSpeech(
  data: ReturnType<typeof align>,
  offset: number,
  frames: number,
  mood: Scene["mood"],
) {
  let lipFrames = "",
    speechEnergy = "",
    cursor = 0;
  for (let f = 0; f < frames; f++) {
    const at = f + offset;
    while (
      cursor < data.phones.length &&
      data.phones[cursor].ms <= ((at + 0.5) * 1000) / 30
    )
      cursor++;
    const level = data.energy[at] ?? "0";
    const symbol = data.phones[cursor - 1]?.text ?? "";
    const factor = /^[bmpपबम]$/iu.test(symbol)
      ? 0.04
      : /[aeiouɑæʌəɛɪɔʊािीुूेैोौ]/iu.test(symbol)
        ? 1
        : 0.52;
    lipFrames += Math.round(parseInt(level, 16) * factor).toString(16);
    speechEnergy += level;
  }
  return {
    lipMode: "Audio" as const,
    lipFrames,
    speechEnergy,
    speechMood: mood,
  };
}
