import test from "node:test";
import assert from "node:assert/strict";
import { obstruction } from "../src/spatial";
import { project, id } from "../src/model";
import { trace } from "../src/foley";
test("Spatial blocking respects orientation, foreground depth, damage and movement", () => {
  const node = {
    id: id(),
    name: "Wall",
    kind: "Pillar" as const,
    x: 0,
    y: 0,
    depth: 5,
    angle: 0,
    parent: null,
    color: "#444444",
    scale: 1,
    hidden: false,
  };
  const listener = [0, 0, 220],
    source = [0, 0, 0];
  assert.ok(obstruction([node], listener, source) > 0.9);
  assert.equal(
    obstruction([{ ...node, condition: "Broken" }], listener, source),
    0,
  );
  assert.equal(obstruction([{ ...node, depth: -1 }], listener, source), 0);
  assert.equal(obstruction([node], [120, 0, 220], source), 0);
  assert.ok(obstruction([{ ...node, angle: 90 }], [120, 0, 220], source) > 0.9);
  const t = project("Audio").timelines[0];
  t.director = { muted: [], performers: [], seed: 3, width: 0, units: 120 };
  const a = trace(t);
  assert.equal(a.config.units_per_meter, 120);
  assert.ok(
    a.csv
      .split("\n")
      .slice(1)
      .every((row) => Number(row.split(",")[7]) === 0),
  );
});
