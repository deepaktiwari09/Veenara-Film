use super::{command, err, ResultS};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use std::{
    fs,
    io::{Read, Write},
    path::PathBuf,
    process::Stdio,
    time::{Duration, Instant},
};

fn executable() -> ResultS<PathBuf> {
    let local = PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("Missing LOCALAPPDATA")?);
    sound_executable(&local)
}

fn sound_executable(local: &std::path::Path) -> ResultS<PathBuf> {
    [
        local.join("Veenara Sound").join("veenara-sound.exe"),
        local.join("Audio Agent Studio").join("audio-agent-studio.exe"),
    ]
    .into_iter()
    .find(|path| path.is_file())
    .ok_or_else(|| "Install Veenara Sound before connecting.".into())
}

#[test]
fn prefer_sound_but_support_legacy_installs() {
    let root = std::env::temp_dir().join(format!("film-sound-test-{}", std::process::id()));
    fs::create_dir(&root).unwrap();
    assert!(sound_executable(&root).is_err());
    for path in ["Audio Agent Studio/audio-agent-studio.exe", "Veenara Sound/veenara-sound.exe"] {
        let file = root.join(path);
        fs::create_dir(file.parent().unwrap()).unwrap();
        fs::write(&file, []).unwrap();
        assert_eq!(sound_executable(&root).unwrap(), file);
    }
    fs::remove_dir_all(root).unwrap();
}
fn request(name: &str, args: Value) -> ResultS<Value> {
    let allowed = match name {
        "discover" | "list_models" | "list_voices" | "library" | "speech_history" | "list_jobs" => {
            args == json!({})
        }
        "get_job_status" | "cancel_job" => {
            args["job"].as_u64().is_some_and(|n| n > 0)
                && args
                    .as_object()
                    .is_some_and(|o| o.keys().all(|k| k == "job" || k == "wait"))
                && args["wait"].as_u64().unwrap_or(0) <= 4
        }
        "speech_export" | "export_audio" => {
            args["id"].as_u64().is_some_and(|n| n > 0)
                && args.as_object().is_some_and(|o| o.len() == 1)
        }
        "generate_speech" | "generate_sound_effect" | "voice_save" | "narrate" => true,
        _ => false,
    };
    if !allowed {
        return Err("Unsupported Veenara Sound request".into());
    }
    let exe = executable()?;
    let mut input=json!({"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"veenara-film","version":env!("CARGO_PKG_VERSION")}}}).to_string();
    input.push_str("\n{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}\n");
    let call = if name == "discover" {
        json!({"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}})
    } else {
        json!({"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":format!("audio.{name}"),"arguments":args}})
    };
    input.push_str(&call.to_string());
    input.push('\n');
    if input.len() > 250 * 1024 {
        return Err("Audio request too large".into());
    }
    let mut child = command(exe.to_str().ok_or("Invalid Veenara Sound path")?)
        .arg("--mcp")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("Open Veenara Sound first ({}): {e}", exe.display()))?;
    let output = child.stdout.take().unwrap();
    let reader = std::thread::spawn(move || {
        let mut text = String::new();
        output
            .take(32 * 1024 * 1024)
            .read_to_string(&mut text)
            .map(|_| text)
    });
    let started = Instant::now();
    if let Err(e) = child.stdin.take().unwrap().write_all(input.as_bytes()) {
        let _ = child.kill();
        let _ = child.wait();
        return Err(err(e));
    }
    loop {
        if let Some(status) = child.try_wait().map_err(err)? {
            if !status.success() {
                return Err("Veenara Sound MCP exited. Open Veenara Sound first.".into());
            }
            break;
        }
        if started.elapsed() > Duration::from_secs(14) {
            let _ = child.kill();
            let _ = child.wait();
            return Err("Veenara Sound timed out. Check jobs before retrying.".into());
        }
        std::thread::sleep(Duration::from_millis(20));
    }
    let text = reader
        .join()
        .map_err(|_| "Audio response unavailable")?
        .map_err(err)?;
    let messages = text
        .lines()
        .map(serde_json::from_str::<Value>)
        .collect::<Result<Vec<_>, _>>()
        .map_err(err)?;
    let server = &messages
        .iter()
        .find(|m| m["id"] == 1)
        .ok_or("No handshake")?["result"]["serverInfo"];
    if !matches!(server["name"].as_str(), Some("veenara-sound" | "audio-agent-studio")) {
        return Err("Unexpected Veenara Sound server".into());
    }
    let reply = messages
        .iter()
        .find(|m| m["id"] == 2)
        .ok_or("No Veenara Sound response")?;
    if let Some(error) = reply["error"]["message"].as_str() {
        return Err(error.into());
    }
    let result = &reply["result"];
    if name == "discover" {
        let tools = result["tools"]
            .as_array()
            .ok_or("No tool catalog")?
            .iter()
            .map(|t| &t["name"])
            .collect::<Vec<_>>();
        return Ok(json!({"version":server["version"],"path":exe,"tools":tools}));
    }
    let value = result["content"][0]["text"]
        .as_str()
        .ok_or("Malformed Veenara Sound reply")?;
    if result["isError"] == true {
        return Err(value.into());
    }
    serde_json::from_str(value).map_err(err)
}
#[tauri::command]
pub async fn audio_agent(app: tauri::AppHandle, name: String, args: Value) -> ResultS<Value> {
    tauri::async_runtime::spawn_blocking(move || call(&app, name, args))
        .await
        .map_err(err)?
}
fn call(app: &tauri::AppHandle, name: String, args: Value) -> ResultS<Value> {
    if name == "open" {
        command(executable()?.to_str().ok_or("Missing Veenara Sound")?)
            .spawn()
            .map_err(err)?;
        return Ok(Value::Null);
    }
    let dir = super::home(app)?.join("Voice staging");
    if name == "voice_save" {
        let bytes = STANDARD
            .decode(args["data"].as_str().ok_or("Select a voice recording")?)
            .map_err(err)?;
        if bytes.is_empty() || bytes.len() > 16 * 1024 * 1024 {
            return Err("Reference limit: 16 MiB".into());
        }
        fs::create_dir_all(&dir).map_err(err)?;
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map_err(err)?
            .as_nanos();
        let path = dir.join(format!("ref-{stamp}.media"));
        if let Err(error) = fs::File::create_new(&path).map_err(err)?.write_all(&bytes) {
            let _ = fs::remove_file(&path);
            return Err(err(error));
        }
        let result = request(
            "voice_save",
            json!({"path":path,"profile":{"name":args["name"],"authorization":args["authorization"],"transcript":args["transcript"]}}),
        );
        if let Some(id) = result.as_ref().ok().and_then(|r| r["job"].as_u64()) {
            if let Err(error) = fs::write(dir.join(format!("{id}.ref")), stamp.to_string()) {
                let _ = fs::remove_file(&path);
                return Err(err(error));
            }
        } else {
            let _ = fs::remove_file(path);
        }
        return result;
    }
    let result = request(&name, args)?;
    if name == "get_job_status"
        && result["method"] == "audio.voice_save"
        && matches!(
            result["status"].as_str(),
            Some("done" | "failed" | "canceled")
        )
    {
        if let Some(id) = result["id"].as_u64() {
            let link = dir.join(format!("{id}.ref"));
            if let Some(stamp) = fs::read_to_string(&link)
                .ok()
                .and_then(|v| v.parse::<u128>().ok())
            {
                let _ = fs::remove_file(dir.join(format!("ref-{stamp}.media")));
                let _ = fs::remove_file(link);
            }
        }
    }
    Ok(result)
}
// Resolve paths from the completed export job, never from a webview file path.
#[tauri::command]
pub async fn audio_result(job: u64) -> ResultS<tauri::ipc::Response> {
    tauri::async_runtime::spawn_blocking(move || {
        let j = request("get_job_status", json!({"job":job}))?;
        if j["id"] != job
            || j["status"] != "done"
            || !matches!(
                j["method"].as_str(),
                Some("audio.speech_export" | "audio.export_audio")
            )
        {
            return Err("Expected a completed WAV export".into());
        }
        let file = PathBuf::from(j["result"].as_str().ok_or("Export did not return a path")?);
        let suffix = PathBuf::from("Agent exports")
            .join(format!("Job-{job}"))
            .join("Output.wav");
        if !file.is_absolute()
            || !file.ends_with(&suffix)
            || !file.canonicalize().map_err(err)?.ends_with(&suffix)
        {
            return Err("Unexpected Veenara Sound output location".into());
        }
        let mut bytes = Vec::new();
        fs::File::open(file)
            .map_err(err)?
            .take(160 * 1024 * 1024 + 1)
            .read_to_end(&mut bytes)
            .map_err(err)?;
        if bytes.len() > 160 * 1024 * 1024
            || !bytes.starts_with(b"RIFF")
            || bytes.get(8..12) != Some(b"WAVE")
        {
            return Err("Expected a WAV under 160 MiB".into());
        }
        Ok(tauri::ipc::Response::new(bytes))
    })
    .await
    .map_err(err)?
}
