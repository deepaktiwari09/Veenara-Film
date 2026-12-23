# v0.3.0 — Video Agent

- Follow assistant output from OpenCode, Codex, Claude Code, Gemini CLI or a custom stdin executable. Output granularity depends on the CLI.
- Cancel running requests, switch between saved CLI configurations and send with Ctrl/Cmd+Enter.
- Apply structured shot revisions, new clips, frame notes, catalog assets and timeline formats in one validated batch. Preview the result in Assisted mode.
- Reject stale, malformed and locked changes. Existing v0.2.0 libraries and proposal fields are supported.

**Windows x64:** Install and authenticate your CLI separately. CLI version checks verify launch, not model access. FFmpeg and FFprobe remain required for export. See the README for the adapter contract and limits.

# v0.2.0 — Studio Core

- Back up and migrate v0.1.0 SQLite libraries on first open.
- Save named checkpoints, browse autosaves and restore a project as a separate copy from **Versions**.
- Serialize saves, reject stale writes and retry failed saves from the toolbar. Ctrl/Cmd+S saves immediately.
- Recover interrupted drafts and fall back to the last valid revision when recent records are unreadable.
- Configure retention, timeline resumption and startup mute. Existing agent preferences migrate with defaults.

**Upgrade:** Back up important media using Pack Project. Keep the automatic pre-upgrade SQLite backup for rollback. Versions reference local media; they do not duplicate imported files.

**Windows x64:** Requires WebView2. FFmpeg and FFprobe must be on PATH for video export. This release has no macOS binary.
