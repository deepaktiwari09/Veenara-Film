import test from "node:test";
import assert from "node:assert/strict";
import { RenderQueue, type Job } from "../src/renderQueue";
test("Paused work blocks later renders until cancelled; failed jobs release the queue", async () => {
  let rows: Job[] = [];
  const q = new RenderQueue((list) => (rows = list));
  const order: number[] = [];
  const first = q.add("one", async (c) => {
    order.push(1);
    await Promise.resolve();
    await c.checkpoint();
    return "wrong";
  });
  q.pause(first);
  q.add("two", async () => {
    order.push(2);
    throw Error("encoder");
  });
  q.add("three", async (c) => {
    order.push(3);
    c.encoding();
    return "done";
  });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(order, [1]);
  q.cancel(first);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(order, [1, 2, 3]);
  assert.deepEqual(
    rows.map((r) => r.state),
    ["Complete", "Failed", "Cancelled"],
  );
});
