import test from "node:test";
import assert from "node:assert/strict";
import { measure, flash } from "../src/pixelQA";
test("Frame diagnostics distinguish a one-frame flash from a ramp and count near-clipped pixels", () => {
  assert.ok(flash(80, 170, 83));
  assert.ok(!flash(80, 130, 180));
  const m = measure(new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 0]));
  assert.equal(m.transparent, 0.5);
  assert.equal(m.white, 0.5);
  assert.equal(m.black, 0.5);
  assert.ok(Math.abs(m.contrast - 127.5) < 0.01);
});
