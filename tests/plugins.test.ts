import test from "node:test";
import assert from "node:assert/strict";
import { example, generatePack, installPack, plugin } from "../src/plugins";
import { project, revise } from "../src/model";
test("Plugin packs materialize editable copies, protect names and respect locks", () => {
  const p = project("Test"),
    t = p.timelines[0];
  installPack(p, example);
  assert.equal(p.assets.at(-1)?.scene.prop, "Lantern");
  assert.throws(() => installPack(p, example));
  const shots = generatePack(example.generators[0], "Mira", t, p);
  assert.equal(shots.length, 2);
  assert.match(shots[1].scene.prompt, /Mira/);
  shots[0].locks.push("Environment");
  assert.throws(
    () => revise(shots[0], example.effects[0].settings, "test"),
    /locked/,
  );
  assert.throws(() => plugin.parse({ ...example, script: "run" }));
  assert.throws(() =>
    plugin.parse({
      ...example,
      assets: [{ kind: "Clip", name: "Invalid", settings: { zoom: 400 } }],
    }),
  );
});
