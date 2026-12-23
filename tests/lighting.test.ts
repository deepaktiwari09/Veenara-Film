import test from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../src/model";
import { pose } from "../src/engine/stage";
import { lightAt, daylight } from "../src/engine/lighting";
test("Sweeping key reverses toon shading and shadows across the actor", () => {
  const s = { ...defaults, frames: 101, keyX: 0, lightRig: "Sweep" as const };
  const at = (f: number) => lightAt(s, f, pose(s, f, 600, 600))!;
  assert.ok(at(25).cast < 0 && at(75).cast > 0);
  assert.notEqual(at(25).direction, at(75).direction);
});
test("Prop light tracks simulated world position; classic keeps original sky", () => {
  const s = {
    ...defaults,
    lightRig: "Prop" as const,
    simulation: "Release" as const,
  };
  const p = pose(s, 12, 600, 600);
  const l = lightAt(s, 12, p)!;
  assert.equal(l.y, p.y + p.scale * p.propY);
  assert.equal(l.color, s.glow);
  assert.equal(daylight(defaults).top, defaults.sky);
  assert.equal(daylight({ ...s, dayPhase: "Day" }).stars, false);
  assert.equal(lightAt(defaults, 12, p), null);
});
