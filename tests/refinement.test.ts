import test from "node:test";
import assert from "node:assert/strict";
import { progress, motionAt } from "../src/engine/motion";
import { shutter, exposureBase } from "../src/transition";
import { defaults } from "../src/model";
test("Anticipation and follow-through overshoot while retaining exact boundaries", () => {
  const s = {
    ...defaults,
    anticipation: 1,
    followThrough: 1,
    curve: "Smooth" as const,
    travel: 100,
    secondary: 1,
  };
  assert.equal(progress(0, s), 0);
  assert.equal(progress(1, s), 1);
  assert.ok(progress(0.16, s) < 0);
  assert.ok(progress(0.83, s) > 1);
  assert.notEqual(motionAt(s, 18, 0, 0).inertia, 0);
});
test("Exposure excludes earlier trimmed frames and keeps captions outside sampling", () => {
  assert.deepEqual(shutter(16, 16, 1), []);
  assert.deepEqual(
    shutter(18, 16, 1).map((s) => s.frame),
    [17, 16],
  );
  assert.equal(
    exposureBase({ ...defaults, motionBlur: 1, caption: true }).caption,
    false,
  );
});
