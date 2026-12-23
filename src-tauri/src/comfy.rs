use super::*;
use serde_json::Value;
fn allowed(route: &str, post: bool) -> bool {
    if post {
        return route == "/prompt";
    }
    matches!(route, "/queue" | "/object_info")
        || route
            .strip_prefix("/history/")
            .is_some_and(|s| !s.is_empty() && s.bytes().all(|c| c.is_ascii_hexdigit() || c == b'-'))
        || (route.starts_with("/view?filename=")
            && route
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b"/?=%&-._+*".contains(&b)))
}
#[tauri::command]
pub async fn comfy(port: u16, route: String, payload: Option<Value>) -> ResultS<String> {
    if port == 0 || !allowed(&route, payload.is_some()) {
        return Err("Invalid ComfyUI route".into());
    }
    tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = command(if cfg!(windows) { "curl.exe" } else { "curl" });
        cmd.args([
            "-q",
            "--noproxy",
            "*",
            "--globoff",
            "--fail",
            "--silent",
            "--show-error",
            "--max-time",
            "120",
            "--max-filesize",
            "134217728",
        ])
        .arg(format!("http://127.0.0.1:{port}{route}"));
        if payload.is_some() {
            cmd.args([
                "-H",
                "Content-Type: application/json",
                "--data-binary",
                "@-",
            ])
            .stdin(Stdio::piped());
        }
        let mut child = cmd
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(err)?;
        if let Some(data) = payload {
            child
                .stdin
                .take()
                .unwrap()
                .write_all(data.to_string().as_bytes())
                .map_err(err)?;
        }
        let result = child.wait_with_output().map_err(err)?;
        if route.starts_with("/view?") && result.status.success() {
            Ok(STANDARD.encode(result.stdout))
        } else {
            output(result)
        }
    })
    .await
    .map_err(err)?
}
#[tauri::command]
pub async fn still_clip(app: tauri::AppHandle, job: String, data: String) -> ResultS<String> {
    let dir = folder(&app, &job)?;
    tauri::async_runtime::spawn_blocking(move || {
        fs::create_dir_all(dir.parent().unwrap()).map_err(err)?;
        fs::create_dir(&dir).map_err(err)?;
        let result = (|| {
            let image = STANDARD.decode(data).map_err(err)?;
            if !(image.starts_with(b"\x89PNG")
                || image.starts_with(b"\xff\xd8\xff")
                || image.get(8..12) == Some(b"WEBP"))
            {
                return Err("Expected PNG, JPEG or WebP".into());
            }
            fs::write(dir.join("image"), image).map_err(err)?;
            output(
                command("ffmpeg")
                    .current_dir(&dir)
                    .args([
                        "-v",
                        "error",
                        "-n",
                        "-f",
                        "image2",
                        "-loop",
                        "1",
                        "-framerate",
                        "30",
                        "-i",
                        "image",
                        "-frames:v",
                        "90",
                        "-vf",
                        "pad=ceil(iw/2)*2:ceil(ih/2)*2",
                        "-c:v",
                        "libx264",
                        "-pix_fmt",
                        "yuv420p",
                        "Still.mp4",
                    ])
                    .output()
                    .map_err(err)?,
            )?;
            Ok(STANDARD.encode(fs::read(dir.join("Still.mp4")).map_err(err)?))
        })();
        let _ = fs::remove_dir_all(dir);
        result
    })
    .await
    .map_err(err)?
}
#[test]
fn restrict_routes() {
    assert!(allowed("/prompt", true));
    assert!(!allowed("/interrupt", true));
    assert!(!allowed("/history/../queue", false));
}
