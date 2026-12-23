import test from "node:test";
import assert from "node:assert/strict";
import { readLut, tables, neutral, scopes } from "../src/engine/grade";
test("Grade tables interpolate normalized cube rows and histogram counts flat channels", () => {
  const lut = readLut('TITLE "Invert"\nLUT_1D_SIZE 2\n1 1 1\n0 0 0');
  const [red] = tables({ ...neutral, lut });
  assert.equal(red[0], 1);
  assert.ok(Math.abs(red[128] - 127 / 255) < 1e-8);
  assert.throws(() => readLut("LUT_3D_SIZE 2\n0 0 0"));
  const { bins, mean } = scopes(
    new Uint8ClampedArray([0, 255, 0, 255, 255, 255, 0, 255]),
  );
  assert.equal(bins[1][63], 2);
  assert.deepEqual(mean, [0.5, 1, 0]);
});
