import { useState } from "react";
import { get } from "idb-keyval";
import { collect, inspectPack, pack, refs } from "./pack";
import type { Project, Asset } from "./model";
export function Portability({ p, global }: { p: Project; global: Asset[] }) {
  const [message, say] = useState(""),
    [busy, lock] = useState(false);
  async function run(action: () => Promise<string>) {
    lock(true);
    say("Checking dependencies…");
    try {
      say(await action());
    } catch (e) {
      say(String(e));
    } finally {
      lock(false);
    }
  }
  async function build(download: boolean) {
    const copy = collect(p, global);
    const files = new Map(
      refs(copy).map((a) => [a.key, "name" in a ? String(a.name) : a.key]),
    );
    let bytes = 0;
    const missing: string[] = [];
    for (const [key, name] of files) {
      const file = await get<Blob>(key);
      if (!file?.size) missing.push(name);
      else bytes += file.size;
    }
    if (missing.length)
      throw Error(`Relink in Recovery Engine: ${missing.join(", ")}`);
    if (download) {
      const file = await pack(copy);
      await inspectPack(file);
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download =
        "Studio-" +
        p.name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").slice(0, 80) +
        ".vagent";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    }
    return `${download ? "Verified pack" : "Dependencies ready"} · ${copy.timelines.length} timelines · ${copy.assets.length - p.assets.length} global assets collected · ${files.size} media · ${(bytes / 1048576).toFixed(2)} MiB`;
  }
  return (
    <details>
      <summary>Project Portability</summary>
      <fieldset disabled={busy}>
        <button onClick={() => void run(() => build(false))}>
          Check dependencies
        </button>
        <button onClick={() => void run(() => build(true))}>
          Collect and verify portable pack
        </button>
        <label>
          Inspect without importing
          <input
            type="file"
            accept=".vagent"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file)
                void run(async () => {
                  const result = await inspectPack(file);
                  return `${result.project.name} · ${result.entries.length} media · ${result.integrity ? "SHA-256 verified" : "Legacy pack · structural checks only"}`;
                });
            }}
          />
        </label>
      </fieldset>
      <p role="status">{message}</p>
    </details>
  );
}
