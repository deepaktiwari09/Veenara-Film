import test from "node:test";
import assert from "node:assert/strict";
import { peaks, gainAt } from "../src/engine/automation";
test("Stereo transients survive peak reduction; fades multiply interpolated sample gain", () => {
  const x = new Float32Array(3201);
  x[1600] = -0.75;
  assert.deepEqual([...peaks([new Float32Array(x.length), x])], [0, 0.75, 0]);
  const env = {
    fadeIn: 2,
    fadeOut: 1,
    keys: [
      { frame: 0, gain: 0.5 },
      { frame: 2, gain: 1.5 },
    ],
  };
  assert.equal(gainAt(env, 1600, 8000), 0.5);
  assert.equal(gainAt(env, 3200, 8000), 1.5);
  assert.equal(gainAt(env, 7999, 8000), 0);
});
