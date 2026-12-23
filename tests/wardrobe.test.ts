import { test } from "node:test";
import assert from "node:assert/strict";
import { costume } from "../src/Wardrobe";
import { sway } from "../src/engine/wardrobe";
import { defaults, clip, revise } from "../src/model";
test("Wardrobe swaps independently from identity and removes absent parts", () => {
  const c = clip({ ...defaults, accessory: "Scarf", ears: "Small" });
  revise(
    c,
    costume({
      ...defaults,
      actor: "Someone else",
      outfit: "Hoodie",
      headwear: "Beanie",
    }),
    "Borrow look",
  );
  assert.equal(c.scene.actor, defaults.actor);
  assert.equal(c.scene.ears, "Small");
  assert.equal(c.scene.accessory, undefined);
  assert.equal(c.scene.outfit, "Hoodie");
  assert.equal(c.versions[0].scene.accessory, "Scarf");
});
test("Fabric motion is seekable, action-sensitive and can be disabled", () => {
  const angle = sway(defaults, 24);
  assert.notEqual(angle, sway({ ...defaults, action: "Wave" }, 24));
  assert.equal(sway(defaults, 24), angle);
  assert.equal(Math.abs(sway({ ...defaults, fabricMotion: 0 }, 24)), 0);
});
