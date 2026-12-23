import { EngineSDK } from "./sdk";
import { generate } from "./generate";
import { render } from "./render";
import { importMovie, storeTrack } from "./media";
export const engines = new EngineSDK();
engines.register({
  api: 1,
  id: "studio.shot",
  name: "Local scene generator",
  kind: "generate",
  run: ({ prompt, timeline, assets, selected }) =>
    generate(prompt, timeline, assets, selected),
});
engines.register({
  api: 1,
  id: "studio.mp4",
  name: "Studio MP4",
  kind: "render",
  run: ({ timeline, backend, delivery }, c) =>
    render(
      timeline,
      c.progress,
      c.signal,
      backend,
      false,
      undefined,
      c,
      false,
      delivery,
    ),
});
engines.register({
  api: 1,
  id: "studio.media",
  name: "Local video and audio",
  kind: "media",
  run: async ({ file, at }) =>
    file.type.startsWith("video/")
      ? { kind: "video", ...(await importMovie(file)) }
      : { kind: "audio", track: await storeTrack(file, at) },
});
