use super::{command, err, folder, output, ResultS, STANDARD};
use base64::Engine;
use std::{fs, io::Write, process::Stdio};
use tauri::Manager;

#[tauri::command]
pub async fn direct_sound(
    app: tauri::AppHandle,
    job: String,
    python: String,
    data: String,
) -> ResultS<serde_json::Value> {
    folder(&app, &job)?;
    let dir = app
        .path()
        .document_dir()
        .map_err(err)?
        .join("Video Agent Studio")
        .join(format!("Sound-{job}"));
    let default = app
        .path()
        .home_dir()
        .map_err(err)?
        .join("ClipifyAI/.venv/Scripts/python.exe");
    let python = if python == "python" && default.is_file() {
        default.display().to_string()
    } else {
        python
    };
    tauri::async_runtime::spawn_blocking(move||{
        fs::create_dir_all(dir.parent().unwrap()).map_err(err)?;
        fs::create_dir(&dir).map_err(err)?;
        let mut child=command(&python).current_dir(&dir)
            .args(["-B","-c",include_str!("../foley_bridge.py")])
            .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped())
            .spawn().map_err(err)?;
        let sent=child.stdin.take().unwrap().write_all(data.as_bytes());
        let report=output(child.wait_with_output().map_err(err)?)?;
        sent.map_err(err)?;
        let audio=fs::read(dir.join("Mix.wav")).map_err(err)?;
        let events=fs::read_to_string(dir.join("Sound.csv")).map_err(err)?;
        Ok(serde_json::json!({"report":report,"path":dir,"events":events,"audio":STANDARD.encode(audio)}))
    }).await.map_err(err)?
}
