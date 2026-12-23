import test from "node:test";
import assert from "node:assert/strict";
import { EngineSDK, context, type Adapter } from "../src/sdk";
import { project } from "../src/model";
test("SDK validates manifests, isolates edits and enforces cancellation and output contracts", async () => {
  const sdk = new EngineSDK(),
    timeline = project("Demo").timelines[0];
  const adapter: Adapter<"generate"> = {
    api: 1,
    id: "test.shot",
    name: "Test",
    kind: "generate",
    run: ({ timeline }) => {
      const shot = timeline.clips[0];
      shot.end = -1;
      return { shot, used: [] };
    },
  };
  const unregister = sdk.register(adapter);
  assert.throws(() => sdk.register(adapter));
  const req = { timeline, prompt: "Shot", assets: [], selected: [] };
  await assert.rejects(sdk.execute("generate", adapter.id, req), /range/);
  assert.ok(timeline.clips[0].end > 0);
  await assert.rejects(
    sdk.execute("generate", adapter.id, req, context(AbortSignal.abort())),
    /abort/i,
  );
  unregister();
  await assert.rejects(sdk.execute("generate", adapter.id, req), /Unavailable/);
});
