import test from "node:test";
import assert from "node:assert/strict";
import { launchEpisode, linkedBrief } from "../src/series";
import { project } from "../src/model";
import { librarySchema } from "../src/pack";
test("Linked seasons carry consequences and reuse appearance without copying performance", () => {
  const p = project("Show"),
    t = p.timelines[0];
  Object.assign(t.clips[0].scene, {
    actor: "Lee",
    coat: "#0055aa",
    gait: "Run",
  });
  const series = {
    universe: "Island",
    seasons: [1, 2].map((n) => ({
      name: `Year ${n}`,
      arc: "Rebuild",
      episodes: [
        {
          title: `Part ${n}`,
          cast: ["Lee", "Sam"],
          premise: "Search",
          consequence: `Found ${n}`,
        },
      ],
    })),
  };
  launchEpisode(p, t, series, 1, 0);
  const restored = librarySchema.parse({ projects: [p], global: [] })
    .projects[0];
  const brief = linkedBrief(restored.planning?.seriesPlan, 1);
  assert.ok(brief && "previous" in brief);
  assert.equal(brief.previous, "Found 1");
  const clips = restored.timelines[1].clips;
  assert.equal(clips[0].scene.coat, "#0055aa");
  assert.equal(clips[0].scene.gait, undefined);
  assert.equal(clips[1].scene.actor, "Sam");
  assert.throws(
    () => launchEpisode(p, t, p.planning!.seriesPlan!, 1, 0),
    /unlinked/,
  );
});
