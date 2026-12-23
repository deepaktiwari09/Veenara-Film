import { test } from "node:test";
import assert from "node:assert/strict";
import { collide, simulate } from "../src/engine/physics";
import { defaults } from "../src/model";
import { pose } from "../src/engine/stage";
test("Elastic impact conserves momentum and transfers velocity by mass", () => {
  const a = { x: 0, y: 0, radius: 5, vx: 100, vy: 0, mass: 1 },
    b = { ...a, x: 9, vx: 0, mass: 3 };
  collide(a, b, 1);
  assert.equal(a.vx, -50);
  assert.equal(b.vx, 50);
  assert.equal(a.vx + 3 * b.vx, 100);
  assert.equal(b.x - a.x, 10);
});
test("Floor bounces, settles and reproduces a backward seek after parameter changes", () => {
  const s = { ...defaults, throwX: 0, throwY: 0 };
  const sample = (age: number) => simulate(s, age, 0, 0, 36)[0];
  const early = sample(18);
  assert.ok(early.vy < 0);
  assert.equal(sample(400).y, 155);
  simulate({ ...s, gravity: 0 }, 20, 0, 0, 36);
  assert.deepEqual(sample(18), early);
});
test("Release inherits the animated wrist position then detaches from actor travel", () => {
  const s = {
    ...defaults,
    simulation: "Release" as const,
    releaseFrame: 10,
    travel: 220,
    gravity: 0,
    throwX: 0,
    throwY: 0,
  };
  const world = (f: number) => {
    const p = pose(s, f, 600, 600);
    return p.x - p.pan + p.scale * p.propX;
  };
  assert.notEqual(world(0), world(10));
  assert.ok(Math.abs(world(10) - world(65)) < 1e-6);
});
