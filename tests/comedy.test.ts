import test from "node:test";
import assert from "node:assert/strict";
import { comedy, type Gag } from "../src/engine/comedy";
import { wave } from "../src/engine/sound";
import { compile, importScene } from "../src/runtimeBridge";
import { project } from "../src/model";
test("Silence wins over overlapping crowd cues and runtime imports retain timing", async () => {
  const t = project("Laugh").timelines[0];
  const cue: Gag = { kind: "Laugh", at: 1, frames: 10, gain: 0.9, crowd: 5 };
  t.comedy = [{ ...cue, kind: "Silence", at: 3, frames: 2 }, cue];
  const restored = await importScene(compile(t), async () => {});
  assert.deepEqual(restored.timelines[0].comedy, t.comedy);
  const x = comedy(wave(16000), t.comedy).slice(44);
  assert.ok(!x.slice(0, 6400).some(Boolean));
  assert.ok(x.slice(6400, 19200).some(Boolean));
  assert.ok(!x.slice(19200, 32000).some(Boolean));
  assert.ok(x.slice(32000).some(Boolean));
});
