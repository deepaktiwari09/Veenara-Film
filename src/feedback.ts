import { z } from "zod";
const percent = z.number().min(0).max(100);
export const region = z
  .strictObject({ x: percent, y: percent, w: percent, h: percent })
  .refine((r) => r.w > 0 && r.h > 0 && r.x + r.w <= 100 && r.y + r.h <= 100);
export const feedbackSchema = z.strictObject({
  frame: z.int().min(0).max(17999),
  target: z.string(),
  area: region.optional(),
  comment: z.string().trim().min(1).max(3000),
  resolved: z.boolean(),
});
export type Feedback = z.infer<typeof feedbackSchema>;
export function area(a: number[], b: number[]) {
  const [x, y] = a.map((v, i) => Math.min(v, b[i]));
  return region.safeParse({
    x,
    y,
    w: Math.abs(a[0] - b[0]),
    h: Math.abs(a[1] - b[1]),
  }).data;
}
export function request(f: Feedback) {
  return `Revise the selected clip at source frame ${f.frame}. Target: ${f.target}. ${f.area ? `Region (% from top left, width and height): ${JSON.stringify(f.area)}.` : ""} Preserve unrelated elements. ${f.comment}`;
}
