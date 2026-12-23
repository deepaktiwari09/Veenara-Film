import test from "node:test";
import assert from "node:assert/strict";
import { motionAt, interpolate, keys } from "../src/engine/motion";
import { defaults } from "../src/model";
test("Custom source poses hold outside their range, ease within it and drive the wrist", () => {
  const motionKeys = "5,0,0,0;25,128,0,-40;";
  assert.equal(interpolate(keys(motionKeys), 0).x, 0);
  assert.equal(interpolate(keys(motionKeys), 10).x, 20);
  assert.equal(interpolate(keys(motionKeys), 30).x, 128);
  assert.equal(motionAt({ ...defaults, motionKeys }, 15, 0, 50).hand, 30);
});
test("Gesture blending preserves original action at zero and reaches target at full weight", () => {
  const s = { ...defaults, gesture: "Point" as const };
  assert.equal(motionAt({ ...s, blend: 0 }, 0, 98, 12).px, 98);
  assert.equal(motionAt(s, 0, 98, 12).px, 192);
});
