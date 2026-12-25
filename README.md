# Veenara Film by OpenSchooler

New exports use Documents → Veenara Film. Earlier exports stay in Documents → Video Agent Studio. The application identifier and browser storage keys remain stable so existing libraries stay accessible.

Desktop animation editor built with Tauri 2, React, TypeScript and Rust. This is an early Windows-tested build, with a separate Windows bridge to an installed `animate-true-shorts` director. The editor's real-time canvas renderer runs independently of that bridge.

## Try the studio

1. Windows builds from v0.95 bundle FFmpeg and FFprobe and include the WebView2 bootstrapper. Earlier releases and other platforms need FFmpeg and FFprobe (including libx264 and AAC) on PATH. Model runtimes, the C++ skill and compilers are separate.
2. A fresh library starts empty. Choose **New project** to open a zero-shot timeline. Add the first shot, generate a clip, import video or start with a script. Play with Space, step with the arrows, drag shots to reorder, split at the playhead or trim by source frame in Inspector → Timing. Frames start at zero and trim out is exclusive. All timelines are 30 fps.
3. Click the project name to start another project. Use the plus next to the timeline name to start a new episode or duplicate the current edit. Choose an aspect ratio in the viewer. Save characters, environments, props and whole clips to a project or global catalog. These are snapshots; edits won't silently change other clips.
4. Use **Script** for the project bible and episode text. Append lines as shots to build a rough cut. Edit caption text per shot; caption timing is evenly distributed, not word-aligned. In **Catalog**, import MP4 or WebM for a new shot, or add audio at the playhead. Imported tracks have start-frame and volume controls. Codec support depends on the webview; check notices for unsupported audio.
5. **History** restores previous inspector takes and shows notes. The undo/redo stack is session-local. **Quality** links to suspect frames. Review all cuts, caption readability and the mix before delivery.
6. **Export timeline MP4** writes under the OS Documents folder → `Veenara Film`. Export snapshots the edit, writes temporary JPEG frames and stereo PCM, then encodes, counts frames and decodes the full output. Allow disk space for frames. The current limit is ten minutes, with shorter sequences recommended. Cancel is available during frame generation.

## Modular cast

### Directing a shared set

**Relay throws.** After a paired Pass or Catch, open **Supporting cast → performer → Prop relay**. Enable **Catch the scene prop** and choose a catch frame and flight length. Leave at least four frames after each catch before the next launch. The planner sorts by catch time; conflicting throws stay inactive and appear in Staging review. Agent Repair can propose a new schedule for review if the shot has room and Performance is unlocked. Reapply Story journey after retiming. A script such as `[Asha passes the lantern to Ravi, then Ravi throws it to Mira, then Mira tosses it to Dev.]` uses catalog names. One object follows the solved grips and gravity arcs, including camera, prop lighting and contact events. Each supporting performer can receive once. These authored trajectories do not bounce off intervening scenery.

**Garment motion.** A 5×5 panel mesh follows the chest with pinned shoulders, stretch and diagonal constraints and cut-dependent stiffness. Wind and Fabric motion affect the mesh and scarf. Zero Fabric motion pins them to the cut. This is a local 2D simulation, without garment self-collision.

**Quality Inspector.** At exchanges, releases, midpoints, catches and supporting reactions, Visual QA renders the shot with and without the subject. A low pixel contribution near the projected grip or face prompts review. These 320-pixel source-shot comparisons precede timeline overlays and grading. An independent hold detector flags 15 identical composited frames within a shot. Intentional crops and holds still need a creative decision.

1. Build two people in **Catalog**. Character Studio exposes separate shirt, jacket, jacket color, trousers, neckwear, footwear and headwear controls on the modular rig. These overlay the base outfit. Existing designs use the original cut until edited.
2. In **Storyboard Studio**, select a second performer or mention full catalog names in an action line, e.g. `[Asha passes the lantern to Ravi as Mira watches.]`. The local planner recognizes a limited English action vocabulary, supported prop names and named catalog sets. Confirm the proposed roles. A Pass or Catch needs a scene prop; the handoff suppresses personal handheld items. High five uses bare palms. The lead and partner handle the contact. **Supporting cast** adds up to 32 versioned performers with independent movement, scale, foreground placement, action, view, expression and reaction timing. Each has separate joint traces. The modular scarf uses a six-link constrained chain driven by chest motion and wind; fabric motion also controls jacket hem sway. Set fabric motion to zero to pin the fabric.
3. **Direct and review with Video Agent** sends the panel descriptions and acting information to the configured provider. It can propose framing, acting beats, lighting and reaction cues and supply review notes. Check the draft, restore it or save it explicitly. This is a script and staging review, not computer vision. **Quality → Staging review** checks selected frames and flags possible missed contacts, unsafe face framing, repeated blocking and short reaction holds.
4. In **World Builder**, select a material and optionally assign a circular collision radius in local units. Released props respond to parented, moving solids. The same proxies can shade a receiver under the active key. A zero radius disables contact. **World Continuity → Continue final world** copies the last visible, time-mapped local transforms into editable destinations without replaying the same drift. Snapshots remain independent; reapply after changing the source. Video Agent's next-clip format accepts `continueSet` and `partnerName`.
5. For a visible, unparented solid with a positive collision radius, enable **Simulate gravity and impacts instead of drift**. Set initial horizontal and vertical velocity in stage units per second and relative mass. Circular bodies share the stage floor and walls at ±390, exchange momentum and carry their children. Continue final world transfers position and velocity into the next shot. The released scene prop responds to these bodies without pushing them back.
6. In **Timeline → Continuous Cinema**, choose **Story journey**, extend the range and preview the contact, reaction and cut. Explicit supporting reactions at least six frames from the edges and main focus can widen the framing. Avoidance checks the camera center against foreground proxies on every displayed frame. Replan after changing blocking or timing. Supports 200 shots, 600 marks, 18,000 frames and no speed remapping. **Staging review** flags skipped contacts, off-frame supporting responses and position jumps over 25 units for matching world objects.

**Storyboard tools & integrations → Storyboard Studio** matches dialogue speakers and full names in action or narration against the project catalog. A named environment can establish the location for subsequent panels. Review the cast and set on each panel, then save. **Production Automation** reads that saved order, annotations and design snapshots, including their character version references. Rebuild explicitly to adopt new designs or changed script lines. If no board exists, production drafts one from the script. This is name matching, not inference of arbitrary locations or multiple simultaneous performers. A custom panel with no visible subject needs a cast member or a set.

The source-frame evaluator samples the C++ skeleton for both sides of the body, the current grip and the active accessory. With no separate staged prop, **Track prop**, **Insert**, prop lighting and prop effects follow the held item. A separately staged prop takes targeting priority. The director trace retains the accessory separately and derives foot contacts from sole height. Regenerate the director pass after timing or acting changes. Character QA compares modular identity, proportions and wardrobe separately from temporary held items.

In **Catalog**, describe a character to Video Agent, choose **Prepare cast from script** and send the request, or build a character manually. Review the turnaround and expressions before applying an agent proposal. Character proposals require review even in Autonomous mode. A character response missing the modular design or palette gets one correction attempt. For existing projects, old drawings still use their original renderer.

**Edit character** changes a design and publishes a new version. Save PNG exports the displayed sheet; Save character JSON exports the editable look with its catalog ID. Apply a character to a selected clip, or use its exact project asset name in **Storyboard → New clip**. A named match pins the asset ID and version and copies the design into the clip. Publishing later versions does not overwrite approved shots. Lock Character to protect the design; use **Timeline → Inspector → Cast direction** to change acting, expressions, turn, or a temporary prop. Add beats at the playhead for successive actions. Each beat runs until the next one.

The `cast/` C++ human rig is adapted from `animate-true-shorts` and compiled to WebAssembly. Its painter feeds the same Canvas and Skia paths used for preview and export. `node scripts/cast.mjs` rebuilds the checked-in module and part choices after C++ edits (Clang with wasm32 and wasm-ld; set `CAST_CXX` to the clang++ path). No compiler is needed to use the studio.

## Dashboard and independent project windows

**Storyboard +** opens Video Agent. Describe what happens next and choose **Generate clip**. Assisted mode lets you play, regenerate or add the result. Autonomous mode appends the result directly. The new clip follows the last shot even if you were inspecting an earlier one. Select a storyboard card to reveal **Delete clip**. Undo restores a deleted clip, including the last one.

For an existing timeline use **Video Agent → Direct all shot visuals**. Optionally enter a direction brief first. This requests one visual revision per animated shot (up to 100), skipping imported video. In Assisted mode review the proposal before applying. Incomplete coverage, script, audio or timing edits and lock violations block the batch.

Video Agent can draw original vector sets and props for each brief. It places named drawings on independent depth planes, with editable motion and camera directions. **World Builder** edits the layers, geometry, travel and spin. Inspector → Environment → **Custom** hides built-in scenery; Character → **Off screen** hides the performer and hand prop for cutaways. Existing projects retain their original visuals until revised.

Dashboard setup checks for empty custom inserts and repeated staging. An invalid draft can trigger one corrective provider request. Assisted mode previews shot images before creation. The sparkle button pauses the decorative animation; the elapsed clock and status reflect the actual request. Direction checks are not a substitute for reviewing rendered motion, recorded voice, sound and delivery.

Open **Settings → Video Agent** to select a provider, working mode and executable. OpenCode reads available chat models and their variants from the local CLI. Choose a model first, then a supported variant such as Medium or High. Older CLIs that only list model names use the model default. Refresh after changing a custom executable or signing in. Test CLI version checks the executable without making a model request.

The desktop app starts on Home. Choose **New project** for a name and format, **Open .vagent** to import a copy, or click a preview to resume. Search by name and sort by recent activity or title. Set an optional display name in Settings to personalize the greeting. Turn off **Resume timeline** to start each project at its first frame.

Every project has a separate editor window. Click Home in an editor to bring the dashboard back, even if you closed it. Selecting an already open project focuses its window. Each editor has its own playhead, workspace, undo stack, pending draft and agent request. Closing a window cancels its running agent. You can keep editing in the others.

Autosaves merge the active project into the latest library, retaining other windows' edits. Global assets and creator defaults are shared. Reopen an editor to refresh its copy of these resources. Conflicting changes to the same shared asset or creator defaults are rejected; undo the conflicting change or pack your local project before reopening. Named checkpoints capture the entire library.

### Start from an idea

Choose a prompt example or write your own. Press Enter to send, Shift+Enter for a line break. The configured CLI receives the idea, creator defaults and a new-project schema. The result includes a project title, brief, format, timeline, script and up to 50 editable shots. Studio creates reusable character, environment and prop presets from their first appearances. **Assisted** shows the setup for approval; **Autonomous** opens a validated project immediately. Manual mode requires no CLI. Invalid or cancelled responses create no project.

## Studio Experience

Select **Timeline** in the left sidebar for the clip list, preview, inspector and editing tracks. **Storyboard**, **Catalog** and **Script** are full-page views with Video Agent pinned on the right, even before adding a shot. Each view keeps its own unsent prompt per timeline. Script and Catalog requests are restricted to writing the script and creating assets respectively. The top-bar workspaces remember their last view, keeping the project and playhead in place.

Drag the dividers beside the viewer or above the timeline. Keyboard users can tab to a divider and use the arrow keys. Use the panel buttons to hide either side, the timeline chevron for a compact scrubber, or **F** for temporary focus mode. Each workspace remembers its panels, sizes, active tools, guides and timeline zoom on this device. The reset button restores just the current workspace. Layout changes do not create project revisions or travel in `.vagent` files.

Use **Guides** to show thirds, a central 80% safe area, or both. Magnify the viewer up to 300% and scroll to inspect detail. These controls affect the preview only. The timeline has a separate zoom from Fit to 32×. The ruler uses minutes, seconds and frames at 30 fps. Click the timecode to jump to an exact frame.

| Shortcut | Action |
|---|---|
| Ctrl/Cmd+K | Search commands, timelines and shots. Use ↑/↓ and Enter to choose. |
| G | Go to a zero-based frame or `MM:SS:FF`, e.g. `00:08:16` for frame 256 |
| Space / M | Play or pause / mute preview |
| ← / → | Step one frame; hold Shift for one second |
| Home / End | First / last frame |
| F / Esc | Toggle focus / leave focus |
| + / − / 0 | Zoom timeline in / out / fit |
| S / Ctrl/Cmd+D | Split at playhead / duplicate selected shot |
| Ctrl/Cmd+Z / Ctrl/Cmd+Shift+Z | Undo / redo |

Text fields and other input controls keep their native editing keys. Choose **Commands** to access actions while a field has focus.

## Studio Core · saving and recovery

The desktop app stores library states in `studio.sqlite` in the app data directory (`com.deepaktiwari09.videoagentstudio`). On first upgrade, Studio makes a `studio.before-v2-*.sqlite` backup of a legacy database before migrating its revision table. Keep that backup if you might return to v0.1.0. Do not open a migrated database with v0.1.0; that build prunes named checkpoints as ordinary saves.

- Committed edits autosave. Click the save status or press Ctrl/Cmd+S to save immediately. Check for **Saved locally** before closing. **Retry save** indicates a write failure. If another window saved first, pack your project before reopening to avoid losing your edits.
- Open **Versions** to name a library checkpoint. Select a version, then a project to restore as a separate copy. The active library and global catalog are not rolled back. Named versions remain outside automatic pruning. Settings controls how many autosaves to retain (25–500, default 100), whether to start muted and whether to resume the previous timeline.
- At startup, Studio skips invalid JSON or invalid project structures, reports the recovered revision and preserves the original records until normal pruning. A pending save that differs from the database offers recovery or discard. Pending drafts are best effort, limited by webview storage. Large projects can still commit directly to SQLite. An unreadable database file requires a backup; close Studio before replacing it.
- Imported media resides in webview IndexedDB. Use **Projects → Pack current project with media** to download a `.vagent` backup. Open a copy to restore it. Only project assets, timelines and their referenced imports travel with the file; global presets, CLI settings and external director sources stay local. Do not clear webview data without a backup.

## Asset Manager

Open **Catalog** to manage the current project and global library. Choose a shot and preset type, then **Project** or **+ Global**. Character, Environment, Prop, Performance, Camera, Story, Timing and Audio capture inspector groups; **Clip** saves the whole shot with its source range. **Audio** is a volume preset. **Sound** stores a reusable imported audio source and level.

- **Import & audio tracks** adds video as a clip and audio at the playhead. Both create project assets. Use **Save sound preset** to capture an existing track from an earlier project. Preview sounds by expanding their cards.
- Search by name, type, description, media name or tags. Filter by library, type, Favorites, Unused or Archived. Open a card to edit its name, comma-separated tags and description. Archive hides an asset from active use and agent context; choose Archived to bring it back. Archiving preserves history and media.
- **New version from selected shot** publishes a snapshot. For sounds, choose a timeline track instead. Restoring an earlier snapshot creates a new version. Name, tags, description and favorite status belong to the asset, not individual versions. Duplicate or copy between libraries for independent histories.
- **Placed in** jumps to shots and tracks that used the asset, including the version placed. These are snapshots: changing a preset never rewrites existing shots. Usage tracks placements since v0.5.0, not visual matches or historical use before tracking was available. Global usage spans local projects.
- Project packs include project asset versions and their media, even when archived. Global presets stay on this device; copy them into the project to transfer their histories. Existing v0.4.0 projects load in v0.5.0. Open projects containing Sound assets in v0.5.0 or newer.

## Creative Intelligence

Open **Memory → Creator** to set audience, language, tone, visual direction and standing rules for this library. **Project** overrides individual fields; leave a field blank to inherit. Use **Active preferences** to check the result. Creator defaults stay in the local library. Project overrides, the bible, series canon, timeline and shot memory, locks and plans travel with `.vagent` projects. Older libraries open with these fields unset.

The configured CLI receives effective preferences and continuity context when you send a request. Ask it to remember a decision, for example “Remember for the series that Mira keeps her glasses.” The proposal field `remember` accepts an array of `{ "scope": "series", "decision": "Mira keeps her glasses" }` entries. Scopes are `project` (bible), `series`, `timeline` and `clip`.

Written rules guide model output. **Project locks** enforce changes across all timelines, including manual edits. Character, Environment and other shot groups protect existing shots, including against removal. Sequence freezes shot order, additions, removals and timeline creation. Bible protects the project profile, bible and series canon. Script, Format and Catalog protect timeline scripts, aspect ratios and project assets respectively. Unlock in Memory before editing protected values.

### Run a plan

1. Select an anchor shot. In **Video Agent**, describe a goal and choose **Plan** for up to eight tasks. **Send** remains a single request.
2. In Assisted mode, review and apply the plan, then choose **Run next step** and review each proposal. Autonomous mode starts immediately and waits for each accepted revision to save before continuing. Each step is a separate CLI request. Manual mode keeps agent requests disabled.
3. A locked, out-of-scope or unchanged result leaves the step pending. Cancel stops the active request. After interruption or restart, select the plan shot and resume explicitly. **Clear plan** removes the checklist while keeping applied work. Review the resulting timeline: Studio checks for the requested type of change, not creative quality.

## Video Agent

Open Settings and specify a trusted executable (on Windows use a real `.exe`, not a shell alias), adapter, and optional model ID. Authenticate externally. Test CLI version checks process launch, not model access. Prompts include project context, shot data and brief history. The selected CLI can send this context to its configured provider and operates with its own permissions. Studio validates its JSON responses, not the CLI's internal tool use.

Choose an adapter in Settings. Each remembers its program and model locally. Windows detects standard OpenCode installs and the Node entry points for common npm-installed CLIs on PATH. Press Ctrl/Cmd+Enter to send. The agent panel shows assistant output as the CLI emits it; some CLIs only publish completed messages. Cancel stops the local process group and discards partial output. It cannot undo work already performed by an external service. One request runs at a time, with a ten-minute timeout, 20-second version check and 8 MiB stdout limit.

| Adapter | Transport |
|---|---|
| OpenCode | `run --format json`, text events and `provider/model#variant` selection |
| Codex | Ephemeral read-only `exec --json`, completed agent messages |
| Claude Code | Print mode with stream-json and partial text, built-in tools disabled |
| Gemini CLI | Headless stream-json, assistant messages |
| stdin | Custom executable: UTF-8 request on stdin, one JSON proposal on stdout, diagnostics on stderr. Leave model blank unless supported. |

### Structured project tools

These are JSON operations executed by Studio after validation. They do not grant the model native application commands. The existing `patch`, `script`, `shots`, `assets`, `episodes` and `edits` fields remain supported. `tools` run last, in order, using zero-based indices. A failed operation rejects the whole batch. Studio also rejects a stale response after the selection, project content or control mode changes.

```json
{
  "message": "Reframe for vertical delivery and mark the reveal.",
  "tools": [
    {"tool":"timeline.format","ratio":"9:16"},
    {"tool":"clip.revise","index":0,"changes":{"camera":"Push"}},
    {"tool":"clip.note","index":0,"frame":0,"text":"Check opening pose"},
    {"tool":"clip.append","scene":{"title":"Reveal","frames":60}}
  ]
}
```

`catalog.use` takes `asset` (explicit project catalog index) and `index` (target shot). A saved clip inserts after the target; Sound starts at the target's first frame. Group presets update only the relevant unlocked properties. `catalog.version` takes the same indices to publish a new non-Sound snapshot from the target shot. New agent-created assets accept optional `tags` and `description`. `clip.note` uses a frame relative to the trimmed shot. See `src/model.ts` for allowed values and `src/agent.ts` for event decoding.

Example requests:

- “Create two episodes about a lost comet with three shots each, using the current cast.”
- “Give Mira a green coat and square glasses. Save her to the project catalog.”
- “Split the selected shot at frame 90 and move its second half before the first.”

Manual mode disables sending. Assisted mode shows a proposal before applying. Autonomous mode applies valid responses automatically for the current selection. Lock inspector groups before requesting a revision. The agent works inside the supported scene vocabulary; changing a text prompt field alone doesn't invoke a model.

## Cinematic Director

Open Camera → Cinematic Director. Auto prioritizes interactions, reactions, prop attention, movement and dialogue, then falls back to an establishing shot. Override the selection with a specific shot. Adjust lead space in the gaze direction, headroom, safe margins and focus depth while scrubbing. Directed framing tracks the subject at the output aspect ratio. Manual restores your lens and camera path.

## Windows production builds

Use the x64 MSVC toolchain and Windows SDK. Install Gyan FFmpeg 9.1 full, or set `STUDIO_FFMPEG_BIN` to its extracted `bin` directory. Run `npm ci` and `node scripts/windows-media.mjs` before direct Cargo builds. The npm build stages pinned executables with their GPLv3 license and build/source information in `media/`. The NSIS installer is per-user and blocks downgrades. A missing WebView2 runtime needs internet access during bootstrap.

Run `scripts/signed-windows.ps1 -Thumbprint <certificate-thumbprint>` with a trusted Current User code signing identity. It builds with SHA-256 and RFC 3161 timestamping and verifies both Studio and the installer. Test the exact signed installer on a fresh Windows profile without FFmpeg on PATH before publishing.

## Project Portability

Export → Project Portability checks nested sequences and local media, copies referenced global assets with version history into the portable project's catalog and collects distinct media once. The `.vagent` archive uses UTF-8 metadata, platform-independent IDs and SHA-256 checks per 8 MiB media chunk. Inspect a pack without writing to the library. Open copy validates before assigning fresh media keys and storing data. Earlier VAS1 packs remain readable with structural checks and legacy lock migration. External tools, AI models, fonts and provider credentials are not bundled.

## Delivery Studio

Export → Delivery Studio offers H.264 or HEVC with AAC in MP4, and VP9 with Opus in WebM. Pick a preset or tune target video (250–150,000 kb/s) and audio (64–320 kb/s) bitrates. Choose timelines for serial, independently recoverable jobs. Each uses the timeline's dimensions, 30 fps and existing mix. Actual average bitrate depends on the content. Studio probes codecs, dimensions, frame count, duration and stereo 48 kHz audio and decodes the result before publishing it to Documents → Veenara Film.

## Professional Exchange

Export → Queue professional exchange builds a folder with a decoded-frame-count-checked ProRes 422 picture master, zero-based JPEG sequence, stereo WAV master and synchronized numbered stems, and a runtime scene. Import `Edit.otio` or Final Cut Pro 7 `Edit.xml` for picture cuts and mix, or `Edit.edl` for 30 fps non-drop picture cuts. Relink `Picture.mov` and `Master.wav` in the same folder if needed. V1 cuts reference the composited master with timing, overlays and grades baked in. Keep the original Studio project for editable layers. Allow space for both image sequence and master.

## Plugin System

Storyboard → Plugin System opens an editable Storm kit example. Install or load a local JSON package, then apply a named effect, append generator shots, or add assets and graphic templates to the project. Installed packages persist across windows. Edit the manifest and increase its integer version to update. Uninstalling leaves materialized edits intact.

API 1 packages use a unique lowercase `id`, `name`, `version` and one or more of `effects`, `generators`, `assets`, `templates`. Effects use emitter settings. Generator shots substitute `$input` into `prompt` and apply optional scene `settings` after local generation. Asset settings overlay Studio defaults. Templates use Graphics Studio designs. [Schema and example](src/plugins.ts). Packages are declarative and do not run external scripts.

## Veenara Sound

**Live Draft (v0.95.0).** Choose **Live Draft audio** on the dashboard or in a template. **Voices + effects** is the default. Choose **Off · add manually** to work without Veenara Sound. Assisted mode starts recording after storyboard acceptance. Keep the dashboard open; check Veenara Sound for pending approvals. Pause stops further submissions, not an already submitted recording. Resume follows the saved job. If the audio app is unavailable, reopen it and retry, or use **Keep draft** to finish manually. A long take can extend a shot. Review the resulting duration, estimated mouth motion and mix before export.

In Windows, open Veenara Sound (or Audio Agent Studio 0.15.1) and enable local clients in **Agent → Connections**. Use **Settings → Integrations → Veenara Sound → Test connection** in Veenara Film. The native client starts `%LOCALAPPDATA%\Veenara Sound\veenara-sound.exe --mcp` directly, falling back to `%LOCALAPPDATA%\Audio Agent Studio\audio-agent-studio.exe` for older installations. It checks the tool catalog and job access; **Check models** reports registrations separately. Review pending jobs in Veenara Sound. A generation and its WAV export are separate requests. Keep both applications open until completion. Closing an inspector does not cancel queued jobs; recover a completed WAV by export job number or browse the library again.

- **Catalog:** import a recording or use Veenara Sound effects. In a preset's Inspect → Audio, assign recordings, set frame offsets, duration, gain and loop, then apply the preset. Start, interaction start, contact (interaction cue + duration), simulated release and camera midpoint are supported triggers. Previous placements keep their own copies of the rules. Use Sound → Replace audio to publish a new recording.
- **Character → Voice:** link a Voice Lab profile, or submit a 3–20 second reference with transcript and authorization. References are staged locally for the voice job and removed when Video Studio observes completion, failure or cancellation. The project stores local voice IDs. Recheck links when moving computers. Reference recordings are not playback tracks.
- **Storyboard → Inspect → Audio:** select a Voice Studio cue, estimated script slot or custom interval. Upload, select a project recording, fetch a take, or request Drama-3 speech or MOSS effects. Preview before assigning. Dialogue and narration must fit their slot. Use **Sync mouth** on the primary actor for waveform-based estimated motion, not forced alignment. Use **Audio Timeline** for continuous narration across cuts, clip-event positions and previewing the mix. Clip assignments follow the source clip through trims, splits and reordering. Audio is decoded to 48 kHz; a frame is 1,600 samples.
- **MCP:** `audio_agent_status`, `audio_job_status`, `import_audio_export`, `link_audio_voice`, `assign_sound`, `list_audio_events`. For example after a Veenara Sound `audio.speech_export` job finishes, call `import_audio_export` with `{"project":0,"job":42,"name":"Mira take"}`, then `assign_sound` with `{"project":0,"clip":0,"sound":3,"role":"Dialogue","speaker":"Mira","offset":12,"frames":60}` using the returned asset index in place of 3. `import_audio_export` accepts completed WAV jobs, not arbitrary paths. Use Veenara Sound's own MCP server for other operations.

## MCP Platform

**Live Studio (59 tools).** In Settings → MCP Platform, choose **Prepare MCP server**. Replace the client’s old `video-agent` entry with the new one, including the `Live` directory argument, then restart the client. Keep Studio running. This grants a trusted local client control over open projects and the dashboard, including agent jobs and exports. The server uses stdio and per-window local mailboxes, not a network listener or direct database writes. Omit the `Live` argument for the original four file tools.

- **Templates:** `create_template` saves a new editable custom brief locally without starting a job. Example: `{"name":"Orbit","story":"Find a missing satellite","ratio":"9:16","seconds":45,"category":"Educational","cast":"Solo","level":"Medium","language":"English","style":"Ink","direction":"Start on the empty orbit","check":"Show where the satellite went"}`. Only `name` and `story` are required. `list_templates` accepts `search`. Use `use_template` with `{"id":"<returned id>","overrides":{"name":"Orbit launch"}}` to start generation in Assisted or Autonomous mode. Overrides leave the template intact.
- **Dashboard:** `studio_status`, `list_projects`, `create_project`, `open_project`, `build_status`, `control_build`, `import_scene`. Indices are zero-based. During generation use `build_status` and complete approvals in Studio; drafts are read-only.
- **Editor:** open the project first. Pass `project` to `inspect_project`, `update_project`, `create_timeline`, `inspect_timeline`, `update_timeline`, `set_script`, `draft_storyboard`, `inspect_clip`, `append_clip`, `update_clip`, `edit_sequence`, `apply_edits`, `add_note`. Use `describe_schema` with `{"type":"scene","field":"space"}` for XYZ inputs. Nested scene values and timeline lanes replace the supplied field.
- **Catalog and history:** `list_assets`, `inspect_asset`, `create_asset`, `propose_character`, `update_asset`, `place_asset`, `item_history`, `restore_item`, `project_history`, `history_action`. Item version numbers start at 1. Character publication requires local review.
- **Production:** `ask_agent`, `agent_status`, `cancel_agent`, `quality_check`, `preview_frame`, `render_mp4`, `render_status`, `control_render`, `export_scene`. Keep the editor open while rendering.
- **Workspace:** `playback`, `list_commands`, `run_command`, `ui_inspect`, `ui_action`, `capture_canvas`. Omit `project` for dashboard UI. Refresh control IDs after actions. Settings, approvals and native file pickers require local input. If an operation times out, inspect state before retrying.

### Standalone scene files

Settings → MCP Platform → Prepare MCP server writes a self-contained stdio server and selects the client configuration. Install Node 22+ and merge the displayed `mcpServers` entry into your client. Restart the client after upgrading the server. For source builds run `npm run mcp` then `node gen/studio.mjs <shared-directory>`. No network listener or database access is needed.

Place exported runtime scenes in the indicated Scenes directory (simple alphanumeric, underscore or hyphen names plus `.vascene`). Call `list_scenes`, `inspect_scene`, `create_scene` or `edit_scene` using the advertised schemas. Example create arguments: `{"name":"Forest","ratio":"9:16","prompts":["Run through a rainy forest for 3 seconds"],"output":"forest.vascene"}`. Edits support trim, camera direction and graphics and require new output names. Import the result as a new project. Runtime scene files reference local media by key and do not carry project locks or revision history.

## HyperFrames Integration

Storyboard → HyperFrames Integration turns shot titles and scripts or timeline graphics into an editable motion-graphics project. Scrub the Studio approximation, adjust text and export `index.html`, local GSAP, timed HTML sub-compositions and `graphics.json`. Open the folder with HyperFrames for final layout and rendering. Load the JSON on another timeline to reuse the designs. Original footage and sound are separate from this graphics pass.

## ComfyUI Integration

Storyboard → ComfyUI Integration loads a trusted API-format workflow on a running loopback server. Bind exact node input strings `$prompt`, `$seed` and `$reference` (an existing ComfyUI input image) for text-to-image or image-to-video. Studio checks the queue and available node classes, submits once, and monitors the returned ID. Resume monitoring by ID. Stopping monitoring leaves the server queue alone. Import MP4/WebM or a 90-frame still from a PNG, JPEG or WebP output. Original files remain on the server. The bridge requires compatible installed workflows and models.

## Blender Integration

Storyboard → Blender Integration launches a separate background Blender process. Supply the executable path and optionally a local `.blend`. Blank source creates editable 3D blocking geometry with baked actor, prop and orthographic camera animation. Existing projects use their own active scene and camera. Save a separate project or render up to 1,800 frames at 30 fps, 640 px long edge. Import the MP4 or transfer the opening orthographic XY, roll and span to a generated shot. Studio uses 100 stage units per Blender unit. Outputs include the blend, exchange JSON and any rendered frames under Documents → Veenara Film.

## Engine SDK

Settings → Engine SDK lists registered adapters. [API 1](ENGINE-SDK.md) covers typed rendering, generation and media import with isolated inputs, validation and job controls.

## Production Automation

Storyboard → Production Automation converts the current script into a new editable timeline. Set shot and duration budgets, optionally enable Windows narration, and run through boards, animation, speech alignment, captions, technical inspection, audio and picture checks. Each step depends on the prior output. Errors or budget overruns halt production; review flags remain for creative review. The optional MP4 job is recoverable from Export.

## Recovery Engine

Export → Recovery Engine checks SQLite integrity and creates independently verified timestamped database backups alongside `studio.sqlite`. Backups contain revisions; use project packs for media. To restore a database, close Studio, preserve the current database and replace it with a copy of the verified backup. Scan sources and jobs to relink missing media by selecting the original recording or video. Existing sources cannot be overwritten. Queue MP4 journals snapshots before rendering; after interruption restart a snapshot with Smart Cache or forget it. Completed and cancelled jobs leave the journal automatically.

## Large Project Support

Export → Long-form master assembles 2–64 same-format timelines in playback order, up to ten minutes per chapter. Keep chapters editable and render them serially into individual MP4s plus a joined master with decoded frame checks. Pause and cancel between chapter encodes. The storyboard and tracks mount a moving 65-shot window around the playhead; scrub anywhere or use Earlier/Later. Asset searches span all results with 40 cards per page.

## Hardware Optimization

Settings → Hardware optimization shows reported processors and memory when available. Responsive, Balanced and Throughput set encoder thread limits, cooperative render intervals and cache and preview budgets. Native encoding caps threads at available parallelism. Detect and activate renderer checks a real Skia frame and selects WebGL when available, otherwise CPU or Canvas. These settings affect new jobs. WebGL can use software drivers.

## Proxy Engine

Catalog → Build preview proxy prepares a 320 px composite of every timeline frame, including imports, overlays and text. Auto uses the proxy during playback and playhead dragging and restores the editable stage after settling. Force Proxy for inspection or Original for direct interaction. Changing timelines or editing invalidates the preview. The 96 MiB proxy budget is separate from export caching; an incomplete build falls back to originals. MP4 export always uses original sources.

## Smart Cache

Generated MP4 frames reuse matching dependencies across exports and restarts. Keys include source time, transition neighbors, grades, transforms, visible generated layers and active captions and graphics. Imported video, QA and audio bypass reuse. The cache uses 128 MiB of in-memory LRU storage and 2,048 replaceable local disk slots for small frames. Export → Clear render cache removes cached renders without touching sources.

## Render Manager

Export → Queue MP4 snapshots the current timeline for background export. Close the dialog and keep editing; reopen Export for frame counts, output paths, pause, resume and cancellation. Jobs run serially per window, with up to 20 recent results. Pause and cancellation take effect at checkpoints before final encoding. Keep the window open until completion.

## Creative Critic

In Quality choose Muted picture to watch without sound or Audio only to hide the stage and hear the timeline mix. Set the audience perspective, play through the edit and focus the note field to pause. Save a critique against the current source frame. Use Creative Feedback to resolve it or request revisions. Normal restores the preview mute preference.

## Regression Protection

After a complete error-free Quality Inspector scan, approve a picture reference. Rechecking compares each composited frame’s 8×8 RGB tile averages to that timeline’s baseline. Mean channel shifts of 3 or a local shift of 28 (out of 255) flag a changed run. Small details can escape detection. Log review keeps the existing baseline; replacement requires an explicit action. The last 50 review summaries and current reference travel with the editable project pack.

## Agent Repair

In Quality Inspector choose **Propose repair** beside supported generated V1 findings. Local rules test wrist targets, grip, gravity, head scale, blocking or incompatible transitions on disposable copies. Only candidates that clear the targeted finding without adding structural, character, motion or story flags reach side-by-side source preview. Applying saves a shot revision, respects locks and reruns the inspector including audio and composited frames. Use Undo to revert.

## Story QA

Quality Inspector checks the current script against the edit. Matching voice cues take priority over shot text; unmatched lines use a 150 wpm estimate. Review late hooks, repeated lines, causal gaps, long stretches with the same setup, rushed speech, stale boards and payoff coverage. These prompts guide creative review; they do not predict audience retention.

## Audio QA

Quality Inspector measures integrated loudness and full-scale samples on the 48 kHz stereo mix. It flags silence, missing contributions, cue offsets above four frames and interrupted dialogue. Speech masking compares linked or voice-tagged tracks with other recording and video tracks before ducking, excluding synthesized effects. Audition flagged passages to judge intelligibility. The peak reading is sample peak, not true peak.

## Visual QA

Quality Inspector renders each timeline frame through the Canvas composition path at 320 pixels on the long edge. The report checks transparency, contrast, exposure, near-clipping, single-frame luminance reversals within shots and V1 subject bounds. Intentional black frames, flashes and close-ups may need review. Closing the inspector cancels scanning. Full-resolution export verification remains separate.

## Animation QA

Quality Inspector evaluates visible generated poses frame by frame. It flags planted-foot drift in stage coordinates, changes in vertical weight transfer, grip offsets, missed or penetrating collisions, omitted interaction contacts and same-location continuity jumps. Inspect deliberate exaggeration and time remapping before changing the animation.

## Character QA

Quality Inspector compares named performers across visible generated shots and overlays. The first character-locked shot takes precedence over the earliest appearance. Inspect identity, proportions, rig lengths, clothing, missing mouth data and repeated unreachable wrist targets. Changes are review flags, since costume and model changes can be deliberate.

## Quality Inspector

Quality → Quality Inspector runs stage reports for runtime validation, picture edits, captions, sound, unresolved feedback and local media. Filter by stage or severity and click findings to visit the relevant frame. Recheck after changes or copy the JSON report. Media presence checks do not certify decoding. Review technical results separately from creative approval.

## AI Editor

Catalog → AI Editor assembles alternatives from V1. Try “Start with shot 2, cut to 12 seconds” locally or send a freeform brief to the configured Video Agent. Inspect shot order and trims before creating an independent timeline. Plans must retain every shot once, preserve locked source ranges and fit available handles. Review overlapping audio and overlays after rearrangement. Original timelines stay editable.

## Audio Timeline

Catalog → Audio Timeline shows peak waveforms and a gain envelope for each recording. Click the waveform, find the strongest transient, or scrub to a source frame and sync it to the playhead. Set fade lengths and move Gain key to automate levels between frames. Preview the complete mix before applying. Automation follows the recording when moved and is included in stems and video export.

## Color Studio

Catalog → Color Studio samples the current shot, displays an RGB histogram and adjusts exposure, contrast, saturation, temperature and tint. Match reference resets corrections and aligns channel averages to the selected shot’s opening frame. Load normalized 1D `.cube` tables (2–4096 rows). Grades are stored per shot and protected by Lighting locks. Titles and captions stay above the grade.

## Caption Studio

Catalog → Caption Studio builds lines from timed voice cues or shot scripts. Matching recording word markers drive highlighting; other text uses estimated timing. This is script alignment, not transcription. Edit lines, start and exclusive end frames, direction, font, size, weight, position and colors. Text uses local system fonts and Unicode word segmentation. Editing a line redistributes its word timing. Restore shot captions to return to the original scene settings.

## Graphics Studio

Catalog → Graphics Studio adds timed titles, lower thirds and callouts above video lanes. Set entry motion, copy, colors, placement, target and duration. Scrub the preview before applying. Supply a template name to reuse the design on other project timelines at the playhead. Select an existing graphic to revise it, or remove entries and save the list.

## Compositing Studio

In Timeline Pro, expand Compositing Studio on an overlay shot. Combine opacity and eight blend modes with ellipse, diamond or rectangular masks. Size and offset are percentages of the overlay. On generated overlays, track a mask to the evaluated actor or prop; imported movies use static masks. Apply tracks to preview the stack on the stage.

## Transition Editor

Open Transition Editor in Commands, or Transition Studio under Camera. Choose an outgoing mode, duration, easing and wipe edge. Jump to the start or last frame and scrub the cut. Name a preset when applying. The transition preset picker recalls only transition settings from local and shared presets and leaves lens and camera movement intact. Generated shot pairs are required.

## Speed Studio

Speed maps output frames to source frames without changing shot length. Reverse the shot, freeze the current frame, or start with a smooth ramp. Scrub and pin source frames for custom motion. Embedded audio follows the map with pitch changes and is silent on holds. Separate audio tracks stay anchored. Re-render Foley after retiming.

## Keyframe Studio

Keys edits the selected V1 shot in source frames. Set a starting key, scrub and change position (percent of frame), rotation (degrees), scale or opacity to create another key. Interpolation belongs to the outgoing key; Bézier A/B adjust its two progress handles. The graph follows the last edited property. Keyframes follow trims, splits and copies to higher lanes. Camera locks protect the transform.

## Sequence Manager

Sequences duplicates the current timeline, groups consecutive unlocked V1 shots into a compound clip, or nests another timeline after the selected shot. Source timelines remain editable. Nesting renders a verified MP4 snapshot (up to 128 MiB) using FFmpeg. Select the nested clip to open its source or explicitly refresh it. Refresh inner sequences first. Circular links are rejected. Project packs retain the links and snapshots; standalone runtime scenes play the baked snapshot.

## Precision Editing

Open Trim in the timeline toolbar. Ripple changes a selected source boundary; roll moves its outgoing cut; slip shifts its source window; slide adjusts both neighbors. Extra source frames must be available. Blade, insert and overwrite use absolute frames with optional snapping. Insert pushes following V1 shots; overwrite replaces the requested interval and extends the tail if needed. Review the resulting source ranges before applying. Other lanes remain at their original times.

## Timeline Pro

Click the V/A count next to the timeline selector. Add video lanes and insert independent copies of generated or imported shots at a frame. V1 defines the output length. Shots on one lane cannot overlap; stack lanes for simultaneous playback. Adjust opacity, position, order, locking, visibility and embedded audio mute. Use Catalog to import audio, then duplicate, position and mix audio lanes here. No fixed lane limit; practical capacity depends on memory and decoding throughput.

## Audio Mastering

Catalog → Audio Mastering provides track volume, pan, linear end-gain automation, bass and treble in dB. Dialogue tracks trigger ducking of other sources. Adjust master compressor threshold (dBFS), ratio, duck depth (dB) and integrated loudness target (LUFS). Meter the stereo mix before applying. A −1 dBFS sample-peak ceiling takes priority over loudness. Export stems writes aligned 48 kHz WAVs under Documents/Veenara Film: 000 is the synth bed, followed by numbered nonmuted tracks, embedded video audio, optional comedy and Master.wav. Stems precede bus dynamics. Bypass returns to the standard mixer.

## Comedy Sound Director

Open Catalog → Comedy Sound Director at the punchline. Set the start, duration, level and crowd size for synthesized laughter, gasps or applause. Add a rimshot, spring accent or a silence window across the entire mix. Preview includes the pending cue. Add or update each cue before saving the list. Select any saved cue to retime it.

## Music Studio

Catalog → Music Studio imports local songs or composes a stereo score for up to three minutes. Follow scene chooses motifs by mood and doubles subdivisions for running; each cut starts a new phrase. Choose a direction to override the mood. Onset detection estimates tempo from repeated attacks. Audition, align an onset to the playhead or save the library for other timelines. Project packs carry the audio and markers.

## Spatial Audio

Sound Director → Spatial Audio adjusts stereo width, stage scale, occlusion, reflection send and room size. The listener follows camera translation, roll and zoom. Distance changes drive Doppler and attenuation in the director mixer. Resolved pillars, screens, trees and rocks between a source and the listener reduce level and high frequencies. Hidden and broken layers do not block sound. Reset acoustics restores automatic indoor/outdoor sends.

## World Foley

In Sound Director → World Foley, choose automatic or fixed ambience and contact surfaces. Physics reports wall, floor and object impulses from simulation substeps. The director adds contact sounds for catches, strikes, high fives and chest hinges, and follows machinery and liquid movement. Reactions.json records explicit events alongside the trace.

## Character Foley

In Sound Director, select a performer and tune mass, shoes, clothing, exertion breaths and comic blinks. Footfalls follow landings from the animation’s gait; joint motion drives gestures, fabric and accessory sounds. Save settings independently or apply with the rendered mix.

## Sound Director

Open Catalog → Sound Director. Choose active buses and a seed, render, inspect events and audition the pass before applying. The adapter samples evaluated actor, prop, camera and transition motion at 30 fps and runs the installed `~/.agents/skills/animate-true-shorts/scripts/foley` engine. Requires Python with NumPy and FFmpeg; configure Python in Settings. Each 0.5–120 second pass writes a fresh trace, cast, cue CSV, settings, 48 kHz stems, loudness report and mix under Documents/Veenara Film. The mix replaces the basic synth bed during playback and export. Existing tracks remain separate. Render a new pass after timing or motion changes.

## Speech Intelligence

In Performance, select Speech Intelligence and a recording. Align speech uses Windows synthesis word and phoneme events when available. Other recordings use estimated timings from audible frames and the linked cue or shot script, not speech recognition. Jump to word markers, choose the speaking emotion and scrub before applying. Mouth aperture and brow emphasis follow audio energy and phoneme cues. Silence returns to the existing performance.

## Voice Generation

Save cues in Voice Studio, then open Voice Generation. Generate one cue, audition and add a separate recording at its start frame. System uses Windows System.Speech with the installed voice name or automatic language selection and rate control. Local speech API posts JSON to `http://127.0.0.1:PORT/v1/audio/speech` using model, input, voice, language, speed, instructions and response_format=wav. Use a compatible local service. Drama 3 submits an approved `OpenCodeDrama3Vulkan` job and reads PreviewAudio from ComfyUI. Supply the matching job ID, text and seed; this adapter has no role selector or reference cloning. No models are bundled. Native testing covered Windows speech; Drama 3 graph construction was tested without new model inference.

## Voice Studio

Open Script → Voice Studio. Create voice profiles with language, performance direction and optional audition samples from timeline audio. Assign narrator and character defaults across the project. Build timeline cues from the script, adjust start frames and override individual voices, spoken lines or direction. Actions advance estimated timing without becoming speech. The Audio lock covers casting and cues. Project packs carry samples.

## Batch Production

In Storyboard, queue one clip prompt per line, unlinked named episodes or three alternate takes for each existing generated shot. Review up to 200 jobs. Run processes them serially on a draft. Stop between jobs, remove failures and resume without repeating completed jobs. Apply commits completed work in one undoable edit; closing discards the draft.

## Intelligent Regeneration

In Clip Variations, select only the components to regenerate. Unchecked and locked groups retain the current cut’s settings. MP4 export reuses unchanged generated frames from a bounded 128 MiB in-memory cache in this window. Keys include framing, renderer, source position, blur boundaries and active transitions. Imported video and the audio mix are processed afresh. The export status reports reuse.

## Seamless Continuation

Under Timing, preview the last 15 frames and extend a generated clip. Trimmed source frames return first. Beyond the original duration, walking, gestures, physics, lighting and weather continue on the same source clock. Travel and camera progress coast from their final velocity. Captions finish on their original schedule and end fades move to the new end. Each extension creates a revision.

## Component Locks

Open Component Locks in the inspector. Protect the current shot or apply individual changes across the timeline. Mixed groups show the protected count. Project-wide locks are inherited from Memory. Lighting controls, including exposure and the light rig, are independent of the environment. Older environment locks migrate to protect both. Timing protects trims as well as duration. Project Audio also protects track placement.

## Creative Feedback

In History, open Creative Feedback. Scrub to a source frame, choose an object and drag a region or use percentage sliders. Add comments and save, resolve or reopen them. Draft agent revision saves the feedback and opens an editable Video Agent request at that frame. The region guides the request; it is not a pixel mask. Notes outside a later trim remain in history.

## Clip Variations

Open History → Clip Variations for generated shots. Compare three local directing treatments at the same source frame, generate another set or keep a candidate and branch from it. Save takes stores the selected candidate and kept branches without changing the cut. Apply take records the previous version. New treatments respect project and clip locks.

## Precision Timing

Under Timing, open Precision Timing. Set frames, seconds, an exclusive timeline end or a target total length. Fill to an audio cue, match a track or measure a local narration file without importing it. Seconds round to the nearest frame; narration rounds up to cover the last sample. The source in-point stays fixed. Longer generated clips extend the source when needed. Later clips shift while audio cues remain fixed.

## Clip Generator

Open Storyboard → Clip Generator. Try `Kai runs left through a rainy forest with a lantern for 4 seconds. “Wait!”` Local keyword matching uses existing actors, locations, props, actions, moods, weather and shot directions. Name a project preset or pin a group to override the prompt. A generated Clip preset supplies the base scene. Preview before inserting after the current clip. The result is an editable runtime scene with asset version references.

## Animatic Studio

After saving a board, open Animatic Studio from Storyboard. Scrub the rough cut, adjust individual panel durations and preview against an existing track or temporary local audio file. Save timing to the board or convert to independent editable clips in a new timeline. Annotations become clip notes. Temporary audio stays in the preview; copying original timeline tracks is optional.

## Storyboard Studio

Open Storyboard Studio from the Storyboard tab. Each nonblank script line generates an editable panel using timeline character and environment references. Review the original line, switch framing, adjust acting, props and setting, and annotate, duplicate or reorder panels. Save the board separately from the cut. Rebuild explicitly after script changes. Sequence locks protect boards.

## Story Intelligence

Open Story Intelligence in Script. Map each line to a Story Circle phase, mark the hook and payoff, and explain the cause and visible change. Select a review flag to jump to that line. Timing uses words per minute and an estimated 1.5 seconds per action. These are editorial checks, not audience analytics. Save the story map as a script version.

## Script Studio

Open Script → Script Studio. Each contributor enters their name and version label. Write narration, dialogue with a named speaker, or bracketed action. Set the language per line, reorder lines and add attributed review notes. Save a version to update the timeline text. History lets another contributor review or load a version as a new draft. Collaboration is asynchronous through the local project or a shared project pack. Plain-text changes are captured before the next structured save.

## Series Studio

Open Script → Series Studio. Define the shared universe, add seasons and arcs, then plan episode premises and consequences. The next episode sees the prior consequence, including across season boundaries. Select recurring cast or add names. Create episode timeline saves the plan and adds one editable shot per actor using the first matching project character preset or existing appearance. Unmatched names use the base character. Linked episode briefs accompany Video Agent requests.

## Research Studio

Open Research Studio under Script. Record a title, publisher, URL or page reference and excerpt. Add a claim or pull a sentence from the timeline script. Sources are ranked by shared terms. Link supporting, contradicting or contextual quotes. The local checker compares quotes against supplied text, normalizing whitespace. Two different supporting publisher names and no conflicts enable manual confirmation. This checks citation consistency, not factual truth or publisher independence. Editing evidence resets review. Video Agent receives the first 30 claims and statuses.

## Idea Studio

In Script or Commands, open Idea Studio. Enter a topic, the audience’s goal and the creator’s point of view. Explore angles offers four local brainstorming prompts. Pick one to edit the story angle and visible payoff. Keep alternatives, then save the board or choose Save active idea to include that brief in Video Agent requests. Search the board by topic, persona or notes. The Bible lock protects these project notes.

## Universal Framing

Choose **Adapt** beside the aspect ratio to create an independent timeline. Preview individual shots in the new format. Auto selects framing for each performance, tunes headroom and lead space and reserves caption space. Follow actor or Follow prop sets a consistent subject; Keep cameras retains original paths. Camera locks and imported clips keep their original settings. Timing, assets and audio placements carry over. The original timeline remains editable.

## Motion Refinement

Open Motion Refinement under Performance. Apply easing to travel and custom pose keys, add a pullback before a move and let it overshoot before settling. Secondary movement adds delayed head and wrist motion. Motion blur blends up to three previous source samples without crossing the shot’s in-point during playback and export. Captions and fades are applied after sampling.

## Transition Studio

On a generated shot followed by another generated shot, choose Camera → Transition Studio. Scrub across the cut. Hidden covers both sides with a colored wipe. Match actor and Match prop align outgoing subject position and size with the next shot, using the actor if a prop is missing. Wipe, Object iris and Dissolve reveal the next shot’s first frame. Set Cut to remove the bridge. Transitions preserve timeline length and audio timing.

## Continuous Cinema

Choose Camera → Continuous Cinema on the first shot of a run. Select the last shot, then preview the entire trimmed range as a single glide, rise or layered fly-through. Avoid foreground routes the camera center above conservative World Builder obstacle bounds. Apply stores the shared path and each shot’s source offset as camera revisions. Use World Continuity to match sets first. Actor performances, captions and other shot content still change at cuts. Replan after trimming, reordering or moving objects. Off restores individual camera settings.

## Camera Motion

In Camera → Camera Motion, choose Dolly, Crane, Drone, Handheld, tracking, a layered 2.5D Orbit or Custom. Moves run over the source shot. Custom offsets follow a quadratic Bézier curve from the current framing toward the control handle and end at the X/Y offsets. End zoom multiplies the starting zoom and end roll adds degrees. Select Linear or eased timing. Tracking uses the magnitude of Move amount for follow strength. Turn motion Off to return to Camera Studio framing.

## Camera Studio

Open Camera Studio under Camera. Manual positions the camera in stage units. Wide opens up the scene; Portrait, Detail and Object center on the actor or prop. Focal length scales framing relative to 50 mm. Roll rotates the scene while captions stay level. Choose a focus plane and raise defocus to blur the other layers. Studio previews use the timeline aspect ratio. Name the preset to save it in the Camera catalog.

## World Continuity

Set a layer’s condition in World Builder: Intact, Cracked, Scorched or Broken. Under Environment → World Continuity, choose a source and a destination range on the current timeline. Compare the first destination with its original. Copy location and layers (including weather and lighting), replace only the hierarchy, or update matching objects by shared ID and parent. Matching preserves local names and colors. Review the list of affected shots before applying. Each gets an independent revision; subsequent changes do not propagate automatically. Shot effects, locked environments and imported movies are preserved.

## Material Studio

Choose Material Studio under Prop. Adjust metal and glass highlights with roughness, glass transparency with translucency, and wood grain or fabric weave with texture density. Liquid fills round orbs and flasks; viscosity damps sloshing and bubbles. Enable Physical material to modify restitution and floor friction in Physics Studio. Save a named Prop preset to reuse the object and finish.

## Lighting Studio

Choose Lighting Studio under Environment. Day phase controls the sky, stars and sun position. Studio uses a fixed key, Sweep moves it across the shot, Sun follows the chosen phase and Prop tracks the visible prop. Tune power, bloom, cast shadows and stylized floor reflections. Choose Classic and Original to restore legacy shading and sky.

## Effects Studio

Under Environment, choose **Effects Studio**. Set the source start and duration, then scrub to a frame inside the effect. Fire, water, smoke, electricity and sparks run continuously during the interval. Debris and explosion play a single burst. Place the emitter in the world or attach it to the wrist or visible prop. Choose Behind actor for background effects. Adjust the seed for a new repeatable pattern.

## Living Environments

Open **Living Environments** under Environment. Set rain, snow, drifting leaves or mist and adjust intensity. Wind changes drift, World Builder tree sway and loose clothing. Add birds, fireflies or traffic outside. Place a windmill outdoors or gears indoors with Machine X. Activity speed zero freezes machines and background activity while weather continues.

## Physics Engine

Set Interaction Studio to **Off**, choose a prop, then open **Physics Studio** under Prop. Choose Release to detach the prop at a source frame, or Collision to add a movable orb. Throw X and Y are world units per second; use zero for a drop. Gravity is units per second squared. Restitution controls bounce, friction slows floor motion and mass ratio sets the orb’s mass relative to the prop. The solver uses circular bounds, a floor at Y 191 and walls at X ±390. The World Builder scenery is decorative. Select Off to restore the original attachment.

## Interaction Engine

Open **Interaction Studio** under Performance. High five stages a mirrored partner and hides the primary prop. Pass and Catch send the primary prop between wrists. Strike sends it into a second prop and animates the target’s recoil. Choose a primary prop first for these three modes. Set cue and duration so their sum falls inside the shot. The interaction takes over arm poses and prop placement; choose Off to resume manual controls. Partner appearance uses the shot character with independent hair and coat colors.

## World Builder

Open **World Builder** under Environment. Add a group, then add objects while the group is selected to parent them. X and Y are local to the parent; the preview reports world coordinates. Rotation, scale, visibility and depth propagate to children. Positive total depth places objects in front of the actor. Reparent children before removing their parent. Apply to save the hierarchy in the shot. Environment locks and presets include these layers.

## Prop Studio

Open Prop Studio in Inspector → Prop or Commands. Try “A wooden chest opening on the ground.” Attach the prop to either hand, the chest or the world. Use the stage to adjust its offset. Manual opening controls the chest lid, fan spread, lantern shutter or flask stopper. Open and Close run for 18 frames from the hinge frame; Loop cycles every 48 frames. A preset name saves the configuration in Catalog.

## Environment Studio

Choose Environment Studio in Commands or Inspector → Environment. Try “A warm study with a wide window overlooking a lake and village at sunset” with **Match keywords**. Video Agent uses the configured CLI for free-form briefs. Choose a landscape, buildings and a room, then adjust colors, density, horizon and window width. Classic uses the original setting. Preview first; enter a preset name to save the environment in the project catalog when applying.

## Character Intelligence

In Commands or Inspector → Performance, open **Acting Studio**. Pick a personality, choose an attention target, and cue a surprise, threat or praise at a source frame. The deterministic acting rules adjust response delay, head motion, eyebrows, mood and blink cadence. Explicit blink intervals override personality defaults. **Directed** keeps the original performance until you add cues. The match checkbox applies personality and response strength to other unlocked generated shots with the same exact actor name across this project. Gaze, individual reactions and timing remain local.

## Motion Studio

Open Motion Studio in Commands or Inspector → Performance. Choose a gait and gesture, set tempo, and blend with the original action. Travel is the horizontal distance over the source shot. Walking and running use a full-body framing. Pause the preview, scrub to a source frame and set X, Y or wrist offsets. Each adjustment creates or replaces a pose key. Animation eases between keys and holds the first/last values outside them. Set a name before applying to also save a Performance preset.

## Expression Engine

Choose **Expression Studio** in Commands or Inspector → Performance. Adjust emotion, gaze, glances and blink interval in frames (zero disables blinking). Scrub the source to preview. Script mode approximates mouth movement from the shot's caption text. For audio, import a voice track in Catalog, choose it and select **Sync from audio**. Studio analyzes loudness per frame, including source trims and track placement, and saves mouth opening with the shot. This is amplitude-based, not phoneme recognition. Reanalyze after moving or replacing the track.

## Character Rigging

Choose **Rig Studio** from Commands or Inspector → Performance. Scrub the source, adjust upper arm and forearm lengths and move wrist targets. The right wrist follows the animated action plus your offsets; the left is posed relative to the body. Orange joints show where the two-bone solver has clamped an unreachable target. The skeleton overlay is for preview only.

Apply to commit the pose. Giving it a name also saves a Performance preset, including placement and action. Disable **Use custom rig** to restore the original arm motion. This release rigs the upper body of the studio actor.

## Wardrobe Studio

In Inspector → Character, open **Wardrobe Studio**. Combine garments, hairstyles, hats and accessories. Preview motion plays an eight-second sample. Fabric motion controls the damped swing of the scarf, pendant and ponytail; set it to zero for a fixed pose. **Apply and save variant** stores a named Character snapshot with the Wardrobe tag. **Project looks** copies only wardrobe and hair settings, preserving the current face and body.

## Character Studio

Open **Inspector → Character → Character Studio** or search Commands. Try “A tall inventor named Asha, silver hair, teal coat, freckles, pointed ears and square glasses” with **Match keywords** for an offline draft. **Video Agent** uses your configured CLI for free-form briefs, including the current character settings. Both routes preview before applying. The character must be unlocked.

Adjust proportions and features in the preview. **Apply character** updates the selected shot and optionally saves a new reusable project character. Placement and performance remain shot-specific. Reset restores the current shot's look; closing discards the draft.

## Live Stage

Pause a generated shot and drag the actor or prop. The outline follows the pose at the selected frame. Release to save one edit, or press Escape during the drag to cancel. Arrow keys nudge the focused object; Shift increases the step to ten. Use `[` and `]` to scale. Inspector → Performance edits actor X/Y and scale. Inspector → Prop edits offsets relative to the animated hand, scale and angle in degrees. The corresponding clip and project locks apply. Playback and export hide handles.

Use Preview zoom, then Alt-drag (Option on macOS) or middle-drag to pan. Fit resets the view. Panning and preview zoom are independent of the camera.

## Universal Renderer

Settings → Renderer selects **Skia Auto**, **Skia CPU** or **Canvas**. Auto tries WebGL, then software Skia. If initialization fails the studio uses Canvas. Hover the stage to see its active renderer. The export progress also reports the renderer. GPU availability depends on the system WebView and driver. If a graphics context is lost during export, retry with Skia CPU.

CanvasKit ships locally with the app (see `CanvasKit-LICENSE.txt`). Preview and export evaluate the same vector artwork at their own pixel dimensions. System fonts provide caption shaping; font appearance can vary by machine. Thumbnails use Canvas to avoid creating a GPU context per card.

## Engine Core · runtime scenes

**Export → Export runtime scene** saves the active timeline as UTF-8 `.vascene` JSON. Open it from Home to create a new editable project. Generated shots travel with the file. Imported video and sound use local references; use `.vagent` to transfer those files and the entire production to another machine. A scene excludes locks, versions, chat, plans and editorial notes.

The v1 contract (`src/engine/runtime.ts`) uses `format: "video-agent.scene"`, `version: 1`, `fps: 30`, name, ratio, ordered clips and tracks. Each clip has a full scene, zero-based source start and exclusive end, and optional media. Track offsets are timeline frames. Maximum duration: 18,000 frames. Unsupported versions, invalid ranges and unresolved media are rejected before import.

`src/engine` runs without a DOM, Tauri or Windows. `locate` maps timeline frames to source frames, `paint` resolves animation to ordered drawing primitives, and `sound` synthesizes stereo PCM at 48 kHz. The separate Windows Lab adapter reads the selected shot from the same format and maps its appearance onto its fixed template.

## Windows director

**Export → Render Lab with QA** requires the existing trusted skill under `~/.agents/skills/animate-true-shorts`, Visual Studio with x64 C++ tools, FFmpeg, FFprobe and Python with NumPy and OpenCV. Set Python explicitly in Settings. This creates a new eight-second portrait lab project under Documents, maps the selected actor's name, skin, coat, hair color, glasses and prop glow, compiles C++, renders, runs dynamic Foley and checks the result. Inspect `Director/QC/Report.md`, `Director/Audio-v1/stems` and `Director/Audio-v1/With-Sound.mp4`. Import the resulting MP4 via Catalog to cut it into a timeline.

## Development

Install Node 22.12+ or 24+, Rust stable, Tauri 2 platform prerequisites and FFmpeg. On Windows use the MSVC Rust toolchain. On macOS install Xcode command line tools and put FFmpeg and FFprobe on PATH.

```sh
npm ci
npm test
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri -- dev
```

Windows: `npm run tauri -- build --bundles nsis`. On a Mac: `npm run tauri -- build --bundles dmg`. Bundles appear in `src-tauri/target/release/bundle`. macOS build, signing, notarization and runtime validation are outstanding. Browser-only `npm run dev` uses localStorage and cannot invoke native tools.

## Scope

The editor uses a ripple base sequence with additional video and audio lanes. The built-in synth bed is available without Python. Sound Director uses the installed Foley engine for a rendered pass. The separate Windows Lab adapter also runs the director’s eight-stage checker.
