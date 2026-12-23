# v0.2.0 — Studio Core

- Back up and migrate v0.1.0 SQLite libraries on first open.
- Save named checkpoints, browse autosaves and restore a project as a separate copy from **Versions**.
- Serialize saves, reject stale writes and retry failed saves from the toolbar. Ctrl/Cmd+S saves immediately.
- Recover interrupted drafts and fall back to the last valid revision when recent records are unreadable.
- Configure retention, timeline resumption and startup mute. Existing agent preferences migrate with defaults.

**Upgrade:** Back up important media using Pack Project. Keep the automatic pre-upgrade SQLite backup for rollback. Versions reference local media; they do not duplicate imported files.

**Windows x64:** Requires WebView2. FFmpeg and FFprobe must be on PATH for video export. This release has no macOS binary.
