import test from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  fit,
  loadLayouts,
  parsePosition,
  ruler,
} from "../src/layout";

test("A narrow window keeps both panels usable without overwriting wide preferences", () => {
  const layout = { ...defaults.Assets, left: 550, right: 470, bottom: 510 };
  for (const width of [1000, 1040, 1280, 1440]) {
    const { left, right, bottom } = fit(layout, width, 740);
    assert.ok(left >= 285 && right >= 280);
    assert.ok(width - left - right - 76 >= 350);
    assert.ok(740 - bottom >= 390);
  }
  assert.deepEqual(fit(layout, 1920, 1080), {
    left: 550,
    right: 470,
    bottom: 510,
  });
  assert.equal(fit({ ...layout, library: false }, 1040, 740).right, 470);
});
test("Restore saved layouts independently and discard unsafe panel values", () => {
  const write = { ...defaults.Write, left: 412, agent: false };
  const state = loadLayouts(
    JSON.stringify({
      active: "Write",
      layouts: { Write: write, Edit: { ...defaults.Edit, zoom: 999 } },
    }),
  );
  assert.equal(state.active, "Write");
  assert.deepEqual(state.layouts.Write, write);
  assert.deepEqual(state.layouts.Edit, defaults.Edit);
  assert.equal(loadLayouts("broken").active, "Edit");
});
test("Timecode resolves 30 fps boundaries, rejecting overflow rather than wrapping", () => {
  assert.equal(parsePosition("01:00:00", 1801), 1800);
  assert.equal(parsePosition("00:59:29", 1800), 1799);
  assert.equal(parsePosition(" 1799 ", 1800), 1799);
  for (const invalid of [
    "00:60:00",
    "00:00:30",
    "00:0:01",
    "-2",
    "1.5",
    "1800",
    "",
  ])
    assert.equal(parsePosition(invalid, 1800), null);
});
test("Zoomed rulers keep ticks within the cut and space labels on long and short projects", () => {
  for (const frames of [1, 27, 360, 18000, 200000]) {
    for (const width of [1000, 32000]) {
      const ticks = ruler(frames, width);
      assert.equal(ticks[0], 0);
      assert.ok(ticks.at(-1)! < frames);
      for (let i = 1; i < ticks.length; i++)
        assert.ok(((ticks[i] - ticks[i - 1]) * width) / frames >= 95);
    }
  }
});
