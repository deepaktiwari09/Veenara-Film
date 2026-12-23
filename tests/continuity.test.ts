import test from "node:test";
import assert from "node:assert/strict";
import { carry } from "../src/continuity";
import { clip, defaults, id, revise } from "../src/model";
const rock = {
  id: id(),
  parent: null,
  kind: "Rock" as const,
  name: "Boulder",
  x: 12,
  y: 32,
  depth: 1,
  angle: 0,
  scale: 1,
  color: "#999999",
  hidden: false,
};
test("Inheritance carries location and damage without linking sources or overwriting effects and locks", () => {
  const source = clip({
    ...defaults,
    world: [{ ...rock, condition: "Broken" }],
    weather: "Snow",
  });
  const a = clip({ ...defaults, effect: "Fire" }),
    b = clip(defaults);
  b.locks = ["Environment"];
  assert.deepEqual(carry([source, a, b], 0, 0, 2, "Location and layers"), [1]);
  assert.equal(a.scene.effect, "Fire");
  assert.equal(a.scene.weather, "Snow");
  assert.equal(a.scene.world![0].condition, "Broken");
  assert.notEqual(a.scene.world, source.scene.world);
  assert.equal(b.scene.world, undefined);
  assert.equal(a.versions.at(-1)?.scene.world, undefined);
});
test("Matching transfers only shared object state and condition additions respect locks", () => {
  const source = clip({
    ...defaults,
    world: [{ ...rock, condition: "Cracked", x: 44 }],
  });
  const a = clip({ ...defaults, world: [rock, { ...rock, id: id() }] });
  carry([source, a], 0, 1, 1, "Matching objects");
  assert.equal(a.scene.world![0].x, 44);
  assert.equal(a.scene.world![1].condition, undefined);
  const b = clip({ ...defaults, world: [rock] });
  b.locks = ["Environment"];
  assert.throws(
    () => revise(b, { world: [{ ...rock, condition: "Broken" }] }, "damage"),
    /locked/,
  );
});
