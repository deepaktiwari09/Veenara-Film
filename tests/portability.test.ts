import test from "node:test";
import assert from "node:assert/strict";
import { collect, pack, inspectPack } from "../src/pack";
import { project, id, defaults, type Asset } from "../src/model";
test("Collect localizes shared assets once and verifies media before any import", async () => {
  const p = project("世界", true),
    asset = id(),
    key = id();
  const a: Asset = {
    id: asset,
    kind: "Character",
    name: "Mira",
    scene: defaults,
  };
  for (const c of p.timelines[0].clips)
    c.origins = { Character: { asset, global: true, version: 1 } };
  p.timelines[0].tracks = [{ key, name: "voice", volume: 1, at: 0 }];
  const copy = collect(p, [a]);
  assert.equal(copy.assets.length, p.assets.length + 1);
  assert.ok(p.timelines[0].clips[0].origins?.Character?.global);
  assert.equal(
    copy.timelines[0].clips[1].origins?.Character?.asset,
    copy.assets.at(-1)?.id,
  );
  const file = await pack(
    copy,
    async () => new Blob(["audio"], { type: "audio/wav" }),
  );
  const checked = await inspectPack(file);
  assert.equal(
    checked.entries[0][0],
    checked.project.timelines[0].tracks?.[0].key,
  );
  assert.notEqual(checked.entries[0][0], key);
  await assert.rejects(
    inspectPack(new Blob([file.slice(0, -1), "x"])),
    /checksum/,
  );
  assert.throws(() => collect(p, []), /Missing global/);
});
test("VAS1 legacy migration verifies structure and retains existing environment protection", async () => {
  const p = project("Old");
  p.locks = ["Environment"];
  delete p.independentLighting;
  const raw = new TextEncoder().encode(
    JSON.stringify({ version: 1, project: p, files: [] }),
  );
  const prefix = new Uint8Array([86, 65, 83, 49, 0, 0, 0, 0]);
  new DataView(prefix.buffer).setUint32(4, raw.length, true);
  const parsed = await inspectPack(new Blob([prefix, raw]));
  assert.equal(parsed.integrity, undefined);
  assert.ok(parsed.project.locks?.includes("Lighting"));
});
