import test from "node:test";
import assert from "node:assert/strict";
import { project, total, length } from "../src/model";
import { precision, snap } from "../src/precision";
test("Roll, slip and slide preserve sequence duration; insufficient handles fail atomically", () => {
  const t = project("Handles", true).timelines[0];
  for (const c of t.clips) {
    c.start = 10;
    c.end = 50;
  }
  for (const tool of ["Roll", "Slip", "Slide"] as const) {
    const clips = precision(t, 1, tool, 4, 0, 1);
    assert.equal(total(clips), total(t.clips));
    assert.equal(clips[1].start, tool === "Slip" ? 14 : 10);
    assert.equal(clips[0].end, tool === "Slide" ? 54 : 50);
  }
  assert.throws(() => precision(t, 1, "Roll", -15, 0, 1));
  assert.equal(t.clips[1].end, 50);
  assert.equal(snap(t, 38, 2), 40);
  assert.equal(
    total(precision(t, 0, "Ripple out", -3, 0, 1)),
    total(t.clips) - 3,
  );
  assert.equal(
    total(precision(t, 0, "Insert", 25, 1, 30)),
    total(t.clips) + 30,
  );
  const replaced = precision(t, 0, "Overwrite", 25, 1, 30);
  assert.equal(total(replaced), total(t.clips));
  assert.deepEqual(replaced.slice(0, 3).map(length), [25, 30, 25]);
  assert.equal(precision(t, 0, "Blade", 5, 0, 1).length, t.clips.length + 1);
});
