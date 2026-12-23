import { test } from "node:test";
import assert from "node:assert/strict";
import { character, describe, look } from "../src/character";
import { defaults, clip, revise } from "../src/model";
import { pose } from "../src/engine/stage";

test("Offline character brief changes only specified features", () => {
  const change = describe(
    "A tall inventor named Asha, silver hair, teal coat, freckles, pointed ears and square glasses",
  );
  assert.deepEqual(change, {
    actor: "Asha",
    torso: 1.25,
    hair: "#c9d1df",
    coat: "#218e91",
    freckles: true,
    ears: "Pointed",
    glasses: "square",
  });
  assert.throws(() => describe("???"));
});
test("Character responses cannot edit timing or bypass locks; attachments follow arm length", () => {
  const c = clip(defaults),
    design = { ...look(defaults), reach: 1.25 };
  assert.throws(() => character.parse({ ...design, frames: 1 }));
  assert.throws(() => character.parse({ ...design, headSize: 5 }));
  c.locks = ["Character"];
  assert.throws(() => revise(c, design, "test"), /locked/);
  c.locks = [];
  revise(c, design, "test");
  assert.equal(pose(c.scene, 0, 640, 480).px, 170);
  assert.equal(c.versions[0].scene.reach, undefined);
});
