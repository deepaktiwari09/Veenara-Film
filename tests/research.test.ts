import test from "node:test";
import assert from "node:assert/strict";
import { rankedSources, verify, type Research } from "../src/research";
import { id } from "../src/model";
test("Evidence review checks quote text, disagreement and distinct publishers", () => {
  const sources = ["Agency", "Agency", "University"].map((publisher) => ({
    id: id(),
    title: "Survey",
    locator: "p. 5",
    publisher,
    excerpt: "The tide\nrose.",
  }));
  const c: Research["claims"][number] = {
    text: "The tide rose",
    reviewed: false,
    links: sources.map((s) => ({
      source: s.id,
      quote: "tide rose",
      stance: "Supports",
    })),
  };
  assert.equal(verify(c, sources), "Ready for review");
  c.reviewed = true;
  assert.equal(verify(c, sources), "Creator verified");
  c.links[2].stance = "Contradicts";
  assert.equal(verify(c, sources), "Disputed");
  c.links.pop();
  assert.equal(verify(c, sources), "Single publisher");
  c.links[0].quote = "invented";
  assert.equal(verify(c, sources), "Check citations");
  sources[1].title = "ज्वार भाटा";
  assert.equal(rankedSources("ज्वार", sources)[0].i, 1);
});
