import test from "node:test";
import assert from "node:assert/strict";
import { defaults } from "../src/model";
import { fluid, glassTint } from "../src/engine/materials";
import { simulate } from "../src/engine/physics";
import type { Painter } from "../src/engine/animation";
test("An enabled fabric response absorbs more impact than metal", () => {
  const s = { ...defaults, throwY: 0, physicalMaterial: true };
  const metal = simulate({ ...s, finish: "Metal" }, 18, 0, 0, 36)[0];
  const fabric = simulate({ ...s, finish: "Fabric" }, 18, 0, 0, 36)[0];
  assert.ok(metal.vy < fabric.vy);
  assert.equal(
    glassTint({ ...defaults, translucency: 1 }),
    defaults.glow + "00",
  );
});
test("Liquid stays within a circular vessel and a full viscosity setting damps slosh", () => {
  const angles: number[] = [];
  const c = {
    save() {},
    restore() {},
    translate() {},
    rotate: (a: number) => angles.push(a),
    dot() {},
    poly: (points: number[]) => {
      for (let i = 0; i < points.length; i += 2)
        assert.ok(Math.hypot(points[i], points[i + 1]) <= 32.0001);
    },
  } as unknown as Painter;
  for (const f of [0, 12])
    fluid(c, { ...defaults, viscosity: 1, propAngle: 90 }, f, 0, 32);
  assert.deepEqual(angles, [-Math.PI / 2, -Math.PI / 2]);
});
