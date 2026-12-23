use super::*;
use serde_json::{json, Value};
#[tauri::command]
pub async fn blender_job(
    app: tauri::AppHandle,
    job: String,
    exe: String,
    source: String,
    mut data: Value,
) -> ResultS<Value> {
    folder(&app, &job)?;
    let dir = app
        .path()
        .document_dir()
        .map_err(err)?
        .join("Video Agent Studio")
        .join(format!("Blender-{job}"));
    tauri::async_runtime::spawn_blocking(move || {
        let program = PathBuf::from(&exe);
        if !matches!(
            program.file_name().and_then(|s| s.to_str()),
            Some("blender" | "blender.exe" | "Blender")
        ) || (!program.is_absolute() && exe != "blender")
        {
            return Err("Choose an absolute Blender executable or blender on PATH".into());
        }
        let source = source.trim();
        let new = source.is_empty();
        if !new
            && (!PathBuf::from(source).is_absolute()
                || !source.to_lowercase().ends_with(".blend")
                || !PathBuf::from(source).is_file())
        {
            return Err("Choose an existing absolute .blend path".into());
        }
        let count = data["frames"].as_array().map_or(0, Vec::len);
        if !(1..=1800).contains(&count) {
            return Err("Invalid frame count".into());
        }
        data["new"] = json!(new);
        fs::create_dir_all(dir.parent().unwrap()).map_err(err)?;
        fs::create_dir(&dir).map_err(err)?;
        fs::write(dir.join("shot.json"), data.to_string()).map_err(err)?;
        let script = dir.join("studio.py");
        fs::write(&script, include_str!("blender.py")).map_err(err)?;
        let mut cmd = command(&exe);
        cmd.args(["--background", "--factory-startup", "--disable-autoexec"]);
        if !new {
            cmd.arg(source);
        }
        let run = cmd
            .args(["--python-exit-code", "1", "--python"])
            .arg(script)
            .arg("--")
            .arg(&dir)
            .output()
            .map_err(err)?;
        if !run.status.success() {
            return Err(format!(
                "Blender failed: {} {}",
                String::from_utf8_lossy(&run.stderr)
                    .chars()
                    .take(800)
                    .collect::<String>(),
                String::from_utf8_lossy(&run.stdout)
                    .lines()
                    .rev()
                    .take(10)
                    .collect::<Vec<_>>()
                    .join("\n")
            ));
        }
        let camera: Value =
            serde_json::from_slice(&fs::read(dir.join("camera.json")).map_err(err)?)
                .map_err(err)?;
        let mut result = json!({"project":dir.join("Scene.blend"),"camera":camera});
        if data["render"] == true {
            output(
                command("ffmpeg")
                    .current_dir(&dir)
                    .args([
                        "-v",
                        "error",
                        "-n",
                        "-framerate",
                        "30",
                        "-i",
                        "%d.png",
                        "-c:v",
                        "libx264",
                        "-pix_fmt",
                        "yuv420p",
                        "Shot.mp4",
                    ])
                    .output()
                    .map_err(err)?,
            )?;
            let file = dir.join("Shot.mp4");
            if fs::metadata(&file).map_err(err)?.len() > 128 * 1024 * 1024 {
                return Err("MP4 exceeds 128 MiB; import manually".into());
            }
            result["video"] = json!(STANDARD.encode(fs::read(file).map_err(err)?));
        }
        Ok(result)
    })
    .await
    .map_err(err)?
}
