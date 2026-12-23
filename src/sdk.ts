import { z } from "zod";
import {
  schema,
  type Timeline,
  type Asset,
  type Clip,
  type Track,
  type Media,
} from "./model";
import type { Backend } from "./skia";
import type { Control } from "./renderQueue";
export type Requests = {
  generate: {
    prompt: string;
    timeline: Timeline;
    assets: Asset[];
    selected: Asset[];
  };
  render: {
    timeline: Timeline;
    backend: Backend;
    delivery?: import("./delivery").Delivery;
  };
  media: { file: File; at: number };
};
export type Results = {
  generate: { shot: Clip; used: Asset[] };
  render: string;
  media:
    | { kind: "video"; media: Media; frames: number }
    | { kind: "audio"; track: Track };
};
export type Kind = keyof Requests;
export type Adapter<K extends Kind> = {
  api: 1;
  id: string;
  kind: K;
  name: string;
  run: (
    request: Requests[K],
    control: Control,
  ) => Results[K] | Promise<Results[K]>;
};
export const context = (signal = new AbortController().signal): Control => ({
  signal,
  progress: () => {},
  checkpoint: async () => signal.throwIfAborted(),
  encoding: () => {},
});
const manifest = z.object({
  api: z.literal(1),
  id: z.string().regex(/^[a-z][a-z0-9.-]{1,79}$/),
  name: z.string().trim().min(1),
  kind: z.enum(["generate", "render", "media"]),
});
export class EngineSDK {
  private adapters = new Map<string, Adapter<Kind>>();
  register<K extends Kind>(adapter: Adapter<K>) {
    const info = manifest.parse(adapter);
    if (this.adapters.has(info.id) || typeof adapter.run !== "function")
      throw Error("Duplicate or invalid adapter");
    this.adapters.set(info.id, {
      ...info,
      run: (request, control) => adapter.run(request as Requests[K], control),
    });
    return () => this.adapters.delete(info.id);
  }
  list() {
    return Array.from(this.adapters.values(), (a) => manifest.parse(a));
  }
  async execute<K extends Kind>(
    kind: K,
    id: string,
    request: Requests[K],
    control = context(),
  ): Promise<Results[K]> {
    const adapter = this.adapters.get(id);
    if (!adapter || adapter.kind !== kind)
      throw Error(`Unavailable ${kind} adapter: ${id}`);
    await control.checkpoint();
    control.signal.throwIfAborted();
    const result = await adapter.run(structuredClone(request), control);
    control.signal.throwIfAborted();
    if (kind === "generate") {
      const { shot, used } = result as Results["generate"];
      schema.parse(shot.scene);
      if (
        !Array.isArray(used) ||
        !Number.isInteger(shot.start) ||
        !Number.isInteger(shot.end) ||
        shot.start < 0 ||
        shot.end <= shot.start ||
        shot.end > shot.scene.frames
      )
        throw Error("Invalid generated range");
    } else if (kind === "render") z.string().trim().min(1).parse(result);
    else
      z.discriminatedUnion("kind", [
        z.object({
          kind: z.literal("video"),
          frames: z.int().positive().max(18000),
          media: z.object({
            key: z.uuid(),
            name: z.string(),
            thumb: z.string(),
            audio: z.boolean(),
          }),
        }),
        z.object({
          kind: z.literal("audio"),
          track: z.object({
            key: z.uuid(),
            name: z.string(),
            at: z.int().nonnegative(),
            volume: z.number().min(0).max(1),
          }),
        }),
      ]).parse(result);
    return result as Results[K];
  }
}
