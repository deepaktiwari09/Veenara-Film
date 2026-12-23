import test from "node:test";
import assert from "node:assert/strict";
import { align, syncSpeech } from "../src/align";
import { faceAt } from "../src/engine/expression";
import { defaults } from "../src/model";
test("Timed closures, vowels and emphasis respect negative audio offsets", () => {
  const audio = new Float32Array(4800).fill(0.2);
  const data = align([audio], "me", {
    words: [{ text: "me", ms: 0 }],
    phones: [
      { text: "m", ms: 0 },
      { text: "i", ms: 34 },
    ],
  });
  const scene = { ...defaults, ...syncSpeech(data, -2, 10, "Angry") };
  assert.equal(faceAt(scene, 0).mouth, 0);
  assert.ok(faceAt(scene, 2).mouth! < 0.1);
  assert.equal(faceAt(scene, 3).mouth, 1);
  assert.equal(faceAt(scene, 3).behavior.mood, "Angry");
  assert.equal(faceAt(scene, 6).behavior.mood, defaults.mood);
  assert.equal(align([audio], "one two").words.length, 2);
  assert.equal(align([audio], "one two").phones.length, 6);
});
