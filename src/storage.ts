import { invoke, isTauri } from "@tauri-apps/api/core";
import { z } from "zod";
import { librarySchema } from "./pack";
import type { Library, Project } from "./model";
import { getCurrentWindow } from "@tauri-apps/api/window";

export type Revision = {
  id: number;
  label: string | null;
  created: number | null;
};
const settings = z.object({
  renderer: z.enum(["Skia Auto", "Skia CPU", "Canvas"]).catch("Skia Auto"),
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
  const data = JSON.parse(raw);
  const library = librarySchema.parse(data);
  // Before v0.5 assets had no IDs. Every window must see the same identity
  // until the first upgraded revision persists them.
  function identify(
    list: Library["global"],
    source: Library["global"],
    scope: number,
  ) {
    list.forEach((item, i) => {
      if (!source[i].id)
        item.id = `${scope.toString(16).padStart(8, "0")}-0000-4000-8000-${i.toString(16).padStart(12, "0")}`;
    });
  }
  identify(library.global, data.global, 0);
  library.projects.forEach((p, i) =>
    identify(p.assets, data.projects[i].assets, i + 1),
  );
  return library;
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
const label = isTauri() ? getCurrentWindow().label : "main";
export const slot = label.startsWith("project-")
  ? Number(label.slice(8))
  : null;
export const draftKey = "studio.pending.v2" + (slot === null ? "" : `.${slot}`);
export const refreshKey = "studio.library.revision";
const equal = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

// Projects are append-only slots. A window owns one slot, never a stale copy
// of its siblings. Shared edits are compared against the last local commit.
export function mergeWindow(
  base: Library,
  local: Library,
  latest: Library,
  index: number,
): Library {
  const before = base.projects[index],
    next = local.projects[index],
    remote = latest.projects[index];
  if (
    !before ||
    !next ||
    !remote ||
    (!equal(remote, before) && !equal(remote, next))
  )
    throw Error(
      "This project changed in another session. Pack your edits and reopen the project.",
    );
  const merged = { ...latest, projects: [...latest.projects] };
  merged.projects[index] = next;
  if (!equal(base.creator, local.creator)) {
    if (
      !equal(base.creator, latest.creator) &&
      !equal(local.creator, latest.creator)
    )
      throw Error(
        "Creator defaults changed elsewhere. Undo your local defaults change before saving.",
      );
    merged.creator = local.creator;
  }
  if (!equal(base.global, local.global)) {
    const assets = new Map(latest.global.map((a) => [a.id, a]));
    const prior = new Map(base.global.map((a) => [a.id, a]));
    const incoming = new Map(local.global.map((a) => [a.id, a]));
    for (const key of new Set([...prior.keys(), ...incoming.keys()])) {
      const was = prior.get(key),
        now = incoming.get(key);
      if (equal(was, now)) continue;
      if (!equal(assets.get(key), was) && !equal(assets.get(key), now))
        throw Error(
          "This global asset changed elsewhere. Undo your local asset change before saving.",
        );
      if (now) assets.set(key, now);
      else assets.delete(key);
    }
    merged.global = [...assets.values()];
  }
  return merged;
}
async function locked<T>(fn: () => Promise<T>) {
  return navigator.locks ? navigator.locks.request("studio-library", fn) : fn();
}
async function saveLatest(
  expected: number,
  library: Library,
  label: string | null,
  keep: number,
) {
  const revision = await invoke<number>("save", {
    expected,
    data: JSON.stringify(library),
    label,
    keep,
  });
  try {
    localStorage.setItem(refreshKey, String(revision));
  } catch {
    /* focus also refreshes the launcher */
  }
  return revision;
}
export async function latestLibrary() {
  const rows = await history();
  return { head: rows[0]?.id ?? 0, library: (await recover(rows))?.library };
}
export function appendProject(project: Project, keep: number) {
  return locked(async () => {
    const { head, library } = await latestLibrary();
    if (!library) throw Error("Open the dashboard to initialize your library.");
    library.projects.push(project);
    await saveLatest(head, library, null, keep);
    return library;
  });
}
// A result belongs to exactly one pending stage. Cancellation, retry or a
// concurrent approval invalidates every earlier response, even in another window.
export function commitBuild(
  index: number,
  base: Project,
  next: Project,
  keep: number,
) {
  return locked(async () => {
    const { head, library } = await latestLibrary();
    const remote = library?.projects[index];
    if (
      !library ||
      !remote?.build ||
      remote.build.id !== base.build?.id ||
      remote.build.version !== base.build.version
    )
      return;
    if (next.build)
      next = {
        ...next,
        build: { ...next.build, version: base.build.version + 1 },
      };
    library.projects[index] = next;
    const checked = librarySchema.parse(library);
    await saveLatest(head, checked, null, keep);
    return checked;
  });
}
export async function startup() {
  const rows = await history();
  const current = await recover(rows);
  const browser = !isTauri() && localStorage.getItem("studio");
  const library =
    current?.library ?? (browser ? parseLibrary(browser) : undefined);
  let base = library;
  const writer = new Writer(
    rows[0]?.id ?? 0,
    async (expected, data, label, keep) => {
      if (isTauri())
        return locked(async () => {
          const local = parseLibrary(data);
          if (slot === null || !base)
            return saveLatest(expected, local, label, keep);
          const { head, library: latest } = await latestLibrary();
          if (!latest) throw Error("Missing library");
          const merged = mergeWindow(base, local, latest, slot);
          const revision = await saveLatest(head, merged, label, keep);
          base = local;
          return revision;
        });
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
      if (slot !== null && library) {
        const project = pending.projects[slot];
        if (!project) throw Error("Missing pending project");
        pending = {
          ...library,
          projects: library.projects.map((p, i) => (i === slot ? project : p)),
        };
      }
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
