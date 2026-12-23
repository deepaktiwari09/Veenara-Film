import test from "node:test";
import assert from "node:assert/strict";
import { ProxyFrames } from "../src/proxies";
test("Auto proxy is exact while moving and falls back at rest, outside coverage or under memory pressure", () => {
  const p = new ProxyFrames(4);
  p.add("A");
  p.add("B");
  assert.equal(p.pick(1, "Auto", true), "B");
  assert.equal(p.pick(1, "Auto", false), undefined);
  assert.equal(p.pick(1, "Original", true), undefined);
  assert.equal(p.pick(0, "Proxy", false), "A");
  assert.throws(() => p.add("C"));
  assert.equal(p.pick(2, "Auto", true), undefined);
});
