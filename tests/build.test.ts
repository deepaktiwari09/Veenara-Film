import test from "node:test";
import assert from "node:assert/strict";
import {
  beginBuild,
  acceptStage,
  approveBuild,
  stageRequest,
  buildProgress,
} from "../src/projectBuild";
import { parseLibrary } from "../src/storage";
import { type Project } from "../src/model";
import { recordTask, type studioAudio } from "../src/draftAudio";

const beat = {
  title: "Gate",
  frames: 90,
  actor: "Mina",
  script: "Wait.",
  location: "Hill",
  action: "Stop at the gate.",
};
const script = {
  name: "The gate",
  brief: "A hillside meeting",
  ratio: "9:16",
  shots: [beat, { ...beat, title: "Go", frames: 120, script: "Now!" }],
};
const mina = {
  actor: "Mina",
  coat: "#aabbcc",
  hair: "#333344",
  skin: "#cc9977",
  glasses: "none",
};
const location = {
  drawings: [{ name: "Hill", art: [["oval", "#449988", 0, 200, 380, 100]] }],
};
const restore = (p: Project) =>
  parseLibrary(JSON.stringify({ projects: [p], global: [] })).projects[0];
test("Checkpoint replay keeps an approved look and scenery, and retry cannot duplicate an earlier shot", () => {
  const p = beginBuild("A hillside meeting", true, "Off");
  const planned = acceptStage(p, script, 500);
  assert.equal(planned.timelines[0].script, "Wait.\nNow!");
  assert.throws(() =>
    acceptStage(planned, { cast: [{ ...mina, actor: "Other" }] }, 500),
  );
  const proposed = restore(acceptStage(planned, { cast: [mina] }, 500));
  assert.throws(() => stageRequest(proposed), /approval/);
  assert.equal(proposed.assets.length, 0);
  const approved = approveBuild(proposed);
  assert.throws(() => acceptStage(approved, { drawings: [] }, 500));
  const ready = acceptStage(approved, location, 500);
  const partial = restore(
    acceptStage(ready, { shot: { camera: "Still" } }, 1200),
  );
  assert.match(stageRequest(partial), /Now!/);
  assert.equal(buildProgress(partial.build!).label, "Staging shot 2 of 2");
  assert.throws(() =>
    acceptStage(partial, { shot: { camera: "Still", actor: "Other" } }, 12),
  );
  assert.equal(partial.timelines[0].clips.length, 1);
  const review = restore(
    acceptStage(partial, { shot: { camera: "Push", x: 45 } }, 800),
  );
  assert.equal(review.build!.status, "waiting");
  const final = approveBuild(review);
  const [first, last] = final.timelines[0].clips;
  assert.equal(final.build, undefined);
  assert.equal(first.id, partial.timelines[0].clips[0].id);
  assert.equal(last.scene.coat, mina.coat);
  assert.equal(last.scene.frames, 120);
  assert.deepEqual(last.scene.world, first.scene.world);
  assert.equal(p.timelines[0].clips.length, 0);
});
test("Autonomous work waits for cast approval but an insert-only project can finish directly", () => {
  const a = beginBuild("A", false, "Off"),
    b = beginBuild("B", false, "Off");
  assert.notEqual(a.build!.id, b.build!.id);
  const waiting = acceptStage(acceptStage(a, script, 4), { cast: [mina] }, 5);
  assert.equal(waiting.build!.stage, "approval");
  const empty = acceptStage(
    b,
    { ...script, shots: [{ ...beat, actor: null }] },
    4,
  );
  const sets = acceptStage(empty, location, 3);
  const final = acceptStage(sets, { shot: { camera: "Pull" } }, 5);
  assert.equal(final.build, undefined);
  assert.equal(final.timelines[0].clips[0].scene.castMode, "Off screen");
  assert.equal(waiting.timelines[0].clips.length, 0);
});

function fakeStudio() {
  const calls: string[] = [],
    scripts: Record<string, unknown>[] = [],
    profiles: { name: string; id: number; reference: boolean }[] = [];
  let current = 0,
    result: unknown;
  const io: typeof studioAudio = {
    async call(name, args = {}) {
      if (name === "list_jobs") return [];
      if (name === "get_job_status") {
        assert.equal(args.job, current);
        return {
          id: current,
          method: "audio." + calls[current - 1],
          progress: 100,
          status: "done",
          result,
        };
      }
      calls.push(name);
      current++;
      if (name === "narrate")
        scripts.push(args.script as Record<string, unknown>);
      if (name === "voice_save")
        profiles.push({
          id: profiles.length + 1,
          name: String(args.name),
          reference: true,
        });
      result =
        name === "list_voices"
          ? profiles
          : name === "voice_save"
            ? { voice: profiles.length }
            : { take: current };
      return { job: current };
    },
    async file(job, name) {
      assert.equal(job, current);
      return new File([], name);
    },
    async decode() {
      return {
        numberOfChannels: 1,
        length: 192000,
        sampleRate: 48000,
        duration: 4,
        getChannelData: () => new Float32Array(192000).fill(0.1),
      } as unknown as AudioBuffer;
    },
    async store(file, at) {
      return { name: file.name, at, key: crypto.randomUUID(), volume: 1 };
    },
    async encode() {
      return "fixture";
    },
  };
  return { io, calls, scripts, profiles };
}
const audition =
  "I could hear the first bus every morning long before anyone else woke up.";
test("Live Draft verifies both references, keeps the narrator off the actor's lips and binds timed sounds after review", async () => {
  const { io, scripts, calls } = fakeStudio();
  let p = acceptStage(
    beginBuild("A gate", true),
    {
      ...script,
      shots: [
        { ...beat, reference: audition, effect: "Latch", effectFrame: 24 },
        {
          ...beat,
          reference:
            "This is the last road out of town and there is no turning back.",
          narration: true,
          ambience: "Wind",
        },
        { ...beat, script: "Go." },
      ],
    },
    1,
  );
  p = approveBuild(acceptStage(p, { cast: [mina] }, 1));
  p = acceptStage(p, location, 1);
  for (let i = 0; i < 3; i++)
    p = acceptStage(
      p,
      { shot: { camera: i === 1 ? "Push" : "Still", x: i * 30 } },
      1,
    );
  assert.equal(p.build?.stage, "review");
  p = approveBuild(restore(p));
  assert.equal(p.build?.stage, "audio");
  for (let i = 0; i < 7; i++)
    p = restore(
      await recordTask(
        p,
        async (q) => {
          restore(q);
        },
        () => false,
        io,
      ),
    );
  assert.equal(p.build, undefined);
  assert.deepEqual(
    scripts.map((s) => s.voice),
    [undefined, undefined, 1, 2, 1],
  );
  assert.equal(calls.filter((n) => n === "export_audio").length, 2);
  assert.equal(p.narratorVoice, 2);
  assert.equal(p.assets.find((a) => a.name === "Mina")?.audioVoice, 1);
  const t = p.timelines[0];
  assert.deepEqual(
    t.cues?.map((c) => c.at),
    [0, 120, 240],
  );
  assert.equal(t.clips[0].scene.lipFrames?.length, 120);
  assert.equal(t.clips[1].scene.lipMode, "Off");
  assert.equal(t.clips[0].audioBindings?.[1].offset, 24);
  assert.equal(t.clips[1].audioBindings?.[1].loop, true);
  assert.equal(t.clips.flatMap((c) => c.audioBindings).length, 5);
});
test("Autonomous narration resumes its export ticket and refuses a removed voice before production", async () => {
  const { io, calls, profiles } = fakeStudio();
  let p = acceptStage(
    beginBuild("Hill", false, "Speech"),
    { ...script, shots: [{ ...beat, actor: null, reference: audition }] },
    1,
  );
  p = acceptStage(
    acceptStage(p, location, 1),
    { shot: { camera: "Still" } },
    1,
  );
  assert.equal(p.build?.stage, "audio");
  await assert.rejects(
    recordTask(
      p,
      async (q) => {
        if (q.build?.recording?.method === "speech_export") {
          p = restore(q);
          throw Error("restart");
        }
      },
      () => false,
      io,
    ),
    /restart/,
  );
  p = restore(
    await recordTask(
      p,
      async () => {},
      () => false,
      io,
    ),
  );
  assert.equal(calls.filter((c) => c === "speech_export").length, 1);
  profiles.length = 0;
  await assert.rejects(
    recordTask(
      p,
      async () => {},
      () => false,
      io,
    ),
    /Voice Lab/,
  );
  assert.equal(calls.filter((c) => c === "narrate").length, 1);
});
test("Effects-only draft skips casting and won't submit into a busy Audio Studio", async () => {
  const { io, calls } = fakeStudio();
  let p = acceptStage(
    beginBuild("Hill", false, "Effects"),
    { ...script, shots: [{ ...beat, actor: null, effect: "Gravel" }] },
    1,
  );
  p = acceptStage(
    acceptStage(p, location, 1),
    { shot: { camera: "Still" } },
    1,
  );
  await assert.rejects(
    recordTask(
      p,
      async () => {},
      () => false,
      { ...io, call: async () => [{ status: "pending" }] },
    ),
    /busy/,
  );
  const done = await recordTask(
    p,
    async () => {},
    () => false,
    io,
  );
  assert.deepEqual(calls, ["generate_sound_effect", "export_audio"]);
  assert.equal(done.build, undefined);
});
