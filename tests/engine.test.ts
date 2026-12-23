import assert from "node:assert/strict";
import test from "node:test";
import { paint, type Painter } from "../src/engine/animation";
import { locate, total } from "../src/engine/scene";
import { sound } from "../src/engine/sound";
import { compile, importScene } from "../src/runtimeBridge";
import { project, id, defaults } from "../src/model";

test("Runtime snapshot preserves source trims across cuts, without editorial state", async () => {
  const t = project("A", true).timelines[0];
  t.clips[0].start = 85;
  t.clips[0].end = 88;
  t.clips[1].start = 10;
  t.clips[0].notes.push("private");
  t.clips[0].scene = { ...defaults, script: "नमस्ते" };
  const runtime = compile(t);
  t.clips[0].scene.script = "changed";
  const json = JSON.stringify(runtime);
  assert.doesNotMatch(json, /private|changed/);
  const restored = (
    await importScene(JSON.parse(json), async () => assert.fail())
  ).timelines[0];
  assert.notEqual(restored.clips[0].id, t.clips[0].id);
  assert.deepEqual(compile(restored), runtime);
  assert.equal(locate(runtime.clips, 2).local, 87);
  assert.equal(locate(runtime.clips, 3).local, 10);
  assert.throws(() => locate(runtime.clips, total(runtime.clips)));
  assert.equal(sound(runtime).length, 44 + total(runtime.clips) * 6400);
});

test("Strict scene validation precedes local media resolution", async () => {
  const t = project("B").timelines[0];
  t.tracks = [{ at: 0, volume: 1, key: id(), name: "track" }];
  const r = compile(t);
  for (const invalid of [
    { fps: 24 },
    { version: 2 },
    { clips: [] },
    { clips: [{ ...r.clips[0], end: 241 }] },
    { tracks: [{ ...r.tracks[0], key: "file:///test" }] },
  ]) {
    await assert.rejects(
      importScene({ ...r, ...invalid }, async () => assert.fail()),
      /Invalid scene/,
    );
  }
  await assert.rejects(
    importScene(r, async () => {
      throw Error("missing media");
    }),
    /missing media/,
  );
});

test("Headless painter resolves motion and captions deterministically and balances transforms", () => {
  function trace(f: number) {
    const commands: unknown[][] = [];
    const painter = new Proxy({} as Painter, {
      get:
        (_, method) =>
        (...args: unknown[]) =>
          commands.push([method, ...args]),
    });
    paint(
      painter,
      1920,
      1080,
      { ...defaults, script: "one two three four five" },
      f,
    );
    return commands;
  }
  const last = trace(239);
  assert.equal(last.at(-1)?.[1], "five");
  assert.equal(trace(0).at(-1)?.[1], "one two three four");
  assert.deepEqual(trace(239), last);
  assert.equal(
    last.filter((c) => c[0] === "save").length,
    last.filter((c) => c[0] === "restore").length,
  );
  assert.throws(() => trace(240), /Invalid source/);
});
