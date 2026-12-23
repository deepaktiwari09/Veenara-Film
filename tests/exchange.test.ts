import test from "node:test";
import assert from "node:assert/strict";
import { exchangeFiles } from "../src/exchange";
import { project, total } from "../src/model";
test("Exchange conforms cuts to flattened media and preserves exclusive ranges and escaped names", () => {
  const t = project("Demo", true).timelines[0];
  t.clips[0].start = 2;
  t.clips[0].end = 34;
  t.clips[0].scene.title = "A & <B>";
  const out = exchangeFiles(t);
  const [video, audio] = JSON.parse(out.otio).tracks.children;
  assert.equal(video.children[1].source_range.start_time.value, 32);
  assert.equal(audio.children[0].source_range.duration.value, total(t.clips));
  assert.match(out.xml, /A &amp; &lt;B&gt;/);
  assert.match(out.edl, /00:00:01:02/);
});
