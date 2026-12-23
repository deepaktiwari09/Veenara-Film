import test from "node:test";
import assert from "node:assert/strict";
import { outdoors, weatherPoint, gears } from "../src/engine/living";
import { defaults } from "../src/model";
import type { Painter } from "../src/engine/animation";
test("Rain wraps consistently under negative wind and scrubbing", () => {
  const s = { ...defaults, weather: "Rain" as const, wind: -1 };
  const point = weatherPoint(s, 17999, 50);
  assert.ok(point.x >= -820 && point.x < 820);
  assert.notDeepEqual(point, weatherPoint(s, 0, 50));
  assert.deepEqual(point, weatherPoint(s, 17999, 50));
});
test("Speed zero freezes gears and traffic, clear legacy scenes add no geometry", () => {
  function sample(f: number, active: boolean, speed: number) {
    const ops: unknown[] = [];
    const c = new Proxy({} as Painter, {
      get:
        (_, k) =>
        (...args: unknown[]) =>
          ops.push([k, ...args]),
    });
    const s = active
      ? {
          ...defaults,
          activity: "Traffic" as const,
          machinery: "Gears" as const,
          activitySpeed: speed,
        }
      : defaults;
    outdoors(c, s, f);
    gears(c, s, f);
    return ops;
  }
  assert.deepEqual(sample(0, false, 1), []);
  assert.deepEqual(sample(60, true, 0), sample(0, true, 1));
  assert.notDeepEqual(sample(60, true, 1), sample(0, true, 1));
});
