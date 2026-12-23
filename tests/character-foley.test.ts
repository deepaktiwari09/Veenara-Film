import test from "node:test";
import assert from "node:assert/strict";
import { trace } from "../src/foley";
import { project } from "../src/model";
import { performer } from "../src/director";
test("Foot emitter lands with the drawn gait and idle actors emit no steps", () => {
  const t = project("Run").timelines[0];
  assert.ok(!trace(t).csv.includes(".foot0"));
  const s = t.clips[0].scene;
  s.gait = "Run";
  s.accessory = "Pendant";
  t.director = {
    seed: 7,
    muted: [],
    performers: [{ ...performer(s.actor), shoes: "rubber" }],
  };
  const data = trace(t);
  const feet = data.csv
    .split("\n")
    .filter((l) => l.includes(".foot1,"))
    .map((l) => +l.split(",")[4]);
  assert.ok(feet[7] > 1.2 && feet[8] === 0);
  assert.match(data.csv, /head,.*?,3\n/);
  assert.match(JSON.stringify(data.config.actors), /rubber.*chain/);
});
