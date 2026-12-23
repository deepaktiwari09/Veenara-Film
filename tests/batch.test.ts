import test from "node:test";
import assert from "node:assert/strict";
import { project } from "../src/model";
import { runJob } from "../src/batch";
import { librarySchema } from "../src/pack";
test("Batch work stays isolated and failed jobs leave completed output intact", () => {
  const p = project("Pilot");
  p.planning = {
    ideas: [],
    seriesPlan: {
      universe: "Ocean",
      seasons: [
        {
          name: "First",
          arc: "Home",
          episodes: [
            {
              title: "Boat",
              cast: ["Kai"],
              premise: "Leave",
              consequence: "Gone",
            },
          ],
        },
      ],
    },
  };
  const copy = structuredClone(p);
  runJob(copy, 0, { kind: "Clip", prompt: "Run in a forest for 3 seconds" });
  runJob(copy, 0, { kind: "Variations", index: 1 });
  runJob(copy, 0, { kind: "Episode", season: 0, episode: 0 });
  const snapshot = structuredClone(copy);
  assert.throws(
    () => runJob(copy, 0, { kind: "Clip", prompt: "Wave for 600 seconds" }),
    /exceeds/,
  );
  assert.deepEqual(copy, snapshot);
  assert.equal(p.timelines.length, 1);
  const saved = librarySchema.parse({ projects: [copy], global: [] })
    .projects[0];
  assert.equal(saved.timelines[0].clips[1].takes?.length, 3);
  assert.equal(saved.timelines[1].name, "Boat");
});
