#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use base64::{engine::general_purpose::STANDARD, Engine};
use rusqlite::Connection;
use std::{
    fs,
    io::Write,
    path::PathBuf,
    process::{Command, Stdio},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::Manager;
type ResultS<T> = Result<T, String>;
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
fn home(app: &tauri::AppHandle) -> ResultS<PathBuf> {
    let dir = app.path().app_data_dir().map_err(err)?;
    fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}
fn db(app: &tauri::AppHandle) -> ResultS<Connection> {
    let con = Connection::open(home(app)?.join("studio.sqlite")).map_err(err)?;
    con.execute_batch(
        "CREATE TABLE IF NOT EXISTS revisions(id INTEGER PRIMARY KEY, data TEXT NOT NULL);",
    )
    .map_err(err)?;
    Ok(con)
}
#[tauri::command]
fn load(app: tauri::AppHandle) -> ResultS<Option<String>> {
    use rusqlite::OptionalExtension;
    db(&app)?
        .query_row(
            "SELECT data FROM revisions ORDER BY id DESC LIMIT 1",
            [],
            |r| r.get(0),
        )
        .optional()
        .map_err(err)
}
#[tauri::command]
fn save(app: tauri::AppHandle, data: String) -> ResultS<()> {
    let mut con = db(&app)?;
    let tx = con.transaction().map_err(err)?;
    tx.execute("INSERT INTO revisions(data) VALUES(?)", [data])
        .map_err(err)?;
    tx.execute(
        "DELETE FROM revisions WHERE id <= (SELECT MAX(id)-100 FROM revisions)",
        [],
    )
    .map_err(err)?;
    tx.commit().map_err(err)
}
fn command(program: &str) -> Command {
    let mut c = Command::new(program);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x08000000);
    }
    #[cfg(target_os = "macos")]
    c.env(
        "PATH",
        format!(
            "/opt/homebrew/bin:/usr/local/bin:{}",
            std::env::var("PATH").unwrap_or_default()
        ),
    );
    c
}
fn output(o: std::process::Output) -> ResultS<String> {
    if !o.status.success() {
        return Err(String::from_utf8_lossy(&o.stderr)
            .chars()
            .take(1800)
            .collect());
    }
    Ok(String::from_utf8_lossy(&o.stdout).into_owned())
}
#[tauri::command]
async fn agent(
    app: tauri::AppHandle,
    program: String,
    adapter: String,
    model: String,
    prompt: String,
) -> ResultS<String> {
    let dir = home(&app)?.join("agent");
    fs::create_dir_all(&dir).map_err(err)?;
    tauri::async_runtime::spawn_blocking(move || {
        #[cfg(windows)]
        let program = if program == "opencode" {
            std::env::var_os("LOCALAPPDATA")
                .map(PathBuf::from)
                .map(|p| p.join("Programs/OpenCode/bin/opencode.exe"))
                .filter(|p| p.is_file())
                .map(|p| p.display().to_string())
                .unwrap_or(program)
        } else {
            program
        };
        let mut c = command(&program);
        c.current_dir(dir);
        if prompt.is_empty() {
            return output(c.arg("--version").output().map_err(err)?);
        }
        match adapter.as_str() {
            "opencode" => {
                c.arg("run");
            }
            "claude" => {
                c.arg("-p");
            }
            "codex" => {
                c.args(["exec", "--skip-git-repo-check"]);
            }
            "gemini" => {
                c.args(["-p", "Follow the JSON instructions from stdin"]);
            }
            "stdin" => (),
            _ => return Err("Unknown adapter".into()),
        }
        if !model.is_empty() {
            c.args(["--model", &model]);
        }
        let mut child = c
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(err)?;
        child
            .stdin
            .take()
            .unwrap()
            .write_all(prompt.as_bytes())
            .map_err(err)?;
        output(child.wait_with_output().map_err(err)?)
    })
    .await
    .map_err(err)?
}
fn folder(app: &tauri::AppHandle, job: &str) -> ResultS<PathBuf> {
    if job.len() != 36 || !job.chars().all(|c| c.is_ascii_hexdigit() || c == '-') {
        return Err("Invalid job".into());
    }
    Ok(home(app)?.join("jobs").join(job))
}
#[tauri::command]
fn put(app: tauri::AppHandle, job: String, frame: i32, data: String) -> ResultS<()> {
    let dir = folder(&app, &job)?;
    fs::create_dir_all(&dir).map_err(err)?;
    let name = if frame < 0 {
        "audio.wav".into()
    } else {
        format!("{frame}.jpg")
    };
    fs::write(dir.join(name), STANDARD.decode(data).map_err(err)?).map_err(err)
}
#[tauri::command]
fn clean(app: tauri::AppHandle, job: String) -> ResultS<()> {
    fs::remove_dir_all(folder(&app, &job)?).map_err(err)
}
#[tauri::command]
async fn finish(app: tauri::AppHandle, job: String, frames: u32) -> ResultS<String> {
    let dir = folder(&app, &job)?;
    let dest = app
        .path()
        .document_dir()
        .map_err(err)?
        .join("Video Agent Studio");
    fs::create_dir_all(&dest).map_err(err)?;
    tauri::async_runtime::spawn_blocking(move || {
        let path = dest.join(format!(
            "Studio-{}.mp4",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_err(err)?
                .as_millis()
        ));
        output(
            command("ffmpeg")
                .current_dir(dir)
                .args([
                    "-v",
                    "error",
                    "-n",
                    "-framerate",
                    "30",
                    "-i",
                    "%d.jpg",
                    "-i",
                    "audio.wav",
                    "-vf",
                    "scale=out_color_matrix=bt709,format=yuv420p",
                    "-c:v",
                    "libx264",
                    "-bsf:v","h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1",
                    "-crf",
                    "16",
                    "-colorspace",
                    "bt709",
                    "-color_trc",
                    "bt709",
                    "-color_primaries",
                    "bt709",
                    "-af",
                    "loudnorm=I=-15:TP=-1.7:LRA=7",
                    "-ar",
                    "48000",
                    "-c:a",
                    "aac",
                    "-b:a",
                    "192k",
                    "-movflags",
                    "+faststart",
                ])
                .arg(&path)
                .output()
                .map_err(err)?,
        )?;
        let count = output(
            command("ffprobe")
                .args([
                    "-v",
                    "error",
                    "-count_frames",
                    "-select_streams",
                    "v:0",
                    "-show_entries",
                    "stream=nb_read_frames",
                    "-of",
                    "csv=p=0",
                ])
                .arg(&path)
                .output()
                .map_err(err)?,
        )?;
        if count.trim() != frames.to_string() {
            return Err(format!("Expected {frames} frames, decoded {count}"));
        }
        output(
            command("ffmpeg")
                .args(["-v", "error", "-xerror", "-i"])
                .arg(&path)
                .args(["-f", "null", "-"])
                .output()
                .map_err(err)?,
        )?;
        Ok(path.display().to_string())
    })
    .await
    .map_err(err)?
}
#[tauri::command]
async fn lab(
    app: tauri::AppHandle,
    python: String,
    options: String,
    job: String,
) -> ResultS<String> {
    folder(&app, &job)?;
    #[cfg(windows)]
    let python = if python == "python" {
        app.path()
            .home_dir()
            .ok()
            .map(|p| p.join("ClipifyAI/.venv/Scripts/python.exe"))
            .filter(|p| p.is_file())
            .map(|p| p.display().to_string())
            .unwrap_or(python)
    } else {
        python
    };
    let dir = app
        .path()
        .document_dir()
        .map_err(err)?
        .join("Video Agent Studio")
        .join(job);
    fs::create_dir_all(&dir).map_err(err)?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut child = command(&python)
            .current_dir(&dir)
            .args(["-B", "-c", include_str!("../lab.py")])
            .stdin(Stdio::piped())
            .stdout(Stdio::null())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(err)?;
        child
            .stdin
            .take()
            .unwrap()
            .write_all(options.as_bytes())
            .map_err(err)?;
        output(child.wait_with_output().map_err(err)?)
            .map_err(|e| format!("{}: {e}", dir.display()))?;
        Ok(dir
            .join("Director/Audio-v1/With-Sound.mp4")
            .display()
            .to_string())
    })
    .await
    .map_err(err)?
}
fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            load, save, agent, put, clean, finish, lab
        ])
        .run(tauri::generate_context!())
        .expect("Studio runtime failed");
}
