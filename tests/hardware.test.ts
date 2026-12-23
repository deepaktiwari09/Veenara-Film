import test from "node:test";
import assert from "node:assert/strict";
import { budget } from "../src/hardware";
test("Hardware profiles reserve CPU headroom, cap encoders and constrain low-memory previews", () => {
  assert.equal(budget("Responsive", 1).threads, 1);
  assert.equal(budget("Throughput", 128).threads, 24);
  const low = budget("Balanced", 8, 4);
  assert.equal(low.threads, 5);
  assert.ok(low.memory + low.proxy < 64);
  assert.ok(budget("Responsive", 8).slice < budget("Throughput", 8).slice);
});
