import assert from "node:assert/strict";
import test from "node:test";
import { project } from "../src/model";
import { variations } from "../src/takes";
import { frameKey, FrameCache, selective } from "../src/regeneration";
test("Frame dependencies include visible bridges but ignore sound and editorial metadata", () => {
  const { clips } = project("Cut", true).timelines[0];
  clips[0].scene.transition = "Dissolve";
  const key = (f: number) => frameKey({ clips, index: 0 }, f, "16:9", "Canvas");
  const first = key(0),
    last = key(239);
  clips[0].scene.volume = 0;
  clips[0].scene.title = "Renamed";
  assert.equal(last, key(239));
  clips[1].scene.sky = "#112233";
  assert.notEqual(last, key(239));
  assert.equal(first, key(0));
  const cache = new FrameCache(10);
  cache.put("a", "123");
  cache.put("b", "123");
  assert.equal(cache.get("a"), undefined);
  assert.equal(cache.get("b"), "123");
});
test("Selective regeneration preserves unrequested and locked components", () => {
  const c = project("Cut").timelines[0].clips[0];
  const take = variations(c, undefined, [], 0)[1];
  const next = selective(c, take, ["Environment", "Camera"], ["Camera"]);
  assert.equal(next.scene.weather, "Rain");
  assert.equal(next.scene.direction, c.scene.direction);
  assert.equal(next.scene.mood, c.scene.mood);
});
