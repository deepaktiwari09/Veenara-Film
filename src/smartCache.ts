import { createStore, get, set, clear } from "idb-keyval";
import { FrameCache } from "./regeneration";
import { hardware } from "./hardware";
let memory = new FrameCache(hardware().memory * 1024 * 1024);
const disk = createStore("vas-render-v1", "frames");
// Direct-mapped slots bound persistent data even across concurrent project windows.
async function slot(key: string) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(key),
  );
  return new DataView(hash).getUint16(0) % 2048;
}
export const cache = {
  resize(mib: number) {
    memory = new FrameCache(mib * 1024 * 1024);
  },
  get count() {
    return memory.size;
  },
  async get(key: string | null) {
    if (!key) return;
    const hit = memory.get(key);
    if (hit) return hit;
    try {
      const saved = await get<{ key: string; data: string }>(
        await slot(key),
        disk,
      );
      if (saved?.key === key && saved.data.startsWith("/9j/")) {
        memory.put(key, saved.data);
        return saved.data;
      }
    } catch {
      /* Optional disk cache. */
    }
  },
  async put(key: string | null, data: string) {
    if (!key) return;
    memory.put(key, data);
    if ((key.length + data.length) * 2 > 512 * 1024) return;
    try {
      await set(await slot(key), { key, data }, disk);
    } catch {
      /* Storage pressure must not fail an export. */
    }
  },
  async clear() {
    memory.clear();
    await clear(disk);
  },
};
