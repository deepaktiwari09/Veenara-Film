import { z } from "zod";
export const delivery = z.strictObject({
  codec: z.enum(["h264", "hevc", "vp9"]),
  video: z.int().min(250).max(150000),
  audio: z.int().min(64).max(320),
});
export type Delivery = z.infer<typeof delivery>;
export const presets: Record<string, Delivery> = {
  "Web HD": { codec: "h264", video: 8000, audio: 192 },
  "High quality": { codec: "hevc", video: 24000, audio: 256 },
  "Open web": { codec: "vp9", video: 5000, audio: 160 },
};
