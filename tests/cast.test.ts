import test from "node:test";
import assert from "node:assert/strict";
import { checkCast } from "../src/character";
import { castActor } from "../src/engine/cast";
import { beatAt } from "../src/engine/cast";
import { parts } from "../src/engine/castOptions";
import type { Painter } from "../src/engine/animation";
import {
  blankProject,
  defaults,
  revise,
  schema,
  type Scene,
} from "../src/model";
import { nextClip } from "../src/setup";
import { execute } from "../src/creative";
import { parseLibrary } from "../src/storage";
import { clip, id, type Asset } from "../src/model";
import { evaluateFrame } from "../src/engine/frame";
import { trace } from "../src/foley";
import { panels } from "../src/boards";
import { produce } from "../src/production";
import { characterQA } from "../src/characterQA";

const scene = schema.parse({
  ...defaults,
  actor: "Nila",
  puppet: {
    age: 32,
    body: "Tall",
    head: "Oval",
    hair: "WildLong",
    beard: "None",
    eyes: "Round",
    brows: "Thick",
    nose: "Long",
    glasses: "Round",
    hat: "None",
    outfit: "Flight",
    shoes: "Boots",
    prop: "None",
    personality: "Careful",
    pants: "#292840",
    accent: "#ffa960",
    shoeColor: "#442233",
    height: 1,
    stride: 1,
    tempo: 1,
  },
});
test("Solved grip drives insert, key and spatial emitter; source beats release it and run", () => {
  const s = schema.parse({
    ...scene,
    frames: 90,
    prop: "None",
    camera: "Still",
    direction: "Insert",
    attention: "Prop",
    lightRig: "Prop",
    castBeats: [
      {
        frame: 0,
        action: "Wave",
        mood: "Happy",
        view: "Left34",
        prop: "Torch",
      },
      {
        frame: 30,
        action: "Run",
        mood: "Happy",
        view: "Right34",
        prop: "None",
      },
    ],
  });
  const frame = (f: number) => evaluateFrame(s, f, 1920, 1080);
  const { position: p, view, light } = frame(11);
  assert.equal(p.rig?.hand, 0);
  assert.equal(view.x, light?.x);
  assert.equal(view.y, light?.y);
  assert.notEqual(view.x, frame(15).view.x);
  assert.equal(frame(30).light, null);
  assert.ok(render(s, 11).length);
  const t = blankProject("Rig").timelines[0];
  t.clips = [clip(s)];
  const rows = trace(t)
    .csv.split("\n")
    .map((row) => row.split(","));
  const held = rows.filter((r) => r[2] === "held0_Torch");
  assert.equal(held.length, 30);
  assert.ok(Math.abs(Number(held[11][3]) - view.x) < 0.001);
  assert.ok(Math.abs(Number(held[11][4]) + view.y) < 0.001);
  const foot = rows.filter((r) => r[2] === "a0.foot0").map((r) => Number(r[4]));
  assert.ok(foot.slice(0, 30).every((y) => y <= 1.2));
  assert.ok(foot.filter((y, i) => y <= 1.2 && foot[i - 1] > 1.2).length >= 2);
  assert.deepEqual(frame(11).position.rig, p.rig);
});
test("Production retains reviewed ordering, versioned cast, environment and annotations", async () => {
  const t = blankProject("Show").timelines[0];
  const assets: Asset[] = [
    { id: id(), name: "Nila", kind: "Character", scene },
    {
      id: id(),
      name: "Arun",
      kind: "Character",
      scene: { ...scene, actor: "Arun" },
    },
    {
      id: id(),
      name: "Courtyard",
      kind: "Environment",
      scene: { ...scene, setting: "Forest" },
    },
  ];
  t.script = "Nila looks up.\nArun enters the courtyard.";
  t.board = panels(t, assets).reverse();
  t.board[0].note = "Hold the reaction";
  assets[0].scene = { ...scene, puppet: { ...scene.puppet!, hair: "Bald" } };
  const run = () =>
    produce(
      t,
      2,
      500,
      new AbortController().signal,
      () => {},
      undefined,
      assets,
    );
  const result = await run();
  assert.deepEqual(
    result.clips.map((c) => c.scene.actor),
    ["Arun", "Nila"],
  );
  assert.equal(result.clips[0].scene.setting, "Forest");
  assert.ok(result.clips[0].notes.includes("Hold the reaction"));
  assert.equal(result.clips[1].scene.puppet?.hair, "WildLong");
  assert.equal(result.clips[1].origins?.Character?.asset, assets[0].id);
  t.script = "Changed dialogue.";
  await assert.rejects(run(), /rebuild the storyboard/);
});
test("Character QA separates temporary held items from modular identity changes", () => {
  const t = blankProject("Review").timelines[0];
  t.clips = [clip(scene), clip({ ...scene, heldItem: "Tube" })];
  assert.deepEqual(characterQA(t).findings, []);
  t.clips[1] = clip({
    ...scene,
    puppet: { ...scene.puppet!, body: "Round", hair: "Bald", outfit: "Police" },
  });
  assert.deepEqual(
    characterQA(t)
      .findings.map((f) => f.code)
      .sort(),
    ["character-anatomy", "character-identity", "character-wardrobe"],
  );
});
function render(s: Scene, f = 17) {
  const log: unknown[] = [];
  let depth = 0;
  const c = new Proxy({} as Painter, {
    get:
      (_, k) =>
      (...args: unknown[]) => {
        if (k === "save") depth++;
        if (k === "restore") depth--;
        assert.ok(depth >= 0);
        for (const v of args.flat())
          if (typeof v === "number") assert.ok(Number.isFinite(v));
        log.push([k, ...args]);
      },
  });
  castActor(c, s, f, null);
  assert.equal(depth, 0);
  return JSON.stringify(log);
}
test("C++ cast geometry changes with direction, styling, expression and timing, independent of playback order", () => {
  const start = render(scene);
  for (const list of [
    parts.View.map((angle) => ({ ...scene, angle })),
    parts.Mood.map((expressionName) => ({ ...scene, expressionName })),
    parts.Hair.map((hair) => ({
      ...scene,
      puppet: { ...scene.puppet!, hair },
    })),
  ]) {
    assert.equal(new Set(list.map((s) => render(s))).size, list.length);
  }
  for (const acting of parts.Action) render({ ...scene, acting });
  assert.notEqual(
    render({ ...scene, acting: "Walk" }),
    render({
      ...scene,
      acting: "Walk",
      puppet: { ...scene.puppet!, personality: "Lazy" },
    }),
  );
  assert.equal(render(scene), start);
});
test("Catalog rejects incomplete designs; named shots preserve a versioned identity under lock", () => {
  const a = { kind: "Character" as const, name: "Nila", look: scene };
  assert.throws(
    () => checkCast([{ ...a, look: { actor: "Lena" } }], "long hair"),
    /Incomplete/,
  );
  assert.throws(
    () =>
      checkCast(
        [
          {
            ...a,
            look: { ...scene, puppet: { ...scene.puppet!, hair: "Bald" } },
          },
        ],
        "loves her long hair",
      ),
    /long hair/,
  );
  checkCast([a], "long hair");
  const p = blankProject("Cast"),
    t = p.timelines[0];
  execute(p, 0, -1, { message: "cast", assets: [a] }, "cast");
  const c = nextClip(
    {
      shot: {
        actor: a.name,
        castMode: "On screen",
        title: "Beat",
        camera: "Still",
        frames: 90,
        script: "",
        hair: "#ffffff",
        acting: "Wave",
      },
    },
    t,
    p.assets,
  );
  t.clips.push(c);
  assert.equal(c.scene.hair, scene.hair);
  assert.equal(c.origins?.Character?.asset, p.assets[0].id);
  c.locks.push("Character");
  revise(c, { expressionName: "Thinking" }, "performance");
  assert.throws(
    () => revise(c, { puppet: { ...scene.puppet!, hair: "Short" } }, "change"),
    /locked/,
  );
  const saved = parseLibrary(JSON.stringify({ projects: [p], global: [] }));
  assert.deepEqual(
    saved.projects[0].timelines[0].clips[0].scene.puppet,
    scene.puppet,
  );
});
test("Performance cues seek independently, inherit the preceding mood and reject out-of-order frames", () => {
  const beats = [
    { frame: 0, action: "Scratch", mood: "Smug", prop: "None", view: "Front" },
    {
      frame: 51,
      action: "DoubleTake",
      mood: "Shocked",
      prop: "None",
      view: "Right34",
    },
  ];
  const s = schema.parse({ ...scene, castBeats: beats });
  assert.equal(beatAt(s, 50).beat.action, "Scratch");
  assert.equal(beatAt(s, 51).previous.mood, "Smug");
  const end = render(s, 62);
  assert.notEqual(render(s, 30), end);
  assert.equal(render(s, 62), end);
  assert.throws(() => schema.parse({ ...s, castBeats: [...beats].reverse() }));
});
