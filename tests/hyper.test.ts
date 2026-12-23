import test from "node:test";
import assert from "node:assert/strict";
import { explainer, hyperProject } from "../src/hyper";
import { project } from "../src/model";
test("HyperFrames escapes creator markup, aligns hosts and separates concurrent graphics", () => {
  const t = project("Video", true).timelines[0],
    items = explainer(t);
  items[0].text = "</script><img src=x>";
  items[1].at = 1;
  const result = hyperProject(t, items);
  assert.match(result.index, /data-track-index="2"/);
  assert.ok(!result.scenes[0].includes("<img"));
  assert.equal(JSON.parse(result.manifest)[0].text, items[0].text);
  result.scenes.forEach((s, i) =>
    assert.ok(s.includes(`window.__timelines["beat${i}"]`)),
  );
});
