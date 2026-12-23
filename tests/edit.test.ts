import test from "node:test";
import assert from "node:assert/strict";
import {
  project,
  locate,
  split,
  total,
  revise,
  proposal,
  apply,
} from "../src/model";
import { sound } from "../src/render";
import { pack, unpack } from "../src/pack";
test("Series and edits survive a validated portable project round trip", async () => {
  const p = project("Science"),
    t = p.timelines[0];
  apply(
    t,
    t.clips[0],
    proposal.parse({
      message: "ok",
      assets: [{ kind: "Character", name: "Sky", look: { actor: "Sky" } }],
      episodes: [{ name: "Gravity", script: "Fall", shots: [{ frames: 90 }] }],
      edits: [
        { operation: "split", index: 0, start: 90 },
        { operation: "move", index: 1, to: 0 },
      ],
    }),
    "test",
    p,
  );
  const blob = await pack(p);
  const copy = await unpack(blob);
  assert.deepEqual(copy, p);
  assert.equal(copy.timelines[0].clips[0].start, 90);
  assert.equal(copy.timelines[1].clips[0].end, 90);
  await assert.rejects(unpack(blob.slice(0, -1)));
});
import { spawnSync } from "node:child_process";
test("FFmpeg decodes an exact eight-second stereo preview", () => {
  const wav = sound(project("demo").timelines[0]);
  const result = spawnSync(
    "ffmpeg",
    ["-v", "error", "-i", "pipe:0", "-f", "s16le", "pipe:1"],
    { input: wav, maxBuffer: 2_000_000 },
  );
  assert.equal(result.status, 0, result.stderr?.toString());
  assert.equal(result.stdout.length, 8 * 48000 * 4);
  assert.ok(result.stdout.some((x) => x !== 0));
});
test("Splitting preserves every source frame, trimming ripples the next edit", () => {
  const t = project("Demo", true).timelines[0],
    cs = t.clips,
    n = total(cs);
  const frames = () =>
    Array.from({ length: total(cs) }, (_, i) => locate(cs, i).local);
  const before = frames();
  split(cs, 87);
  assert.deepEqual(frames(), before);
  revise(cs[1], {}, "trim", [97, 240]);
  assert.equal(total(cs), n - 10);
  assert.equal(locate(cs, 87).local, 97);
  assert.equal(sound(t).length, 44 + (n - 10) * 1600 * 4);
});
test("Agent changes are typed, scoped and respect locks", () => {
  const t = project("Test").timelines[0],
    c = t.clips[0];
  c.locks.push("Character");
  assert.throws(() =>
    apply(t, c, { message: "", patch: { actor: "replacement" } }, "note"),
  );
  assert.throws(() => proposal.parse({ message: "ok", patch: { frames: 0 } }));
  assert.throws(() => proposal.parse({ message: "ok", program: "exe" }));
  apply(
    t,
    c,
    { message: "", patch: { camera: "Pan" }, shots: [{ frames: 120 }] },
    "note",
  );
  assert.equal(c.versions[0].scene.camera, "Push");
  assert.equal(total(t.clips), 360);
});
