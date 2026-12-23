import test from "node:test";
import assert from "node:assert/strict";
import { finishMix, loudness, channel, flat } from "../src/engine/master";
test("Stereo K weighting, gated normalization, silent master and end automation", () => {
  const tone = Float32Array.from(
    { length: 96000 },
    (_, i) => 0.1 * Math.sin((Math.floor(i / 2) * Math.PI) / 24),
  );
  assert.ok(Math.abs(loudness(tone) + 20) < 0.15);
  const settings = { target: -16, ratio: 3, threshold: -10, duck: 9 };
  const zero = new Float32Array(tone.length);
  finishMix(tone, zero, settings);
  assert.ok(Math.abs(loudness(tone) + 16) < 0.01);
  assert.equal(finishMix(zero, zero, settings).peak, -Infinity);
  const ramp = channel(tone, { ...flat, endGain: 0 }, 0);
  assert.ok(Math.abs(ramp(12)) > 0.1);
  assert.equal(Math.abs(ramp(tone.length - 1)), 0);
});
