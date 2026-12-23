import test from "node:test";
import assert from "node:assert/strict";
import { area, request, feedbackSchema } from "../src/feedback";
import { project } from "../src/model";
import { librarySchema } from "../src/pack";
test("Reverse drags produce bounded regions and agent revisions retain source coordinates", () => {
  const p = project("Pilot"),
    c = p.timelines[0].clips[0];
  c.start = 10;
  const f = {
    frame: 15,
    area: area([80, 70], [20, 30]),
    target: "Actor: Kai",
    comment: "Raise wrist",
    resolved: false,
  };
  assert.deepEqual(f.area, { x: 20, y: 30, w: 60, h: 40 });
  c.feedback = [f];
  assert.equal(
    librarySchema.parse({ projects: [p], global: [] }).projects[0].timelines[0]
      .clips[0].feedback![0].frame,
    15,
  );
  assert.match(request(f), /frame 15.*Kai.*Raise wrist/);
  assert.throws(() =>
    feedbackSchema.parse({ ...f, area: { ...f.area, x: 90 } }),
  );
});
