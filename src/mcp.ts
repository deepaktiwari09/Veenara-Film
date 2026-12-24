import { z } from "zod";
import { readFileSync, writeFileSync, lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { generate } from "./generate";
import { compile } from "./runtimeBridge";
import { validate, type Runtime } from "./engine/runtime";
import { ratios, total, project } from "./model";
import { graphic } from "./engine/graphics";
import { liveTools } from "./liveTools";

const file = z.string().regex(/^[A-Za-z0-9_-]{1,80}\.vascene$/);
const input = {
  list_scenes: z.strictObject({}),
  inspect_scene: z.strictObject({ file }),
  create_scene: z.strictObject({
    output: file,
    name: z.string().trim().min(1).max(80),
    ratio: ratios,
    prompts: z.array(z.string().trim().min(1).max(4000)).min(1).max(200),
  }),
  edit_scene: z.strictObject({
    file,
    output: file,
    operations: z
      .array(
        z.discriminatedUnion("op", [
          z.strictObject({
            op: z.literal("trim"),
            index: z.int().nonnegative(),
            start: z.int().nonnegative(),
            end: z.int().positive(),
          }),
          z.strictObject({ op: z.literal("graphic"), design: graphic }),
          z.strictObject({
            op: z.literal("direct"),
            index: z.int().nonnegative(),
            camera: z.enum(["Push", "Pull", "Still", "Pan"]),
            zoom: z.number().min(0.6).max(2),
          }),
        ]),
      )
      .min(1)
      .max(200),
  }),
};
const descriptions: Record<keyof typeof input, string> = {
  list_scenes: "List runtime scenes in the shared directory.",
  inspect_scene:
    "Validate and summarize a runtime scene, with zero-based shot indices.",
  create_scene:
    "Generate an editable sequence from ordered shot descriptions. Writes a new .vascene.",
  edit_scene:
    "Apply ordered edits to a new .vascene copy. Trim uses exclusive source end frames at 30fps.",
};
function summary(t: Runtime) {
  return {
    name: t.name,
    ratio: t.ratio,
    frames: total(t.clips),
    graphics: t.graphics?.length ?? 0,
    shots: t.clips.map(({ scene, start, end }, index) => ({
      index,
      title: scene.title,
      start,
      end,
      camera: scene.camera,
      zoom: scene.zoom,
    })),
  };
}
function execute(root: string, name: string, args: unknown) {
  function load(key: string) {
    const path = join(root, key),
      s = lstatSync(path);
    if (!s.isFile() || s.size > 32 * 1024 * 1024)
      throw Error("Expected a regular scene up to 32 MiB");
    return validate(JSON.parse(readFileSync(path, "utf8")));
  }
  function save(key: string, t: Runtime) {
    const data = JSON.stringify(validate(t));
    if (Buffer.byteLength(data) > 32 * 1024 * 1024)
      throw Error("Scene too large");
    writeFileSync(join(root, key), data, { flag: "wx" });
    return { file: key, ...summary(t) };
  }
  switch (name) {
    case "list_scenes":
      input.list_scenes.parse(args);
      return {
        files: readdirSync(root, { withFileTypes: true })
          .filter((f) => f.isFile() && file.safeParse(f.name).success)
          .map((f) => f.name),
      };
    case "inspect_scene":
      return summary(load(input.inspect_scene.parse(args).file));
    case "create_scene": {
      const a = input.create_scene.parse(args),
        t = project(a.name).timelines[0];
      t.name = a.name;
      t.ratio = a.ratio;
      t.clips = [];
      for (const prompt of a.prompts)
        t.clips.push(generate(prompt, t, []).shot);
      return save(a.output, compile(t));
    }
    case "edit_scene": {
      const a = input.edit_scene.parse(args),
        t = load(a.file);
      for (const op of a.operations) {
        if (op.op === "graphic") {
          (t.graphics ??= []).push(op.design);
          continue;
        }
        const c = t.clips[op.index];
        if (!c) throw Error("Unknown shot");
        if (op.op === "trim") {
          c.start = op.start;
          c.end = op.end;
        } else {
          if (c.media) throw Error("Cannot direct imported footage");
          Object.assign(c.scene, {
            camera: op.camera,
            zoom: op.zoom,
            direction: "Manual",
            flight: "Off",
            cameraMove: "Off",
          });
        }
      }
      return save(a.output, t);
    }
    default:
      throw Error("Unknown tool");
  }
}
export function rpc(root: string, value: unknown, live = false) {
  const request = z
    .object({
      jsonrpc: z.literal("2.0"),
      method: z.string(),
      id: z.union([z.number(), z.string()]).optional(),
      params: z.record(z.string(), z.unknown()).optional(),
    })
    .safeParse(value);
  if (!request.success)
    return {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid request" },
    };
  const { id, method, params } = request.data;
  if (id === undefined) return;
  const base = { jsonrpc: "2.0", id };
  if (method === "initialize") {
    const version = String(params?.protocolVersion);
    return {
      ...base,
      result: {
        protocolVersion: [
          "2024-11-05",
          "2025-03-26",
          "2025-06-18",
          "2025-11-25",
        ].includes(version)
          ? version
          : "2025-11-25",
        capabilities: { tools: {} },
        serverInfo: { name: "video-agent-studio", version: "2.0.0" },
      },
    };
  }
  if (method === "ping") return { ...base, result: {} };
  if (method === "tools/list")
    return {
      ...base,
      result: {
        tools: [
          ...Object.entries(input).map(([name, schema]) => ({
            name,
            description: descriptions[name as keyof typeof input],
            inputSchema: z.toJSONSchema(schema),
          })),
          ...(live
            ? Object.entries(liveTools).map(([name, tool]) => ({
                name,
                description: tool.description,
                inputSchema: z.toJSONSchema(tool.schema),
              }))
            : []),
        ],
      },
    };
  if (method !== "tools/call")
    return { ...base, error: { code: -32601, message: "Unknown method" } };
  try {
    const data = execute(root, String(params?.name), params?.arguments ?? {});
    return {
      ...base,
      result: {
        structuredContent: data,
        content: [{ type: "text", text: JSON.stringify(data) }],
      },
    };
  } catch (e) {
    return {
      ...base,
      result: { isError: true, content: [{ type: "text", text: String(e) }] },
    };
  }
}
