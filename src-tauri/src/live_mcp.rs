use super::{err, home, ResultS};
use std::{fs, io::Write, time::Duration};

fn valid(key: &str, label: &str) -> bool {
    key.strip_prefix(&format!("{label}-"))
        .is_some_and(|id| id.len() == 36 && id.bytes().all(|c| c.is_ascii_hexdigit() || c == b'-'))
}
// Each webview consumes only its own mailbox. Rename before reading so that
// reloading a window or connecting two clients never replays a claimed edit.
#[tauri::command]
pub async fn mcp_next(
    app: tauri::AppHandle,
    window: tauri::Window,
) -> ResultS<Option<(String, String)>> {
    let path = home(&app)?.join("MCP").join("Live");
    let label = window.label().to_owned();
    tauri::async_runtime::spawn_blocking(move || {
        for _ in 0..40 {
            if !path.is_dir() {
                std::thread::sleep(Duration::from_secs(2));
                return Ok(None);
            }
            for entry in fs::read_dir(&path).map_err(err)?.flatten() {
                let file = entry.path();
                if file.extension().and_then(|s| s.to_str()) != Some("request") {
                    continue;
                }
                let Some(key) = file.file_stem().and_then(|s| s.to_str()) else {
                    continue;
                };
                if !valid(key, &label)
                    || !entry.file_type().is_ok_and(|t| t.is_file())
                    || !entry.metadata().is_ok_and(|m| m.len() <= 34 * 1024 * 1024)
                {
                    continue;
                }
                let taken = file.with_extension("claimed");
                if fs::rename(&file, &taken).is_err() {
                    continue;
                }
                let data = fs::read_to_string(&taken);
                let _ = fs::remove_file(taken);
                if let Ok(data) = data {
                    return Ok(Some((key.to_owned(), data)));
                }
            }
            std::thread::sleep(Duration::from_millis(150));
        }
        Ok(None)
    })
    .await
    .map_err(err)?
}
#[tauri::command]
pub fn mcp_reply(
    app: tauri::AppHandle,
    window: tauri::Window,
    key: String,
    response: String,
) -> ResultS<()> {
    if !valid(&key, window.label()) {
        return Err("Invalid live request".into());
    }
    let dir = home(&app)?.join("MCP").join("Live");
    let file = dir.join(format!("{key}.writing"));
    let mut out = fs::File::create_new(&file).map_err(err)?;
    out.write_all(response.as_bytes()).map_err(err)?;
    drop(out);
    fs::rename(file, dir.join(format!("{key}.reply"))).map_err(err)
}
