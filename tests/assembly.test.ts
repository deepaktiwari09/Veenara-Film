import test from "node:test";
import assert from "node:assert/strict";
import { assemble, suggestions } from "../src/assembly";
import { project, total, length } from "../src/model";
test("Natural language assembly honors exact budget, isolated copies, locks and linked timing", () => {
  const t = project("Edit", true).timelines[0],
    n = total(t.clips);
  t.clips[1].locks = ["Timing"];
  t.comedy = [
    {
      kind: "Laugh",
      at: length(t.clips[0]) + 10,
      crowd: 2,
      frames: 20,
      gain: 0.5,
    },
  ];
  const plan = suggestions(t, `Start with shot 2, cut to ${n - 30} frames`)[0];
  const result = assemble(t, plan);
  assert.equal(total(result.clips), n - 30);
  assert.equal(result.comedy?.[0].at, 10);
  assert.equal(length(result.clips[0]), length(t.clips[1]));
  assert.equal(total(t.clips), n);
  assert.throws(() => assemble(t, { ...plan, order: [0, 0, 0] }));
});
