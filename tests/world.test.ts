import test from "node:test";
import assert from "node:assert/strict";
import { worldSchema, type WorldNode } from "../src/engine/scene";
import { resolveWorld } from "../src/engine/world";
import { clip, defaults, id, revise } from "../src/model";
const root: WorldNode = {
  id: id(),
  name: "Root",
  parent: null,
  x: 100,
  y: 10,
  angle: 90,
  depth: -3,
  scale: 2,
  kind: "Group",
  hidden: true,
  color: "#123456",
};
const child: WorldNode = {
  ...root,
  id: id(),
  parent: root.id,
  x: 10,
  y: 0,
  angle: 0,
  scale: 1,
  depth: 5,
  kind: "Tree",
  hidden: false,
};
test("World hierarchy composes local transforms, visibility and depth independently of input order", () => {
  const [, result] = resolveWorld([child, root]);
  assert.equal(result.x, 100);
  assert.equal(result.y, 30);
  assert.equal(result.hidden, true);
  assert.equal(result.depth, 2);
  assert.equal(child.hidden, false);
});
test("Scene rejects cycles and orphans; environment lock permits unrelated edits", () => {
  assert.throws(() => worldSchema.parse([child]));
  assert.throws(() =>
    worldSchema.parse([child, { ...root, parent: child.id }]),
  );
  const c = clip({ ...defaults, world: [root, child] });
  c.locks = ["Environment"];
  revise(c, { actor: "Sam" }, "unrelated");
  assert.throws(() => revise(c, { world: [] }, "remove"), /locked/);
});
