import test from "node:test";
import assert from "node:assert/strict";
import { sourceAt, retime } from "../src/engine/remap";
import { project, split } from "../src/model";
import { compile } from "../src/runtimeBridge";
test("Reverse mapping survives trims and reverses embedded audio samples exactly", () => {
  const t = project("Reverse").timelines[0],
    c = t.clips[0];
  c.end = 4;
  c.timeMap = [
    { at: 0, source: 3, smooth: false },
    { at: 3, source: 0, smooth: false },
  ];
  const x = Float32Array.from({ length: 6400 }, (_, i) => i);
  assert.deepEqual(retime(x, c, 0, 4), x.slice().reverse());
  split(t.clips, 2);
  assert.equal(sourceAt(compile(t).clips[1], 2), 1);
  c.timeMap[0].source = 0;
  assert.ok(!retime(x, c, 0, 4).some(Boolean));
});
