import test from "node:test";
import assert from "node:assert/strict";
import { payload, type Settings } from "../src/speech";
import { id } from "../src/model";
test("Speech adapters preserve multilingual text, limit Drama inputs and combine direction for local APIs", () => {
  const c = {
    id: id(),
    role: "Kai",
    language: "hi",
    text: "नमस्ते!",
    at: 0,
    direction: "Soft",
  };
  const v = {
    id: id(),
    name: "Lead",
    roles: ["Kai"],
    language: "en",
    direction: "Fast",
  };
  const s: Settings = {
    adapter: "Drama 3",
    port: 8188,
    model: "local",
    voice: "",
    speed: 1.2,
    job: "qa",
    seed: 7,
  };
  assert.deepEqual(payload(c, v, s).prompt?.["1"].inputs, {
    text: c.text,
    job_id: "qa",
    seed: 7,
  });
  assert.throws(() => payload(c, v, { ...s, job: "" }));
  const body = payload(c, v, { ...s, adapter: "Local speech API" });
  assert.equal(body.language, "hi");
  assert.equal(body.instructions, "Fast. Soft");
  assert.equal(body.voice, "Lead");
});
