import assert from "node:assert/strict";
import test from "node:test";
import { project } from "../src/model";
import { variations, useTake } from "../src/takes";
import { librarySchema } from "../src/pack";
test("Take branches survive pack round trips and respect project and clip locks", () => {
  const p = project("Pilot"),
    c = p.timelines[0].clips[0];
  c.locks = ["Camera"];
  c.start = 10;
  const options = variations(c, undefined, ["Environment"], 0);
  assert.equal(new Set(options.map((a) => a.scene.mood)).size, 3);
  const child = variations(c, options[0], ["Environment"], 1)[1];
  assert.equal(child.scene.weather, c.scene.weather);
  assert.equal(child.scene.direction, c.scene.direction);
  c.takes = [...options, child];
  useTake(c, child);
  assert.equal(c.start, 10);
  assert.equal(c.versions.length, 1);
  const restored = librarySchema.parse({ projects: [p], global: [] })
    .projects[0].timelines[0].clips[0];
  assert.equal(restored.takes?.[3].parent, options[0].id);
});
