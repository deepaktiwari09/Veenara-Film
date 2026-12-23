import test from "node:test";
import assert from "node:assert/strict";
import { chapters, windowed } from "../src/large";
import { project, total } from "../src/model";
test("Virtualized timelines preserve duration and chapter offsets beyond ten minutes", () => {
  const t = project("Large").timelines[0];
  const clips = Array.from({ length: 1000 }, (_, i) => ({
    ...t.clips[0],
    end: 30 + (i % 15),
  }));
  for (const index of [0, 10, 499, 999]) {
    const v = windowed(clips, index);
    assert.equal(v.items.length, 65);
    assert.equal(v.items[index - v.first].a, clips[index]);
    assert.equal(
      v.before + v.after + total(v.items.map((x) => x.a)),
      total(clips),
    );
  }
  t.clips = clips.slice(0, 400);
  assert.equal(chapters([t], [0, 0, 0])[2].start, 2 * total(t.clips));
  assert.throws(() => chapters([t], [0, 1]));
});
