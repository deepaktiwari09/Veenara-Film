import test from "node:test";
import assert from "node:assert/strict";
import {
  project,
  locate,
  split,
  total,
  revise,
  proposal,
  apply,
} from "../src/model";
import { sound } from "../src/render";
test("Splitting preserves every source frame, trimming ripples the next edit", () => {
  const t = project("Demo", true).timelines[0],
    cs = t.clips,
    n = total(cs);
  const frames = () =>
    Array.from({ length: total(cs) }, (_, i) => locate(cs, i).local);
  const before = frames();
  split(cs, 87);
  assert.deepEqual(frames(), before);
  revise(cs[1], {}, "trim", [97, 240]);
  assert.equal(total(cs), n - 10);
  assert.equal(locate(cs, 87).local, 97);
  assert.equal(sound(t).length, 44 + (n - 10) * 1600 * 4);
});
test("Agent changes are typed, scoped and respect locks", () => {
  const t = project("Test").timelines[0],
    c = t.clips[0];
  c.locks.push("Character");
  assert.throws(() =>
    apply(t, c, { message: "", patch: { actor: "replacement" } }, "note"),
  );
  assert.throws(() => proposal.parse({ message: "ok", patch: { frames: 0 } }));
  assert.throws(() => proposal.parse({ message: "ok", program: "exe" }));
  apply(
    t,
    c,
    { message: "", patch: { camera: "Pan" }, shots: [{ frames: 120 }] },
    "note",
  );
  assert.equal(c.versions[0].scene.camera, "Push");
  assert.equal(total(t.clips), 360);
});
