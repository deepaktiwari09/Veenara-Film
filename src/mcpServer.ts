import { createInterface } from "node:readline";
import {
  realpathSync,
  statSync,
  lstatSync,
  readFileSync,
  writeFileSync,
  renameSync,
  rmSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { liveTools, parseCall, targetOf } from "./liveTools";
import { validate } from "./engine/runtime";
import { rpc } from "./mcp";
if (!process.argv[2]) throw Error("Supply a shared scene directory");
const root = realpathSync(process.argv[2]);
const bridge = process.argv[3] ? realpathSync(process.argv[3]) : undefined;
async function forward(name: string, args: unknown) {
  const call = parseCall(name, args);
  const key = join(bridge!, `${targetOf(call)}-${crypto.randomUUID()}`);
  const expires = Date.now() + 15000;
  let scene;
  if (call.name === "import_scene") {
    const path = join(root, call.args.file),
      s = lstatSync(path);
    if (!s.isFile() || s.size > 32 * 1024 * 1024)
      throw Error("Expected a regular .vascene up to 32 MiB");
    scene = validate(JSON.parse(readFileSync(path, "utf8")));
  }
  const request = JSON.stringify({ ...call, scene, expires });
  if (Buffer.byteLength(request) > 34 * 1024 * 1024)
    throw Error("Request too large");
  try {
    writeFileSync(key + ".tmp", request, { flag: "wx" });
    renameSync(key + ".tmp", key + ".request");
    while (!existsSync(key + ".reply")) {
      if (Date.now() > expires && existsSync(key + ".request"))
        throw Error(
          "Studio window unavailable. Open Studio and the requested project first.",
        );
      if (Date.now() > expires + 90000)
        throw Error(
          "Studio response timed out. Inspect the project before retrying.",
        );
      await delay(75);
    }
    const { data, error } = JSON.parse(readFileSync(key + ".reply", "utf8"));
    if (error) throw Error(error);
    if (call.name === "export_scene") {
      const raw = JSON.stringify(validate(data));
      if (Buffer.byteLength(raw) > 32 * 1024 * 1024)
        throw Error("Scene too large");
      writeFileSync(join(root, call.args.output), raw, { flag: "wx" });
      return { file: call.args.output };
    }
    return data;
  } finally {
    for (const ext of [".tmp", ".request", ".reply"])
      rmSync(key + ext, { force: true });
  }
}
async function dispatch(msg: any) {
  if (
    !bridge ||
    msg?.jsonrpc !== "2.0" ||
    msg.method !== "tools/call" ||
    msg.id === undefined ||
    !Object.hasOwn(liveTools, msg.params?.name)
  )
    return rpc(root, msg, !!bridge);
  try {
    const data = await forward(msg.params.name, msg.params.arguments ?? {});
    const result = data?.png
      ? { content: [{ type: "image", mimeType: "image/png", data: data.png }] }
      : {
          structuredContent: data,
          content: [{ type: "text", text: JSON.stringify(data) }],
        };
    return { jsonrpc: "2.0", id: msg.id, result };
  } catch (e) {
    return {
      jsonrpc: "2.0",
      id: msg.id,
      result: { isError: true, content: [{ type: "text", text: String(e) }] },
    };
  }
}
if (!statSync(root).isDirectory()) throw Error("Expected directory");
for await (const line of createInterface({ input: process.stdin })) {
  try {
    const response = await dispatch(JSON.parse(line));
    if (response) console.log(JSON.stringify(response));
  } catch {
    console.log(
      JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error" },
      }),
    );
  }
}
