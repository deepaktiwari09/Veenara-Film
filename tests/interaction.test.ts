import test from "node:test";
import assert from "node:assert/strict";
import { pose } from "../src/engine/stage";
import { defaults } from "../src/model";
import type { Scene } from "../src/engine/scene";
function pair(interaction: Scene["interaction"], f: number) {
  return pose(
    {
      ...defaults,
      interaction,
      cue: 10,
      duration: 20,
      ik: true,
      propX: 100,
      separation: 245,
    },
    f,
    640,
    480,
  ).interaction!;
}
test("Mirrored hands meet on the exact cue plus duration and separate again", () => {
  const contact = pair("High five", 30);
  assert.equal(contact.px, contact.distance - contact.partnerX);
  assert.equal(contact.hand, contact.partnerY);
  assert.equal(contact.flash, 1);
  assert.equal(pair("High five", 50).flash, 0);
  assert.notEqual(pair("High five", 50).hand, contact.hand);
});
test("Pass and catch bind to opposite wrists and strike transfers motion only after contact", () => {
  const pass = pair("Pass", 30),
    caught = pair("Catch", 30);
  assert.equal(pass.propX, pass.distance - pass.partnerX);
  assert.equal(caught.propX, caught.px);
  assert.equal(caught.propY, caught.hand - 42);
  assert.equal(pair("Strike", 30).targetX, pair("Strike", 10).targetX);
  assert.ok(pair("Strike", 40).targetX > pair("Strike", 30).targetX);
});
