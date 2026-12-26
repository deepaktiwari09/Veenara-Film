import test from "node:test";
import { reportSchema } from "../src/worldLink";
test("world reports exclude temporary direction and require ferry resources", () => {
  const r = {
    id: crypto.randomUUID(),
    title: "Rail closure",
    day: 40,
    kind: "Damaged",
  };
  assert.equal(reportSchema.safeParse(r).success, true);
  for (const kind of ["Camera", "Retake", "Ferry"])
    assert.equal(reportSchema.safeParse({ ...r, kind }).success, false);
  const ferry = {
    crew: "Eastbank crew",
    vessel: "Lotus",
    setup: 2,
    capacity: 60,
  };
  assert.ok(reportSchema.safeParse({ ...r, kind: "Ferry", ferry }).success);
  for (const bad of [{ setup: 1 }, { capacity: 0 }, { crew: "Lotus" }])
    assert.ok(
      !reportSchema.safeParse({
        ...r,
        kind: "Ferry",
        ferry: { ...ferry, ...bad },
      }).success,
    );
});
import assert from "node:assert/strict";
import {
  resolve,
  review,
  worldSchema,
  alignStem,
  visitSchema,
} from "../src/worldLink";
import { project } from "../src/model";
import { timelineSchema } from "../src/pack";
import { enforce } from "../src/creative";
import { wave } from "../src/engine/sound";
const route = {
  name: "Valley crossing",
  id: "bridge",
  parent: "",
  x: 40,
  y: 20,
  angle: 90,
  points: [
    [0, 0],
    [100, 0],
  ],
  kind: "Route",
};
const world = worldSchema.parse({
  id: "valley",
  revision: "one",
  details: {
    name: "Station",
    atlas: {
      places: [
        route,
        { ...route, id: "bay", name: "Bay", parent: "bridge", x: 5, y: 0 },
      ],
    },
    history: {
      calendar: "Station",
      days: 365,
      epoch: 1948,
      facts: ["Built", "Damaged", "Repaired"].map((kind, i) => ({
        id: String(i),
        kind,
        day: [10, 25, 30][i],
        title: kind,
        subject: "bridge",
        certainty: "Confirmed",
        source: "Log",
      })),
    },
    simulation: {
      crossing: "bridge",
      day: 40,
      collapse: 80,
      other: "",
      traffic: [],
    },
  },
});
test("historical and simulated visits are independent at the exact collapse boundary", () => {
  const before = JSON.stringify(world);
  assert.deepEqual(
    [9, 10, 25, 30].map((day) => resolve(world, day, 0, false).area[1].status),
    ["Not built", "Undated", "Damaged", "Undated"],
  );
  const flash = resolve(world, 20, 0, false).area;
  assert.equal(flash[1].y, 25);
  assert.deepEqual(
    review(world, flash, "bridge", "Train crosses [[Valley crossing]]"),
    [],
  );
  assert.equal(resolve(world, 40, 79, true).area[0].status, "Available");
  const now = resolve(world, 40, 80, true).area;
  const issues = review(
    world,
    now,
    "bridge",
    "Train crosses [[Valley crossing]] to [[Missing station]]",
  );
  assert.equal(issues.length, 2);
  assert.match(issues.join(" "), /Collapsed.*diversion/);
  assert.equal(resolve(world, 40, 80, false).area[0].status, "Available");
  assert.equal(JSON.stringify(world), before);
});
test("pack schema preserves both pins and environment locks prevent replacing them", () => {
  const p = project("Station");
  const v = visitSchema.parse({
    version: 1,
    id: "a",
    hash: "a".repeat(64),
    revision: "b",
    location: "bridge",
    name: "Station",
    place: "Valley",
    day: 20,
    tick: 0,
    continuity: "History",
    at: 0,
    label: "Flashback",
    request: "",
    audio: [],
  });
  p.timelines[0].worldVisits = [v, { ...v, day: 25, label: "Damage", at: 60 }];
  assert.deepEqual(
    timelineSchema.parse(p.timelines[0]).worldVisits,
    p.timelines[0].worldVisits,
  );
  p.locks = ["Environment"];
  const next = structuredClone(p);
  next.timelines[0].worldVisits = [];
  assert.throws(() => enforce(p, next), /locked/);
});
test("Sound millisecond residual plus Film frame offset preserves first and last stereo samples", () => {
  for (const n of [0, 1, 47, 48, 1599, 1600, 1601, 8318, 384000]) {
    const pad = n % 48,
      start = Math.floor(n / 48);
    const wav = wave(192000 + (pad ? 48 : 0));
    wav[44 + 4 * pad] = 123;
    wav[44 + 4 * (pad + 192000) - 1] = 42;
    const { frame, bytes } = alignStem(
      wav.buffer as ArrayBuffer,
      start,
      pad,
      n,
    );
    assert.equal(frame * 1600 + (bytes.indexOf(123, 44) - 44) / 4, n);
    assert.equal(bytes.at(-1), 42);
    assert.equal((bytes.length - 44) / 4 + frame * 1600, n + 192000);
    assert.throws(() =>
      alignStem(wav.buffer as ArrayBuffer, start, pad, n + 1),
    );
  }
});
