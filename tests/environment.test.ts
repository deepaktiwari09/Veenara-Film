import test from "node:test";
import assert from "node:assert/strict";
import { environmentIdea } from "../src/engine/environment";
import { defaults, clip, revise } from "../src/model";
import { paint, type Painter } from "../src/engine/animation";
test("A room, distant terrain and settlement can be edited separately", () => {
  const c = clip(defaults);
  revise(
    c,
    environmentIdea("A wide study overlooking a lake and village at sunset"),
    "scene",
  );
  assert.equal(c.scene.windowWidth, 740);
  assert.equal(c.scene.room, "Study");
  assert.equal(c.scene.buildings, "Village");
  assert.equal(c.scene.landscape, "Lake");
  revise(c, { room: "Outside" }, "remove walls");
  assert.equal(c.scene.buildings, "Village");
  c.locks = ["Environment"];
  assert.throws(() => revise(c, { landscape: "Pines" }, "locked"), /locked/);
});
test("Generated locations emit finite geometry through the platform-neutral painter", () => {
  const painter = new Proxy({} as Painter, {
    get:
      () =>
      (...args: unknown[]) => {
        for (const v of args.flat())
          if (typeof v === "number") assert.ok(Number.isFinite(v));
      },
  });
  for (const idea of [
    "desert workshop",
    "pine forest town",
    "lake city museum",
    "mountains",
  ]) {
    paint(painter, 1080, 1920, { ...defaults, ...environmentIdea(idea) }, 0);
  }
});
