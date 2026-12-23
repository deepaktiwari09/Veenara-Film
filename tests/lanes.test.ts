import test from "node:test";
import assert from "node:assert/strict";
import { layers, videoLane } from "../src/engine/runtime";
import { project } from "../src/model";
import { compile, importScene } from "../src/runtimeBridge";
test("Multitrack trims map to source frames in stacking order and reject lane collisions", async () => {
  const t = project("Stack").timelines[0];
  const item = {
    shot: { scene: t.clips[0].scene, start: 8, end: 20 },
    opacity: 0.5,
    at: 20,
  };
  const lane = {
    name: "V2",
    locked: false,
    hidden: false,
    mute: true,
    items: [item],
  };
  t.video = [lane, { ...lane, hidden: true }, lane];
  const restored = (await importScene(compile(t), async () => {})).timelines[0];
  assert.deepEqual(
    layers(restored.video, 31).map((a) => [a.i, a.local]),
    [
      [0, 19],
      [2, 19],
    ],
  );
  assert.deepEqual(layers(restored.video, 32), []);
  assert.equal(
    videoLane.safeParse({ ...lane, items: [item, item] }).success,
    false,
  );
});
