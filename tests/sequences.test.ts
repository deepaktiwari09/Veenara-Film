import test from "node:test";
import assert from "node:assert/strict";
import { duplicate, compound, nest, checkNest } from "../src/sequences";
import { id, project, total } from "../src/model";
test("Compound snapshots preserve duration, independent source edits and acyclic references", () => {
  const t = project("Film", true).timelines[0],
    before = total(t.clips);
  const copy = duplicate(t, "Copy");
  assert.notEqual(copy.clips[0].id, t.clips[0].id);
  const source = compound(t, 0, 1, "Part");
  nest(
    t,
    source,
    1,
    { key: id(), thumb: "", audio: true, name: "Part" },
    0,
    2,
    false,
  );
  assert.equal(total(t.clips), before);
  assert.equal(t.clips[0].nested, 1);
  checkNest([t, source], 0, 1);
  assert.throws(() => checkNest([t, source], 1, 0), /Circular/);
  source.clips[0].end--;
  assert.equal(total(t.clips), before);
});
