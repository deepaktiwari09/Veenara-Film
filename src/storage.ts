import { invoke, isTauri } from "@tauri-apps/api/core";
import { z } from "zod";
import { librarySchema } from "./pack";
import type { Library } from "./model";

export type Revision = {
  id: number;
  label: string | null;
  created: number | null;
};
const settings = z.object({
  adapter: z
    .enum(["opencode", "codex", "claude", "gemini", "stdin"])
    .catch("opencode"),
  program: z.string().catch("opencode"),
  model: z.string().catch(""),
  python: z.string().catch("python"),
  mode: z.enum(["Manual", "Assisted", "Autonomous"]).catch("Assisted"),
  retention: z.enum(["25", "100", "250", "500"]).catch("100"),
  muted: z.enum(["On", "Off"]).catch("Off"),
  resume: z.enum(["On", "Off"]).catch("On"),
});
export const defaultsForSettings = settings.parse({});
export function preferences(raw: string | null) {
  try {
    return settings.parse(JSON.parse(raw ?? "{}"));
  } catch {
    return defaultsForSettings;
  }
}
export function parseLibrary(raw: string): Library {
  return librarySchema.parse(JSON.parse(raw));
}
export async function history(): Promise<Revision[]> {
  return isTauri() ? invoke("history") : [];
}
export async function read(id: number) {
  return parseLibrary(await invoke<string>("read_revision", { id }));
}
export async function recover(rows: Revision[], get = read) {
  for (const row of rows) {
    try {
      return { library: await get(row.id), source: row.id };
    } catch (error) {
      if (!(error instanceof SyntaxError || error instanceof z.ZodError))
        throw error;
    }
  }
  if (rows.length)
    throw Error(
      "No readable version. The library has been preserved. Restore a backup of studio.sqlite.",
    );
}

// A single writer serializes IPC; only the newest pending autosave needs a write.
export class Writer {
  private sequence = 0;
  private chain = Promise.resolve();
  constructor(
    private head: number,
    private commit: (
      expected: number,
      data: string,
      label: string | null,
      keep: number,
    ) => Promise<number>,
  ) {}
  write(data: string, label: string | null, keep: number) {
    const order = ++this.sequence;
    const result = this.chain.then(async () => {
      if (!label && order !== this.sequence) return false;
      this.head = await this.commit(this.head, data, label, keep);
      return order === this.sequence;
    });
    this.chain = result.then(
      () => {},
      () => {},
    );
    return result;
  }
}
export const draftKey = "studio.pending.v2";
export async function startup() {
  const rows = await history();
  const current = await recover(rows);
  const browser = !isTauri() && localStorage.getItem("studio");
  const library =
    current?.library ?? (browser ? parseLibrary(browser) : undefined);
  const writer = new Writer(
    rows[0]?.id ?? 0,
    async (expected, data, label, keep) => {
      if (isTauri())
        return invoke<number>("save", { expected, data, label, keep });
      localStorage.studio = data;
      return expected + 1;
    },
  );
  const message =
    current && current.source !== rows[0].id
      ? `Recovered version #${current.source}. Newer data was unreadable. Save to create a new revision.`
      : "";
  const raw = localStorage.getItem(draftKey);
  let pending: Library | undefined;
  if (raw) {
    try {
      pending = parseLibrary(raw);
    } catch {
      return {
        library,
        writer,
        message: "Unreadable pending save. Opened the last committed library.",
        pending: undefined,
      };
    }
    if (JSON.stringify(pending) === JSON.stringify(library)) {
      localStorage.removeItem(draftKey);
      pending = undefined;
    }
  }
  return { library, writer, message, pending };
}
