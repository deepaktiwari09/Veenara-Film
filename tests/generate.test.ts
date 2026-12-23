import test from "node:test";
import assert from "node:assert/strict";
import { generate } from "../src/generate";
import { id, project, defaults, type Asset } from "../src/model";
import { librarySchema } from "../src/pack";
test("Generated clips resolve versioned assets and separate dialogue from visual instructions", () => {
  const p = project("Story"),
    t = p.timelines[0];
  const a: Asset = {
    name: "Nova",
    kind: "Character",
    id: id(),
    scene: { ...defaults, actor: "Nia", coat: "#abcabc" },
  };
  p.assets.push(a);
  const { shot } = generate(
    "Nova runs left through a rainy forest holding a lantern for 4 seconds. “Snow!”",
    t,
    p.assets,
  );
  assert.equal(shot.scene.actor, "Nia");
  assert.equal(shot.scene.prop, "Lantern");
  assert.equal(shot.scene.weather, "Rain");
  assert.equal(shot.scene.script, "Snow!");
  assert.equal(shot.end, 120);
  assert.equal(shot.origins?.Character?.asset, a.id);
  t.clips.push(shot);
  assert.equal(
    librarySchema.parse({ projects: [p], global: [] }).projects[0].timelines[0]
      .clips[1].scene.gait,
    "Run",
  );
  assert.throws(() => generate("walk for 700 seconds", t, []));
});
