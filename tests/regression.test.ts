import test from "node:test";
import assert from "node:assert/strict";
import { signature, compare, record, history } from "../src/regression";
test("Regression compares local color changes, groups consecutive frames and preserves approved data", () => {
  const data = new Uint8ClampedArray(16 * 16 * 4);
  const a = signature(data, 16, 16);
  data[0] = 255;
  const b = signature(data, 16, 16);
  const h = history.parse(record(undefined, [a, a, a, a], "9:16", [], true));
  const pixels = [b, b, a, b];
  const report = compare(h.baseline, pixels, "9:16");
  assert.deepEqual(
    report.findings.map((f) => f.frame),
    [0, 3],
  );
  const updated = record(h, pixels, "9:16", [report], false);
  assert.deepEqual(updated.baseline, h.baseline);
  assert.equal(updated.log[0].changed, 2);
  assert.equal(compare(h.baseline, [a, a, a, a], "9:16").findings.length, 0);
});
