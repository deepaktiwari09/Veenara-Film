import test from "node:test";
import assert from "node:assert/strict";
import { project, id } from "../src/model";
import { castVoice, scriptCues, resolveVoice } from "../src/voices";
import { librarySchema } from "../src/pack";
import { enforce } from "../src/creative";
test("Casting is unique per role; non-spoken action advances cue timing and overrides survive", () => {
  const p = project("Voice"),
    t = p.timelines[0];
  t.script = "Hello\n[Door opens]\nKai: सुनो";
  t.cues = scriptCues(t);
  assert.equal(t.cues.length, 2);
  assert.equal(t.cues[1].at, 75);
  const voices = ["A", "B"].map((name) => ({
    id: id(),
    name,
    language: "Hindi",
    direction: "Warm",
    roles: ["Kai"],
  }));
  p.voices = castVoice(voices, "Kai", voices[1].id);
  assert.equal(resolveVoice(p.voices, t.cues[1])?.name, "B");
  t.cues[1].voice = voices[0].id;
  const restored = librarySchema.parse({ projects: [p], global: [] })
    .projects[0];
  assert.equal(
    resolveVoice(restored.voices!, restored.timelines[0].cues![1])?.name,
    "A",
  );
  p.locks = ["Audio"];
  restored.voices!.pop();
  assert.throws(() => enforce(p, restored), /Audio/);
});
