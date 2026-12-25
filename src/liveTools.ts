import { z } from "zod";
import { briefSchema } from "./briefs";
const briefFields = briefSchema.omit({ id: true }).partial().strict();
const index = z.int().nonnegative(),
  text = z.string().trim().min(1),
  data = z.record(z.string(), z.unknown());
const project = { project: index },
  windowTarget = { project: index.optional() },
  timeline = { ...project, timeline: index.optional() },
  shot = { ...timeline, clip: index },
  asset = { ...project, asset: index, global: z.boolean().optional() };
const file = z.string().regex(/^[A-Za-z0-9_-]{1,80}\.vascene$/);
const tool = <T extends z.ZodRawShape>(description: string, shape: T) => ({
  description,
  schema: z.strictObject(shape),
});
export const liveTools = {
  audio_agent_status: tool(
    "Verify local Veenara Sound MCP discovery and client access.",
    {},
  ),
  audio_job_status: tool("Read an external Veenara Sound job and its result.", {
    job: z.int().positive(),
  }),
  import_audio_export: tool(
    "Copy a completed Veenara Sound speech_export or export_audio WAV job to this project's Catalog.",
    { ...project, job: z.int().positive(), name: text },
  ),
  link_audio_voice: tool(
    "Link a Veenara Sound Voice Lab ID to a project Character asset, or omit asset for the project narrator. Null unlinks.",
    {
      ...project,
      asset: index.optional(),
      voice: z.int().positive().nullable(),
    },
  ),
  list_audio_events: tool(
    "List selected clip audio, active windows in clip-relative frames, and script cues.",
    shot,
  ),
  assign_sound: tool(
    "Assign an existing project Sound asset to a clip, or set a reusable asset sound rule. Start offset is clip-relative; other offsets are event-relative. Speech recordings must fit the slot.",
    {
      ...timeline,
      clip: index.optional(),
      asset: index.optional(),
      sound: index,
      role: z.enum(["Dialogue", "Narration", "Effect", "Ambience"]),
      trigger: z
        .enum(["Start", "Interaction", "Contact", "Camera midpoint", "Release"])
        .optional(),
      offset: index.optional(),
      frames: z.int().positive().optional(),
      loop: z.boolean().optional(),
      volume: z.number().min(0).max(1).optional(),
      speaker: text.optional(),
      line: text.optional(),
    },
  ),
  studio_status: tool(
    "Inspect the dashboard or an open project window, selection, mode and work in progress.",
    windowTarget,
  ),
  list_projects: tool(
    "List saved projects and live creation stages in the dashboard. All indices are zero-based.",
    {},
  ),
  create_project: tool(
    "Create an empty editable project. Optionally supply an idea to run the staged Video Agent workflow.",
    {
      name: text.max(100),
      ratio: z.enum(["16:9", "9:16", "1:1", "4:5", "21:9", "4K"]).optional(),
      idea: text.optional(),
      audio: briefSchema.shape.audio,
    },
  ),
  open_project: tool(
    "Open or focus a project window. Call before editor tools.",
    { ...timeline, frame: index.optional() },
  ),
  build_status: tool(
    "Read a project's live outline, cast proposals and progress from the dashboard.",
    project,
  ),
  control_build: tool(
    "Pause or resume a staged project, retry a failed stage, or stop and keep the draft. Character approvals are made in Studio.",
    { ...project, action: z.enum(["pause", "resume", "retry", "keep"]) },
  ),
  list_templates: tool(
    "Discover built-in and saved prompt templates, optionally search by name or subject.",
    { search: z.string().optional() },
  ),
  create_template: tool(
    "Save a new editable custom dashboard template without generating a project. Returns its ID for use_template. Defaults: 60s, 16:9, Storytelling, Small cast, Medium.",
    { ...briefFields.shape, name: text, story: text },
  ),
  use_template: tool(
    "Start a staged project from a template by id. Overrides apply only to this project.",
    { id: text, overrides: briefFields.optional() },
  ),
  inspect_project: tool(
    "Read project brief, timelines, locks and catalog counts in the open editor.",
    project,
  ),
  update_project: tool(
    "Edit the project name, brief, series or creator profile.",
    {
      ...project,
      name: text.max(100).optional(),
      bible: z.string().optional(),
      series: z.string().optional(),
      profile: data.optional(),
    },
  ),
  create_timeline: tool("Add an empty timeline.", {
    ...project,
    name: text,
    ratio: text.optional(),
  }),
  inspect_timeline: tool(
    "Read shots, timing, script, audio, graphics and storyboard. Defaults to current timeline.",
    timeline,
  ),
  update_timeline: tool(
    "Set timeline properties: name, ratio, script, memory, board, captions, graphics, video, tracks, master, director, cues, comedy. Arrays replace that lane.",
    { ...timeline, changes: data },
  ),
  set_script: tool("Replace editable timeline script.", {
    ...timeline,
    script: z.string(),
  }),
  draft_storyboard: tool(
    "Generate editable boards from the timeline script and project catalog.",
    timeline,
  ),
  inspect_clip: tool(
    "Read a clip's full scene, animation, trim, effects, notes, origin and locks.",
    shot,
  ),
  append_clip: tool(
    "Append an animated shot. Supply scene fields or a descriptive prompt, or both.",
    { ...timeline, scene: data.optional(), prompt: text.optional() },
  ),
  update_clip: tool(
    "Revise a shot's scene fields, including character, camera, lighting, action, world, physics and XYZ space. Nested fields replace the whole value.",
    { ...shot, changes: data, note: text.optional() },
  ),
  edit_sequence: tool(
    "Ordered timeline operations. Split start is clip-relative; trim end is exclusive.",
    {
      ...timeline,
      edits: z
        .array(
          z.strictObject({
            operation: z.enum(["move", "split", "trim", "duplicate", "remove"]),
            index,
            to: index.optional(),
            start: index.optional(),
            end: index.optional(),
          }),
        )
        .min(1)
        .max(100),
    },
  ),
  apply_edits: tool(
    "Apply a validated Video Agent proposal as one undoable transaction. See describe_schema proposal.",
    {
      ...timeline,
      clip: index.optional(),
      proposal: data,
      note: text.optional(),
    },
  ),
  add_note: tool("Attach a frame-specific clip note.", {
    ...shot,
    frame: index,
    text,
  }),
  list_assets: tool(
    "Search project and global catalog by name, tags or kind.",
    { ...project, search: z.string().optional() },
  ),
  inspect_asset: tool(
    "Inspect a catalog asset, current design and placements.",
    asset,
  ),
  create_asset: tool(
    "Save a non-character preset from a clip or scene. For a new character use propose_character.",
    {
      ...timeline,
      clip: index.optional(),
      kind: z.enum([
        "Environment",
        "Lighting",
        "Prop",
        "Performance",
        "Camera",
        "Clip",
        "Story",
        "Timing",
        "Audio",
      ]),
      name: text,
      scene: data.optional(),
      global: z.boolean().optional(),
    },
  ),
  propose_character: tool(
    "Show a new or updated character design for human approval in the project window.",
    { ...project, name: text.max(48), look: data, asset: index.optional() },
  ),
  update_asset: tool(
    "Publish scoped asset fields or metadata. For character design changes use propose_character.",
    { ...asset, changes: data.optional(), details: data.optional() },
  ),
  place_asset: tool(
    "Apply catalog preset to clip, append a saved clip, or place sound at frame.",
    {
      ...asset,
      timeline: index.optional(),
      clip: index.optional(),
      frame: index.optional(),
    },
  ),
  item_history: tool(
    "Read messages and versions of one clip or catalog item.",
    {
      ...timeline,
      clip: index.optional(),
      asset: index.optional(),
      global: z.boolean().optional(),
    },
  ),
  restore_item: tool(
    "Undo, redo or restore a one-based version for one clip or asset.",
    {
      ...timeline,
      clip: index.optional(),
      asset: index.optional(),
      global: z.boolean().optional(),
      action: z.union([z.enum(["undo", "redo"]), z.int().positive()]),
    },
  ),
  project_history: tool(
    "List saved library revisions and current window undo/redo counts.",
    project,
  ),
  ask_agent: tool(
    "Send a workspace-level request to the configured Video Agent, following the current creative mode. Use UI controls for item chat.",
    { ...project, request: text },
  ),
  agent_status: tool(
    "Read current project agent progress, pending proposal and recent project chat.",
    project,
  ),
  cancel_agent: tool("Cancel the running workspace agent request.", project),
  history_action: tool("Undo or redo the last project-window transaction.", {
    ...project,
    action: z.enum(["undo", "redo"]),
  }),
  describe_schema: tool(
    "Discover valid inputs. Use field for a single scene property such as space, puppet, world, cameraMove or ensemble.",
    {
      type: z.enum([
        "scene",
        "proposal",
        "timeline",
        "board",
        "graphic",
        "space",
      ]),
      field: text.optional(),
    },
  ),
  quality_check: tool(
    "Inspect timeline quality issues and optionally audit XYZ visibility and collisions.",
    { ...timeline, spatial: z.boolean().optional() },
  ),
  preview_frame: tool(
    "Get an image of the animated source shot at a timeline frame. Does not include final compositing.",
    { ...timeline, frame: index, width: z.int().min(120).max(1280).optional() },
  ),
  playback: tool("Select timeline, seek, play or pause in the editor.", {
    ...timeline,
    frame: index.optional(),
    action: z.enum(["play", "pause", "seek"]),
  }),
  render_mp4: tool(
    "Queue a local MP4 export of a timeline snapshot. Keep this project window open.",
    timeline,
  ),
  render_status: tool(
    "List render jobs, progress, errors and output paths.",
    project,
  ),
  control_render: tool("Pause, resume or cancel a render job.", {
    ...project,
    job: index,
    action: z.enum(["pause", "resume", "cancel"]),
  }),
  export_scene: tool(
    "Save the open timeline to a new file in the shared Scenes folder.",
    { ...timeline, output: file },
  ),
  import_scene: tool(
    "Create a project from a shared .vascene, checking local media first.",
    { file },
  ),
  list_commands: tool(
    "Discover available workspace, studio, panel and editing commands.",
    project,
  ),
  run_command: tool(
    "Run one Studio command by exact label from list_commands.",
    { ...project, label: text },
  ),
  ui_inspect: tool(
    "Read visible Studio controls, text, values and IDs. Omit project for dashboard. Refresh IDs after each interaction.",
    windowTarget,
  ),
  ui_action: tool(
    "Act on a current UI control ID from ui_inspect. Use click, focus or set. Native file pickers, approvals and credentials require local interaction.",
    {
      ...windowTarget,
      id: text,
      action: z.enum(["click", "set", "focus"]),
      value: z.union([z.string(), z.boolean()]).optional(),
    },
  ),
  capture_canvas: tool(
    "Return an image of a visible preview canvas by UI control ID.",
    { ...windowTarget, id: text },
  ),
};
export type ToolName = keyof typeof liveTools;
export type LiveCall = {
  [K in ToolName]: { name: K; args: z.infer<(typeof liveTools)[K]["schema"]> };
}[ToolName];
export function parseCall(name: string, input: unknown): LiveCall {
  if (!Object.hasOwn(liveTools, name)) throw Error("Unknown Studio tool");
  return {
    name,
    args: liveTools[name as ToolName].schema.parse(input),
  } as LiveCall;
}
export function targetOf({ name, args }: LiveCall) {
  if (["build_status", "control_build", "open_project"].includes(name))
    return "main";
  return "project" in args && args.project !== undefined
    ? `project-${args.project}`
    : "main";
}
