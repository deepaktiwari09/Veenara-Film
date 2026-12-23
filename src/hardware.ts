export const profiles = ["Responsive", "Balanced", "Throughput"] as const;
export type Profile = (typeof profiles)[number];
export function budget(profile: Profile, cores: number, gb?: number) {
  const low = gb !== undefined && gb <= 4;
  const share =
    profile === "Responsive" ? 0.3 : profile === "Balanced" ? 0.65 : 0.9;
  const threads = Math.max(1, Math.min(24, Math.floor(cores * share)));
  const memory = low
    ? 32
    : profile === "Responsive"
      ? 64
      : profile === "Balanced"
        ? 128
        : 192;
  return {
    threads,
    memory,
    proxy: low ? 24 : Math.min(96, memory),
    slice: profile === "Responsive" ? 10 : profile === "Balanced" ? 28 : 80,
  };
}
export function selected(): Profile {
  const saved = globalThis.window?.localStorage.getItem("studio.performance");
  return profiles.find((p) => p === saved) ?? "Balanced";
}
export function hardware() {
  const cores = navigator.hardwareConcurrency || 2;
  const gb = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return { cores, gb, ...budget(selected(), cores, gb) };
}
