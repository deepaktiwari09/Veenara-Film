export type ProxyMode = "Auto" | "Proxy" | "Original";
export class ProxyFrames {
  readonly frames: string[] = [];
  private used = 0;
  constructor(private limit = 96 * 1024 * 1024) {}
  add(data: string) {
    const bytes = data.length * 2;
    if (this.used + bytes > this.limit)
      throw Error("Proxy memory limit reached");
    this.frames.push(data);
    this.used += bytes;
  }
  pick(frame: number, mode: ProxyMode, moving: boolean) {
    return mode === "Proxy" || (mode === "Auto" && moving)
      ? this.frames[frame]
      : undefined;
  }
}
