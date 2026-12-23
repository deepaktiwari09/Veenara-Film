import test from "node:test";
import assert from "node:assert/strict";
import { narrationFrames, targetFrames, resize } from "../src/timing";
import { project, total } from "../src/model";
test("Timing fills an exact gap while retaining source trims and prior versions", () => {
  const t = project("Test", true).timelines[0],
    c = t.clips[1];
  c.start = 10;
  const target = total(t.clips) + 30;
  resize(t, 1, targetFrames(t, 1, "Timeline length", target));
  assert.equal(total(t.clips), target);
  assert.equal(c.start, 10);
  assert.equal(c.versions[0].end, 120);
  assert.equal(targetFrames(t, 1, "End frame", 250), 10);
  c.locks = ["Timing"];
  assert.throws(() => resize(t, 1, 10), /locked/);
});
test("Seconds round once and narration covers the final partial frame", () => {
  const t = project("Test").timelines[0];
  assert.equal(targetFrames(t, 0, "Seconds", 1.05), 32);
  assert.equal(narrationFrames(48001), 31);
  assert.throws(() => resize(t, 0, 1.1));
});
