import { createInterface } from "node:readline";
import { realpathSync, statSync } from "node:fs";
import { rpc } from "./mcp";
if (!process.argv[2]) throw Error("Supply a shared scene directory");
const root = realpathSync(process.argv[2]);
if (!statSync(root).isDirectory()) throw Error("Expected directory");
for await (const line of createInterface({ input: process.stdin })) {
  try {
    const response = rpc(root, JSON.parse(line));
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
