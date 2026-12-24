import test from "node:test";
import assert from "node:assert/strict";
import {
  runAudio,
  exportTake,
  takeList,
  type Client,
} from "../src/audioClient";
import { audioBinding, resolveBinding } from "../src/audioBindings";
import {
  id,
  project,
  placeAsset,
  revise,
  split,
  setClipAudio,
  type Asset,
} from "../src/model";
import { restoreItem } from "../src/itemEdits";
import { inspectPack, pack } from "../src/pack";
import { compile, importScene } from "../src/runtimeBridge";
import { parseCall } from "../src/liveTools";
import { mutateProject } from "../src/liveEdit";

test("Audio Agent uses the export job ID, waits for approval and does not resubmit", async () => {
  const methods: string[] = [],
    states = ["pending", "running", "done"];
  const client: Client = async (name, args) => {
    methods.push(name);
    if (name === "speech_export") {
      assert.deepEqual(args, { id: 39 });
      return { job: 143 };
    }
    assert.equal(args?.job, 143);
    return {
      id: 143,
      method: "audio.speech_export",
      progress: 0,
      status: states.shift(),
      result: "Output.wav",
    };
  };
  assert.equal(await exportTake("speech", 39, () => {}, client), 143);
  assert.deepEqual(methods, [
    "speech_export",
    "get_job_status",
    "get_job_status",
    "get_job_status",
  ]);
  assert.equal(
    takeList("effect", [{ id: 1, settings: { prompt: "door" } }])[0].name,
    "door",
  );
  assert.equal(
    takeList("speech", [{ id: 2, recipe: { source: "Hello" } }])[0].name,
    "Hello",
  );
});
test("Reject canceled, failed or cross-job replies rather than linking a stale take", async () => {
  for (const [id, status, error] of [
    [2, "canceled", /canceled/],
    [2, "failed", /missing model/],
    [3, "done", /different job/],
  ] as const) {
    await assert.rejects(
      runAudio(
        "list_voices",
        {},
        () => {},
        async (name) =>
          name === "list_voices"
            ? { job: 2 }
            : {
                id,
                method: "audio.list_voices",
                progress: 0,
                status,
                result: "missing model",
              },
      ),
      error,
    );
  }
});
test("Repositioning an interaction by 12 frames shifts contact by 19,200 samples and split preserves playback phase", () => {
  const p = project("Impact"),
    t = p.timelines[0],
    c = t.clips[0];
  const b = audioBinding.parse({
    name: "Impact",
    key: id(),
    role: "Effect",
    trigger: "Contact",
    offset: 2,
    frames: 60,
    loop: false,
    volume: 1,
  });
  assert.equal(resolveBinding(c, b), undefined);
  revise(c, { interaction: "Strike", cue: 5, duration: 24 }, "Hit");
  setClipAudio(c, [b]);
  const old = resolveBinding(c, b)!;
  revise(c, { cue: 17 }, "Delay");
  assert.equal((resolveBinding(c, b)!.at - old.at) * 1600, 19200);
  split(t.clips, 53);
  assert.deepEqual(resolveBinding(t.clips[0], b), {
    at: 43,
    inPoint: 0,
    count: 10,
  });
  assert.deepEqual(resolveBinding(t.clips[1], b), {
    at: 0,
    inPoint: 10,
    count: 50,
  });
  assert.throws(() =>
    audioBinding.parse({ ...b, role: "Dialogue", loop: true }),
  );
});
test("Placed audio survives asset edits, history, pack remapping and runtime import", async () => {
  const p = project("Environment"),
    t = p.timelines[0],
    c = t.clips[0];
  const key = id(),
    a: Asset = {
      id: id(),
      kind: "Environment",
      name: "Grove",
      scene: c.scene,
      audioBindings: [
        {
          key,
          name: "Leaves",
          role: "Ambience",
          offset: 0,
          loop: true,
          trigger: "Start",
          volume: 0.7,
        },
      ],
    };
  p.assets.push(a);
  placeAsset(t, 0, a, false, 0, 0, "Place");
  a.audioBindings![0].volume = 0.2;
  assert.equal(c.audioBindings![0].volume, 0.7);
  setClipAudio(c, []);
  const { entries, project: copy } = await inspectPack(
    await pack(p, async () => new Blob(["fixture"], { type: "audio/wav" })),
  );
  assert.equal(entries.length, 1);
  const target = copy.timelines[0].clips[0];
  restoreItem(target, "undo");
  assert.equal(target.audioBindings![0].key, entries[0][0]);
  assert.notEqual(target.audioBindings![0].key, key);
  const requested: string[] = [];
  const imported = await importScene(compile(copy.timelines[0]), async (key) =>
    requested.push(key),
  );
  assert.deepEqual(requested, [entries[0][0]]);
  assert.equal(imported.timelines[0].clips[0].audioBindings![0].volume, 0.7);
  restoreItem(target, "redo");
  assert.deepEqual(target.audioBindings, []);
});
test("MCP respects project and shot audio locks and never treats a voice reference as a playable sound", () => {
  const p = project("Voices"),
    lib = { projects: [p], global: [] },
    c = p.timelines[0].clips[0];
  p.assets.push(
    { kind: "Character", id: id(), name: "Lead", scene: c.scene },
    {
      kind: "Sound",
      id: id(),
      name: "Hit",
      scene: c.scene,
      sound: { key: id(), volume: 1 },
    },
  );
  const run = (name: string, input: object) =>
    mutateProject(
      parseCall(name, { project: 0, ...input }),
      structuredClone(lib),
      0,
      0,
      0,
    );
  assert.throws(
    () => run("assign_sound", { asset: 0, sound: 1, role: "Effect" }),
    /playable/,
  );
  c.locks = ["Audio"];
  assert.throws(
    () => run("assign_sound", { clip: 0, sound: 1, role: "Effect" }),
    /locked/,
  );
  p.locks = ["Audio"];
  assert.throws(
    () => run("link_audio_voice", { asset: 0, voice: 12 }),
    /locked/,
  );
});
