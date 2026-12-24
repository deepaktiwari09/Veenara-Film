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
