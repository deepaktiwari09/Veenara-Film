import assert from "node:assert/strict";
import test from "node:test";
import { project, id } from "../src/model";
import { librarySchema } from "../src/pack";
import { context, enforce } from "../src/creative";
import { explore } from "../src/planning";
test("Only the active idea reaches creative context and the Bible lock protects drafts", () => {
  const p = project("Pilot", true);
  const idea = {
    id: id(),
    topic: "Tides",
    audience: "coastal families",
    creator: "a teacher",
    need: "plan a walk",
    angle: "High water",
    payoff: "A submerged path",
    notes: "",
  };
  p.planning = {
    ideas: [idea, { ...idea, id: id(), notes: "private alternative" }],
    selected: idea.id,
  };
  const lib = librarySchema.parse({ projects: [p], global: [] });
  assert.equal(context(lib, 0, 0, 0).creative.idea?.topic, "Tides");
  assert.ok(
    !JSON.stringify(context(lib, 0, 0, 0)).includes("private alternative"),
  );
  assert.ok(explore(idea).some((v) => v.angle.includes("coastal families")));
  p.locks = ["Bible"];
  const after = structuredClone(p);
  after.planning!.ideas.pop();
  assert.throws(() => enforce(p, after), /Bible/);
});
