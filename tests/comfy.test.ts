import test from "node:test";
import assert from "node:assert/strict";
import { graph, outputs } from "../src/comfy";
test("Comfy API binding preserves links and reads only requested job media", () => {
  const text = JSON.stringify({
    1: { class_type: "LoadImage", inputs: { image: "$reference" } },
    2: {
      class_type: "Sampler",
      inputs: { image: ["1", 0], seed: "$seed", text: "$prompt" },
    },
  });
  const g = graph(text, "rain", "boards/a.png", 7);
  assert.deepEqual(g[2].inputs, { image: ["1", 0], seed: 7, text: "rain" });
  assert.throws(() => graph(text, "rain", "../a.png", 7));
  assert.throws(() => graph('{"nodes":[]}', "", "", 1));
  assert.equal(outputs({}, "abc"), null);
  assert.deepEqual(
    outputs(
      { abc: { outputs: { 1: { gifs: [{ filename: "cut.webm" }] } } } },
      "abc",
    ),
    [{ filename: "cut.webm", type: "output", subfolder: "" }],
  );
});
