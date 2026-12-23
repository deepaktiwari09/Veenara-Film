import test from "node:test";
import assert from "node:assert/strict";
import { clearMask, maskAt } from "../src/engine/compositing";
import { project } from "../src/model";
test("A tracked overlay moves with the actor while an imported layer retains normalized bounds", () => {
  const c = project("Layer").timelines[0].clips[0];
  const mask = {
    ...clearMask,
    mask: "Ellipse" as const,
    track: "Actor" as const,
    blend: "multiply" as const,
  };
  const before = maskAt(mask, c, 10, 1080, 1920).style;
  c.scene.x = 85;
  assert.notEqual(
    maskAt(mask, c, 10, 1080, 1920).style.clipPath,
    before.clipPath,
  );
  assert.equal(
    maskAt(mask, { ...c, media: {} }, 10, 1080, 1920).style.clipPath,
    "ellipse(30% 30% at 50% 50%)",
  );
});
