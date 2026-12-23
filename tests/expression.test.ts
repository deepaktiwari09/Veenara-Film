import { test } from "node:test";
import assert from "node:assert/strict";
import { envelope, faceAt } from "../src/engine/expression";
import { defaults } from "../src/model";
test("Stereo voice energy respects clip trim, track delay and trailing silence", () => {
  const channel = new Float32Array(3 * 1600);
  channel.fill(0.8, 1600, 3200);
  assert.equal(
    envelope([new Float32Array(channel.length), channel], -1, 6),
    "00f000",
  );
  const lipFrames = envelope([channel], 1, 3);
  assert.equal(lipFrames, "f00");
  assert.equal(
    faceAt({ ...defaults, lipFrames, lipMode: "Audio" }, 0).mouth,
    1,
  );
});
test("Script articulation, gaze and blinking are deterministic", () => {
  const s = {
    ...defaults,
    script: "a p",
    frames: 3,
    gazeX: -1,
    lipMode: "Script" as const,
  };
  assert.deepEqual(
    [0, 1, 2].map((f) => faceAt(s, f).mouth),
    [1, 0, 0.05],
  );
  assert.equal(faceAt(s, 0).x, -2);
  assert.equal(faceAt(defaults, 99).blink, true);
  assert.equal(faceAt({ ...defaults, blinkPeriod: 0 }, 99).blink, false);
});
