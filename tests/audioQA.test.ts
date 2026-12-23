import test from "node:test";
import assert from "node:assert/strict";
import { audioMeter } from "../src/audioQA";
import { id, project } from "../src/model";
test("Audio QA locates late dialogue, masking and full-scale samples independently", () => {
  const t = project("Listen").timelines[0],
    cueId = id();
  t.cues = [
    {
      id: cueId,
      at: 0,
      text: "Hello",
      role: "Kai",
      language: "en",
      direction: "",
    },
  ];
  t.tracks = [{ cueId, name: "Line", key: id(), volume: 1, at: 8 }];
  const m = audioMeter(t);
  m.sample(0, 8, 0.5);
  m.sample(1, 8, 0.6);
  const pcm = new Int16Array(32000);
  pcm[6401] = -32768;
  const flags = m.result(pcm).findings;
  for (const [code, frame] of [
    ["clip", 2],
    ["voice-sync", 8],
    ["masking", 8],
  ])
    assert.ok(flags.some((f) => f.code === code && f.frame === frame));
  assert.ok(
    audioMeter(t)
      .result(new Int16Array(32000))
      .findings.some((f) => f.code === "inaudible"),
  );
});
