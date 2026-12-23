import test from "node:test";
import assert from "node:assert/strict";
import { planFlight, flightView } from "../src/engine/flight";
import { defaults, clip, id } from "../src/model";
test("A single path spans trimmed shots without resetting phase or zoom", () => {
  const a = { ...clip(defaults), start: 15, end: 45 },
    b = { ...clip(defaults), start: 23, end: 63 };
  const [first, second] = planFlight([a, b], "Fly through", 450, 5, false);
  const view = (patch: typeof first, f: number) =>
    flightView({ ...defaults, ...patch }, f, 1080, 1920);
  assert.deepEqual(view(first, 45), view(second, 23));
  assert.equal(view(first, 15).x, -225);
  assert.equal(view(second, 62).x, 225);
  assert.ok(view(first, 44).z < view(second, 23).z);
});
test("Foreground obstacles redirect the camera, hidden layers do not", () => {
  const node = {
    id: id(),
    parent: null,
    name: "Rock",
    kind: "Rock" as const,
    color: "#333333",
    hidden: false,
    x: 0,
    y: 0,
    angle: 0,
    scale: 1,
    depth: 2,
  };
  function mid(hidden: boolean) {
    const [flight] = planFlight(
      [
        {
          scene: { ...defaults, world: [{ ...node, hidden }] },
          start: 0,
          end: 101,
        },
      ],
      "Glide",
      400,
      0,
      true,
    );
    return flightView({ ...defaults, ...flight }, 50, 640, 480).y;
  }
  assert.ok(mid(false) < -75);
  assert.equal(mid(true), 0);
});
