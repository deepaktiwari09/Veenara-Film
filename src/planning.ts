import { z } from "zod";
import { researchSchema } from "./research";
import { seriesSchema } from "./series";
const text = z.string().max(4000);
export const ideaSchema = z.strictObject({
  id: z.uuid(),
  topic: text,
  audience: text,
  creator: text,
  need: text,
  angle: text,
  payoff: text,
  notes: text,
});
export const planningSchema = z.strictObject({
  seriesPlan: seriesSchema.optional(),
  research: researchSchema.optional(),
  ideas: z.array(ideaSchema).max(200),
  selected: z.uuid().optional(),
});
export type Planning = z.infer<typeof planningSchema>;
export type Idea = z.infer<typeof ideaSchema>;
export function selectedIdea(plan?: Planning) {
  return plan?.ideas.find((i) => i.id === plan.selected);
}
export function explore({ topic, audience, creator, need }: Idea) {
  const who = audience.trim() || "a first-time viewer",
    why = need.trim() || "understand the stakes",
    voice = creator.trim() || "the host";
  return [
    {
      angle: `What would ${who} get wrong about ${topic} on the first try?`,
      payoff: `Show ${voice} trying both approaches side by side. Which result helps ${who} ${why}?`,
    },
    {
      angle: `What changes if ${topic} disappears for one day?`,
      payoff: `Follow one person through the first consequence and reveal what they would have to replace.`,
    },
    {
      angle: `Can ${voice} explain ${topic} with a single object?`,
      payoff: `Let ${who} predict the outcome before the demonstration. Show the result in the same shot.`,
    },
    {
      angle: `Who benefits from ${topic}, and who pays the cost?`,
      payoff: `Trace one decision from each perspective. End with the choice that would help ${who} ${why}.`,
    },
  ];
}
