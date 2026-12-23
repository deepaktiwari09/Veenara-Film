import { z } from "zod";
export const performerSchema = z.object({
  name: z.string(),
  mass: z.number().min(5).max(250),
  shoes: z.enum(["boots", "rubber", "leather", "skin"]),
  fabric: z.enum(["Auto", "cotton", "leather", "denim", "rain"]),
  breathing: z.boolean(),
  blinks: z.boolean(),
});
export const directorSchema = z.object({
  bed: z
    .enum([
      "Auto",
      "rain",
      "night",
      "forest",
      "laboratory",
      "ocean",
      "city",
      "village",
      "desert",
      "office",
      "factory",
      "wind",
      "cave",
      "underwater",
    ])
    .optional(),
  surface: z
    .enum(["Auto", "wood", "tile", "metal", "dirt", "glass", "rubber"])
    .optional(),
  impacts: z.boolean().optional(),
  performers: z.array(performerSchema),
  muted: z.array(z.string()),
  seed: z.int(),
});
export type Director = z.infer<typeof directorSchema>;
export type Performer = z.infer<typeof performerSchema>;
export function performer(name: string): Performer {
  return {
    name,
    mass: 70,
    shoes: "boots",
    fabric: "Auto",
    breathing: true,
    blinks: false,
  };
}
