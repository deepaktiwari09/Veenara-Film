import { z } from "zod";
const source = z.strictObject({
  id: z.uuid(),
  title: z.string().max(300),
  locator: z.string().max(1500),
  publisher: z.string().max(300),
  excerpt: z.string().max(30000),
});
const evidence = z.strictObject({
  source: z.uuid(),
  quote: z.string().max(3000),
  stance: z.enum(["Supports", "Contradicts", "Context"]),
});
const claim = z.strictObject({
  text: z.string().max(3000),
  links: z.array(evidence).max(50),
  reviewed: z.boolean(),
});
export const researchSchema = z.strictObject({
  sources: z.array(source).max(200),
  claims: z.array(claim).max(300),
});
export type Research = z.infer<typeof researchSchema>;
type Claim = z.infer<typeof claim>;
const normalize = (s: string) => s.trim().replace(/\s+/gu, " ");
export function verify(c: Claim, sources: Research["sources"]) {
  const publishers = new Set<string>();
  let conflict = false;
  for (const link of c.links) {
    const s = sources.find((s) => s.id === link.source);
    if (
      !s?.locator.trim() ||
      !s.title.trim() ||
      !s.publisher.trim() ||
      !normalize(link.quote) ||
      !normalize(s.excerpt).includes(normalize(link.quote))
    )
      return "Check citations";
    if (link.stance === "Contradicts") conflict = true;
    if (link.stance === "Supports")
      publishers.add(normalize(s.publisher).toLowerCase());
  }
  if (conflict) return "Disputed";
  if (!publishers.size || !c.text.trim()) return "Unverified";
  if (publishers.size < 2) return "Single publisher";
  return c.reviewed ? "Creator verified" : "Ready for review";
}
export function rankedSources(text: string, sources: Research["sources"]) {
  const terms = new Set(text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []);
  return sources
    .map((s, i) => {
      const words = new Set(
        (s.title + " " + s.excerpt).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu),
      );
      return { i, score: [...terms].filter((t) => words.has(t)).length };
    })
    .sort((a, b) => b.score - a.score);
}
