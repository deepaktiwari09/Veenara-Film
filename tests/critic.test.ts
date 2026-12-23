import test from "node:test";
import assert from "node:assert/strict";
import { critique, question } from "../src/critic";
import { project, length } from "../src/model";
test("Critiques follow trimmed sources and retain the audience and review pass", () => {
  const t = project("Review", true).timelines[0];
  t.clips[1].start = 10;
  const f = length(t.clips[0]) + 6;
  const { index, note } = critique(
    t,
    f,
    "Audio only",
    "Commuter",
    "  Voice buried  ",
  );
  assert.equal(index, 1);
  assert.equal(note.frame, 16);
  assert.equal(note.comment, "Voice buried");
  assert.match(note.target, /Audio only · Commuter/);
  assert.notEqual(
    question(t, 0, "Muted picture"),
    question(t, 0, "Audio only"),
  );
});
