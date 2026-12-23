export type State =
  | "Queued"
  | "Running"
  | "Paused"
  | "Encoding"
  | "Complete"
  | "Cancelled"
  | "Failed";
export type Job = { id: number; name: string; state: State; detail: string };
export type Control = {
  signal: AbortSignal;
  progress: (text: string) => void;
  checkpoint: () => Promise<void>;
  encoding: () => void;
};
type Task = {
  settled?: (state: State) => void;
  job: Job;
  run: (control: Control) => Promise<string>;
  abort: AbortController;
  wake?: () => void;
};
export class RenderQueue {
  private tasks: Task[] = [];
  private active?: Task;
  private serial = 0;
  private history: Job[] = [];
  constructor(private publish: (jobs: Job[]) => void) {}
  private update() {
    this.publish(
      [...this.tasks.map((a) => a.job), ...this.history].map((j) => ({ ...j })),
    );
  }
  add(name: string, run: Task["run"], settled?: Task["settled"]) {
    const job: Job = { id: ++this.serial, name, state: "Queued", detail: "" };
    this.tasks.push({ job, run, abort: new AbortController(), settled });
    this.update();
    void this.pump();
    return job.id;
  }
  pause(id: number) {
    const a = this.tasks.find((t) => t.job.id === id);
    if (!a || !["Running", "Queued"].includes(a.job.state)) return;
    a.job.state = "Paused";
    this.update();
  }
  resume(id: number) {
    const a = this.tasks.find((t) => t.job.id === id);
    if (!a || a.job.state !== "Paused") return;
    a.job.state = a === this.active ? "Running" : "Queued";
    a.wake?.();
    this.update();
    void this.pump();
  }
  cancel(id: number) {
    const a = this.tasks.find((t) => t.job.id === id);
    if (!a || a.job.state === "Encoding") return;
    a.abort.abort();
    a.wake?.();
    if (a !== this.active) this.finish(a, "Cancelled", "");
  }
  private finish(a: Task, state: State, detail: string) {
    a.settled?.(state);
    this.tasks = this.tasks.filter((t) => t !== a);
    this.history = [{ ...a.job, state, detail }, ...this.history].slice(0, 20);
    if (this.active === a) this.active = undefined;
    this.update();
    void this.pump();
  }
  private async pump() {
    if (this.active) return;
    const a = this.tasks.find((t) => t.job.state === "Queued");
    if (!a) return;
    this.active = a;
    a.job.state = "Running";
    this.update();
    const signal = a.abort.signal;
    try {
      const path = await a.run({
        signal,
        progress: (text) => {
          a.job.detail = text;
          this.update();
        },
        checkpoint: async () => {
          while (a.job.state === "Paused" && !signal.aborted)
            await new Promise<void>((resolve) => (a.wake = resolve));
          signal.throwIfAborted();
        },
        encoding: () => {
          a.job.state = "Encoding";
          this.update();
        },
      });
      signal.throwIfAborted();
      this.finish(a, "Complete", path);
    } catch (e) {
      this.finish(
        a,
        signal.aborted ? "Cancelled" : "Failed",
        signal.aborted ? "" : String(e),
      );
    }
  }
}
