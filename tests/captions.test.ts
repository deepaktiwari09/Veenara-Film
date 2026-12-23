import test from "node:test";
import assert from "node:assert/strict";
import { tokens, generateCaptions } from "../src/engine/captions";
import { project, id } from "../src/model";
test("Multilingual cues respect recording offsets and word events without splitting combining marks", () => {
  const t = project("Words").timelines[0],
    cueId = id();
  assert.deepEqual(tokens("पानी कहाँ गया?"), ["पानी ", "कहाँ ", "गया?"]);
  t.cues = [
    {
      id: cueId,
      role: "Kai",
      language: "hi",
      text: "पानी कहाँ गया?",
      at: 0,
      direction: "",
    },
  ];
  t.tracks = [
    {
      key: id(),
      at: 10,
      name: "Voice",
      volume: 1,
      cueId,
      alignment: {
        words: [
          { text: "पानी", ms: 0 },
          { text: "कहाँ", ms: 500 },
          { text: "गया", ms: 1000 },
        ],
        phones: [],
      },
    },
  ];
  assert.deepEqual(generateCaptions(t)[0].starts, [10, 25, 40]);
});
