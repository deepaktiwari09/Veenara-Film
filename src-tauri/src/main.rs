#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use base64::{engine::general_purpose::STANDARD, Engine};
mod storage;
mod worlds;
mod engine;
mod engine_client;
fn heavy<T:Send+'static>(name:&'static str,work:impl FnOnce()->ResultS<T>+Send+'static)->tauri::async_runtime::JoinHandle<ResultS<T>>{
    tauri::async_runtime::spawn_blocking(move||{
        let mut job=engine::Ticket::new(name)?;
        job.wait(||false)?;
        let result=work();
        job.finish(if result.is_ok(){"completed"}else{"failed"})?;
        result
    })
}
mod live_mcp;
mod audio_agent;
mod speech;
mod foley;
use std::{
    fs,
    io::Write,
    path::PathBuf,
    process::{Command, Stdio},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::Manager;
type ResultS<T> = Result<T, String>;
fn export_root(app: &tauri::AppHandle) -> ResultS<PathBuf> {
    Ok(app.path().document_dir().map_err(err)?.join("Veenara Film"))
}
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}
fn home(app: &tauri::AppHandle) -> ResultS<PathBuf> {
    let dir = app.path().app_data_dir().map_err(err)?;
    fs::create_dir_all(&dir).map_err(err)?;
    Ok(dir)
}
fn command(program: &str) -> Command {
    #[cfg(windows)]
    let bundled = if matches!(program, "ffmpeg" | "ffprobe") {
        std::env::current_exe().ok().and_then(|exe| {
            Some(exe.parent()?.join("media").join(format!("{program}.exe")))
        })
    } else {
        None
    };
    #[cfg(windows)]
    let mut c = match bundled {
        Some(path) if path.is_file() || !cfg!(debug_assertions) => Command::new(path),
        _ => Command::new(program),
    };
    #[cfg(not(windows))]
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
mod agents;
mod chapters;
mod blender;
mod comfy;
mod hyper;
mod exchange;
mod delivery;
fn folder(app: &tauri::AppHandle, job: &str) -> ResultS<PathBuf> {
    if job.len() != 36 || !job.chars().all(|c| c.is_ascii_hexdigit() || c == '-') {
        return Err("Invalid job".into());
    }
    Ok(home(app)?.join("jobs").join(job))
}
#[tauri::command]
async fn save_stem(app:tauri::AppHandle,job:String,index:i32,data:String)->ResultS<String>{
    folder(&app,&job)?;
    let dir = export_root(&app)?.join(format!("Stems-{job}"));
    tauri::async_runtime::spawn_blocking(move||{
        fs::create_dir_all(&dir).map_err(err)?;
        let name=if index<0{"Master.wav".to_owned()}else{format!("{index:03}.wav")};
        let bytes=STANDARD.decode(data).map_err(err)?;
        if !bytes.starts_with(b"RIFF") || bytes.get(8..12)!=Some(b"WAVE"){return Err("Expected WAV".into())}
        fs::OpenOptions::new().write(true).create_new(true).open(dir.join(name)).map_err(err)?.write_all(&bytes).map_err(err)?;
        Ok(dir.display().to_string())
    }).await.map_err(err)?
}
#[tauri::command]
fn put(app: tauri::AppHandle, job: String, frame: i32, data: String) -> ResultS<()> {
    let dir = folder(&app, &job)?;
    fs::create_dir_all(&dir).map_err(err)?;
    let name = if frame < -1 {
        format!("Stem-{:03}.wav", -2-frame)
    } else if frame < 0 {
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
async fn finish(app: tauri::AppHandle, job: String, frames: u32, proxy:Option<bool>, mastered:Option<bool>, threads:Option<usize>) -> ResultS<String> {
    let cores = std::thread::available_parallelism().map_or(1, |n| n.get());
    let limit = threads.unwrap_or(cores).clamp(1, cores.min(24)).to_string();
    let dir = folder(&app, &job)?;
    let dest = export_root(&app)?;
    fs::create_dir_all(&dest).map_err(err)?;
    tauri::async_runtime::spawn_blocking(move || {
        let path = if proxy==Some(true){dir.join("Sequence.mp4")}else{dest.join(format!(
            "Studio-{}.mp4",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map_err(err)?
                .as_millis()
        ))};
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
                    "-threads:v", &limit,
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
                    if mastered==Some(true)||proxy==Some(true){"anull"}else{"loudnorm=I=-15:TP=-1.7:LRA=7"},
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
        if proxy==Some(true){
            if fs::metadata(&path).map_err(err)?.len()>128*1024*1024{return Err("Sequence proxy exceeds 128 MiB".into())}
            return Ok(STANDARD.encode(fs::read(path).map_err(err)?))
        }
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
    let dir = export_root(&app)?.join(job);
    fs::create_dir_all(&dir).map_err(err)?;
    heavy("Film lab",move || {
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
#[tauri::command]
async fn open_window(
    app: tauri::AppHandle,
    project: Option<usize>,
    name: String,
    timeline: usize,
    frame: usize,
) -> ResultS<()> {
    let label = project
        .map(|i| format!("project-{i}"))
        .unwrap_or_else(|| "main".into());
    if let Some(window) = app.get_webview_window(&label) {
        window.unminimize().map_err(err)?;
        return window.set_focus().map_err(err);
    }
    let title = if project.is_some() {
        format!(
            "{} — Veenara Film",
            name.chars()
                .filter(|c| !c.is_control())
                .take(100)
                .collect::<String>()
        )
    } else {
        "Veenara Film".into()
    };
    let url =
        tauri::WebviewUrl::App(format!("index.html?timeline={timeline}&frame={frame}").into());
    tauri::WebviewWindowBuilder::new(&app, label, url)
        .title(title)
        .inner_size(1440., 930.)
        .min_inner_size(1040., 740.)
        .build()
        .map_err(err)?;
    Ok(())
}
#[tauri::command]
fn mcp_config(app: tauri::AppHandle) -> ResultS<String> {
    let root = home(&app)?.join("MCP");
    let shared = root.join("Scenes");
    fs::create_dir_all(&shared).map_err(err)?;
    let script = root.join("studio.mjs");
    fs::write(&script, include_bytes!("../../gen/studio.mjs")).map_err(err)?;
    let live = root.join("Live");
    fs::create_dir_all(&live).map_err(err)?;
    Ok(serde_json::json!({"mcpServers":{"video-agent":{"command":"node","args":[script,shared,live]}}}).to_string())
}
fn main() {
    tauri::Builder::default()
        .on_page_load(|view, payload| {
            if matches!(payload.event(),tauri::webview::PageLoadEvent::Started){
                engine_client::release(view.label());
            }
        })
        .manage(agents::Jobs::default())
        .on_window_event(|window, event| {
            if matches!(event, tauri::WindowEvent::Destroyed) {
                engine_client::release(window.label());
                window.state::<agents::Jobs>().stop_window(window.label())
            }
        })
        .invoke_handler(tauri::generate_handler![
            worlds::world_heads,
            worlds::world_snapshot,
            worlds::world_audio,
            engine_client::engine_job,
            speech::speech,
            foley::direct_sound,
            open_window,
            storage::history,
            storage::verify_library,
            storage::read_revision,
            storage::save,
            agents::agent,
            agents::opencode_models,
            agents::cancel_agent,
            put,
            save_stem,
            clean,
            finish,
            chapters::join_chapters,
            blender::blender_job,
            comfy::comfy,
            comfy::still_clip,
            hyper::hyper_project,
            exchange::exchange_job,
            delivery::deliver,
            mcp_config,
            live_mcp::mcp_next,
            live_mcp::mcp_reply,
            audio_agent::audio_agent,
            audio_agent::audio_result,
            lab
        ])
        .run(tauri::generate_context!())
        .expect("Studio runtime failed");
}
