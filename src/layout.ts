import { z } from "zod";

export const spaces = ["Edit", "Write", "Assets", "Review"] as const;
export type Space = (typeof spaces)[number];
const layout = z.object({
  tab: z.enum([
    "Timeline",
    "Storyboard",
    "Script",
    "Catalog",
    "History",
    "Memory",
    "Quality",
  ]),
  agent: z.boolean(),
  left: z.int().min(220).max(640),
  right: z.int().min(280).max(640),
  bottom: z.int().min(208).max(540),
  library: z.boolean(),
  inspector: z.boolean(),
  compact: z.boolean(),
  guides: z.enum(["Off", "Thirds", "Safe area", "Both"]),
  zoom: z.int().min(1).max(32),
});
export type Layout = z.infer<typeof layout>;
const base: Layout = {
  tab: "Storyboard",
  agent: false,
  left: 264,
  right: 320,
  bottom: 224,
  library: true,
  inspector: true,
  compact: false,
  guides: "Off",
  zoom: 1,
};
export const defaults: Record<Space, Layout> = {
  Edit: base,
  Write: {
    ...base,
    tab: "Script",
    left: 390,
    right: 380,
    agent: true,
    compact: true,
  },
  Assets: { ...base, tab: "Catalog", left: 390 },
  Review: { ...base, tab: "Quality", inspector: false, compact: true },
};
export function loadLayouts(raw: string | null) {
  let data;
  try {
    data = JSON.parse(raw ?? "{}");
  } catch {
    data = {};
  }
  const active = z.enum(spaces).catch("Edit").parse(data?.active);
  const layouts = { ...defaults };
  for (const name of spaces) {
    const parsed = layout.safeParse(data?.layouts?.[name]);
    if (parsed.success) layouts[name] = parsed.data;
  }
  return { active, layouts };
}
export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(n)));
}
// Reserve the viewer before distributing spare width. Keep the saved preference
// intact when a window temporarily becomes too narrow for both docks.
export function fit(v: Layout, width: number, height: number) {
  const minLeft = v.tab === "Catalog" ? 285 : 220;
  const available = Math.max(width, 1000) - 76 - 350;
  const left = v.library
    ? clamp(v.left, minLeft, Math.min(640, available - (v.inspector ? 280 : 0)))
    : 0;
  const right = v.inspector
    ? clamp(v.right, 280, Math.min(640, available - left))
    : 0;
  const bottom = v.compact
    ? 88
    : clamp(v.bottom, 208, Math.min(540, height - 390));
  return { left, right, bottom };
}
export function ruler(frames: number, pixels: number) {
  const ideal = Math.ceil((frames * 95) / Math.max(1, pixels));
  const step =
    [1, 2, 5, 10, 15, 30, 60, 150, 300, 450, 900, 1800, 3600, 9000, 18000].find(
      (n) => n >= ideal,
    ) ?? Math.ceil(ideal / 18000) * 18000;
  return Array.from({ length: Math.ceil(frames / step) }, (_, i) => i * step);
}
export function parsePosition(text: string, frames: number) {
  const match = /^(\d+):([0-5]\d):([0-2]\d)$/.exec(text.trim());
  const f = match
    ? Number(match[1]) * 1800 + Number(match[2]) * 30 + Number(match[3])
    : /^\d+$/.test(text.trim())
      ? Number(text)
      : NaN;
  return f >= 0 && f < frames ? f : null;
}
