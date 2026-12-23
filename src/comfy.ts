import { z } from "zod";
export const workflow = z
  .record(
    z.string().regex(/^[\w:.-]+$/),
    z.object({
      class_type: z.string().min(1),
      inputs: z.record(z.string(), z.unknown()),
    }),
  )
  .refine((g) => Object.keys(g).length > 0);
export function graph(
  text: string,
  prompt: string,
  reference: string,
  seed: number,
) {
  const data = workflow.parse(JSON.parse(text));
  if (!Number.isSafeInteger(seed) || seed < 0) throw Error("Invalid seed");
  for (const node of Object.values(data))
    for (const [key, value] of Object.entries(node.inputs)) {
      if (value === "$seed") node.inputs[key] = seed;
      if (value === "$prompt") {
        if (!prompt.trim()) throw Error("Enter a prompt");
        node.inputs[key] = prompt;
      }
      if (value === "$reference") {
        if (
          !reference.trim() ||
          reference.includes("..") ||
          /^[/\\]|:/.test(reference)
        )
          throw Error("Use a ComfyUI input-relative image name");
        node.inputs[key] = reference;
      }
    }
  return data;
}
const file = z.object({
  filename: z.string(),
  subfolder: z.string().default(""),
  type: z.enum(["output", "temp"]).default("output"),
});
export type Output = z.infer<typeof file>;
export function outputs(history: unknown, id: string) {
  const item = z.record(z.string(), z.unknown()).parse(history)[id];
  if (!item) return null;
  const data = z
    .object({
      status: z.object({ status_str: z.string() }).optional(),
      outputs: z
        .record(z.string(), z.record(z.string(), z.unknown()))
        .optional(),
    })
    .parse(item);
  if (data.status?.status_str === "error")
    throw Error("ComfyUI job failed. Inspect the local server log.");
  const files = Object.values(data.outputs ?? {}).flatMap((node) =>
    ["images", "gifs", "videos"].flatMap(
      (k) => z.array(file).safeParse(node[k]).data ?? [],
    ),
  );
  return files.filter((a) => /\.(png|webp|jpe?g|mp4|webm)$/i.test(a.filename));
}
