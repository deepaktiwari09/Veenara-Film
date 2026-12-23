import test from "node:test";
import assert from "node:assert/strict";
import { project, revise } from "../src/model";
import { librarySchema } from "../src/pack";
import { enforce } from "../src/creative";
test("Legacy environment protection migrates to both independent groups exactly once", () => {
  const p = project("Old");
  delete p.independentLighting;
  p.locks = ["Environment"];
  p.timelines[0].clips[0].locks = ["Environment"];
  const restored = librarySchema.parse({ projects: [p], global: [] })
    .projects[0];
  assert.deepEqual(restored.locks, ["Environment", "Lighting"]);
  const c = restored.timelines[0].clips[0];
  assert.throws(() => revise(c, { light: 0.3 }, "Test"), /Lighting/);
  c.locks = ["Environment"];
  const next = librarySchema.parse({ projects: [restored], global: [] })
    .projects[0];
  revise(next.timelines[0].clips[0], { keyPower: 0.4 }, "Key");
  assert.throws(() => enforce(restored, next), /Lighting/);
  restored.locks = ["Environment"];
  enforce(restored, next);
  c.locks = ["Lighting"];
  revise(c, { sky: "#222222" }, "Sky");
  assert.throws(() => revise(c, { lightRig: "Sun" }, "Key"), /Lighting/);
});
