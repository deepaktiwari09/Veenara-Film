use super::{command, err, home, ResultS};
use command_group::CommandGroup;
use std::{
    collections::HashMap,
    io::{Read, Write},
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    thread,
    time::{Duration, Instant},
};
use tauri::ipc::Channel;

type Stop = Arc<AtomicBool>;
#[derive(Default)]
pub struct Jobs(Mutex<HashMap<(String, String), Stop>>);
impl Jobs {
    pub fn stop_window(&self, label: &str) {
        if let Ok(jobs) = self.0.lock() {
            for ((owner, _), token) in jobs.iter() {
                if owner == label {
                    token.store(true, Ordering::Release)
                }
            }
        }
    }
}
#[tauri::command]
pub fn cancel_agent(window: tauri::Window, jobs: tauri::State<Jobs>, job: String) -> ResultS<()> {
    if let Some(token) = jobs
        .0
        .lock()
        .map_err(err)?
        .get(&(window.label().to_owned(), job))
    {
        token.store(true, Ordering::Release)
    }
    Ok(())
}

fn launcher(program: &str) -> Command {
    #[cfg(windows)]
    {
        if program == "opencode" {
            if let Some(dir) = std::env::var_os("LOCALAPPDATA") {
                let exe = std::path::PathBuf::from(dir).join("Programs/OpenCode/bin/opencode.exe");
                if exe.is_file() {
                    return command(&exe.to_string_lossy());
                }
            }
        }
        // npm shims are batch scripts. Launch known JS entry points with Node directly.
        let entry = match program {
            "opencode" => Some("opencode-ai/bin/opencode"),
            "codex" => Some("@openai/codex/bin/codex.js"),
            "gemini" => Some("@google/gemini-cli/bundle/gemini.js"),
            "claude" => Some("@anthropic-ai/claude-code/cli.js"),
            _ => None,
        };
        if let Some(entry) = entry {
            for dir in std::env::split_paths(&std::env::var_os("PATH").unwrap_or_default())
                .filter(|p| p.is_absolute())
            {
                let exe = dir.join(format!("{program}.exe"));
                if exe.is_file() {
                    return command(&exe.to_string_lossy());
                }
                let script = dir.join("node_modules").join(entry);
                if script.is_file() {
                    let mut c = command("node");
                    c.arg(script);
                    return c;
                }
            }
        }
    }
    command(program)
}
fn configure(c: &mut Command, adapter: &str, model: &str, probe: bool) -> ResultS<()> {
    if probe {
        c.arg("--version");
        return Ok(());
    }
    match adapter {
        "opencode" => {
            c.args(["run", "--format", "json"]);
        }
        "codex" => {
            c.args([
                "exec",
                "--skip-git-repo-check",
                "--ephemeral",
                "--sandbox",
                "read-only",
                "--json",
            ]);
        }
        "claude" => {
            c.args([
                "-p",
                "--verbose",
                "--output-format",
                "stream-json",
                "--include-partial-messages",
                "--tools",
                "",
            ]);
        }
        "gemini" => {
            c.args([
                "-p",
                "Follow the JSON request on stdin",
                "--output-format",
                "stream-json",
            ]);
        }
        "stdin" => (),
        _ => return Err("Unknown CLI adapter".into()),
    }
    if !model.trim().is_empty() {
        c.args(["--model", model.trim()]);
    }
    Ok(())
}

fn run(
    mut c: Command,
    prompt: String,
    stop: Stop,
    stream: impl Fn(Vec<u8>) -> bool,
) -> ResultS<String> {
    let version = c.get_args().any(|arg| arg == "--version");
    let timeout = Duration::from_secs(if prompt.is_empty() { 20 } else { 600 });
    c.stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut group = c.group();
    group.kill_on_drop(true);
    #[cfg(windows)]
    group.creation_flags(0x08000000);
    let mut child = group
        .spawn()
        .map_err(|e| format!("Could not start CLI: {e}. Check the executable in Settings."))?;
    let mut input = child.inner().stdin.take().unwrap();
    let out = child.inner().stdout.take().unwrap();
    let errors = child.inner().stderr.take().unwrap();
    // Drain both pipes even while a large project context is being sent.
    let writer = thread::spawn(move || input.write_all(prompt.as_bytes()));
    let (tx, rx) = std::sync::mpsc::sync_channel(32);
    fn pump(
        mut pipe: impl Read + Send + 'static,
        stderr: bool,
        tx: std::sync::mpsc::SyncSender<(bool, Vec<u8>)>,
    ) {
        thread::spawn(move || {
            let mut buf = [0; 8192];
            while let Ok(n) = pipe.read(&mut buf) {
                if n == 0 || tx.send((stderr, buf[..n].to_vec())).is_err() {
                    break;
                }
            }
        });
    }
    pump(out, false, tx.clone());
    pump(errors, true, tx);
    let start = Instant::now();
    let mut stdout = Vec::new();
    let mut stderr = Vec::new();
    let mut eof = false;
    let result = loop {
        if stop.load(Ordering::Acquire) {
            break Err("Agent cancelled".to_string());
        }
        if start.elapsed() > timeout {
            break Err("Agent timed out. Check CLI authentication and model.".into());
        }
        if !eof {
            match rx.recv_timeout(Duration::from_millis(30)) {
                Ok((true, bytes)) => {
                    stderr.extend(bytes);
                    if stderr.len() > 8192 {
                        stderr.drain(..stderr.len() - 8192);
                    }
                }
                Ok((false, bytes)) => {
                    stdout.extend_from_slice(&bytes);
                    if stdout.len() > 8 * 1024 * 1024 {
                        break Err("Agent output exceeds 8 MiB".into());
                    }
                    if !stream(bytes) {
                        break Err("Agent window disconnected".into());
                    }
                }
                Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => eof = true,
                _ => (),
            }
        } else {
            match child.try_wait() {
                Ok(Some(status)) => break Ok(status),
                Ok(None) => thread::sleep(Duration::from_millis(20)),
                Err(e) => break Err(err(e)),
            }
        }
    };
    let status = match result {
        Ok(s) => s,
        Err(e) => {
            let _ = child.kill();
            let _ = child.wait();
            return Err(e);
        }
    };
    if !status.success() {
        let structured = stdout.split(|&b| b == b'\n').rev().find_map(|line| {
            let event = serde_json::from_slice::<serde_json::Value>(line).ok()?;
            if !matches!(event["type"].as_str(), Some("error" | "turn.failed")) {
                return None;
            }
            [
                "/error/data/message",
                "/error/message",
                "/message",
                "/error",
            ]
            .iter()
            .find_map(|key| event.pointer(key)?.as_str().map(String::from))
        });
        let detail =
            structured.unwrap_or_else(|| String::from_utf8_lossy(&stderr).trim().to_owned());
        let detail = if detail.trim().is_empty() {
            "No diagnostic returned. Check the provider sign-in and selected model in Settings."
        } else {
            detail.trim()
        };
        return Err(format!(
            "CLI {status}: {}",
            detail.chars().take(1200).collect::<String>()
        ));
    }
    writer
        .join()
        .map_err(|_| "CLI input interrupted")?
        .map_err(err)?;
    if version && stdout.is_empty() && !stderr.is_empty() {
        return Ok(String::from_utf8_lossy(&stderr).trim().to_string());
    }
    String::from_utf8(stdout).map_err(err)
}

#[tauri::command]
pub async fn opencode_models(app: tauri::AppHandle, program: String) -> ResultS<serde_json::Value> {
    let dir = home(&app)?.join("agent");
    std::fs::create_dir_all(&dir).map_err(err)?;
    tauri::async_runtime::spawn_blocking(move || {
        let query = |args: &[&str]| {
            let mut c = launcher(program.trim());
            c.current_dir(&dir).args(args);
            run(c, String::new(), Stop::default(), |_| true)
        };
        let mut models = std::collections::BTreeMap::<String, Vec<String>>::new();
        if let Ok(raw) = query(&["api", "get", "/api/model"]) {
            if let Ok(response) = serde_json::from_str::<serde_json::Value>(&raw) {
                for row in response
                    .get("data")
                    .unwrap_or(&response)
                    .as_array()
                    .into_iter()
                    .flatten()
                {
                    if row["type"] != "chat" || row["enabled"] == false {
                        continue;
                    }
                    if let (Some(provider), Some(id)) =
                        (row["providerID"].as_str(), row["id"].as_str())
                    {
                        let variants = row["variants"]
                            .as_array()
                            .into_iter()
                            .flatten()
                            .filter_map(|v| v["id"].as_str().map(String::from))
                            .collect();
                        models.insert(format!("{provider}/{id}"), variants);
                    }
                }
            }
        }
        if models.is_empty() {
            for line in query(&["models"])?.lines().map(str::trim) {
                if line.contains('/') && !line.contains(char::is_whitespace) {
                    models.entry(line.to_owned()).or_default();
                }
            }
        }
        if models.is_empty() {
            return Err("No OpenCode models found. Check your CLI and connected providers.".into());
        }
        Ok(serde_json::json!(models))
    })
    .await
    .map_err(err)?
}

#[tauri::command]
pub async fn agent(
    app: tauri::AppHandle,
    window: tauri::Window,
    jobs: tauri::State<'_, Jobs>,
    job: String,
    program: String,
    adapter: String,
    model: String,
    prompt: String,
    stream: Channel<Vec<u8>>,
) -> ResultS<String> {
    let label = window.label().to_owned();
    let key = (label.clone(), job);
    let dir = home(&app)?.join("agent").join(&label);
    std::fs::create_dir_all(&dir).map_err(err)?;
    let mut c = launcher(program.trim());
    c.current_dir(dir);
    configure(&mut c, &adapter, &model, prompt.is_empty())?;
    let stop = Stop::default();
    {
        let mut active = jobs.0.lock().map_err(err)?;
        let limit = if label == "main" { 3 } else { 1 };
        if active.contains_key(&key)
            || active.keys().filter(|(owner, _)| owner == &label).count() >= limit
        {
            return Err("Agent capacity reached in this window".into());
        }
        active.insert(key.clone(), stop.clone());
    }
    let result = tauri::async_runtime::spawn_blocking(move || {
        run(c, prompt, stop, |bytes| stream.send(bytes).is_ok())
    })
    .await;
    jobs.0.lock().map_err(err)?.remove(&key);
    result.map_err(err)?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reports_provider_error_from_stdout_on_exit() {
        const FLAG: &str = "STUDIO_FAILING_PROVIDER";
        if std::env::var_os(FLAG).is_some() {
            println!(
                "{}",
                r#"{"type":"error","error":{"type":"provider.no-route","message":"Model unavailable: studio-invalid/missing"}}"#
            );
            std::process::exit(1);
        }
        let mut c = Command::new(std::env::current_exe().unwrap());
        c.args([
            "--exact",
            "agents::tests::reports_provider_error_from_stdout_on_exit",
            "--nocapture",
        ])
        .env(FLAG, "1");
        let message = run(c, String::new(), Stop::default(), |_| true).unwrap_err();
        assert!(
            message.contains("Model unavailable: studio-invalid/missing"),
            "{message}"
        );
    }

    #[test]
    fn provider_flags_are_arguments_not_shell_strings() {
        for (adapter, format) in [
            ("codex", "--json"),
            ("gemini", "stream-json"),
            ("claude", "stream-json"),
            ("opencode", "json"),
        ] {
            let mut cmd = Command::new("fixture");
            configure(&mut cmd, adapter, "a model", false).unwrap();
            let args: Vec<_> = cmd.get_args().collect();
            assert!(args.iter().any(|v| *v == format));
            assert_eq!(args.last().unwrap().to_str(), Some("a model"));
        }
    }

    #[test]
    fn cancel_while_child_waits_for_more_work() {
        // Re-enter this test in a separate process with no network or provider account.
        const FLAG: &str = "STUDIO_AGENT_TEST_CHILD";
        if std::env::var_os(FLAG).is_some() {
            let mut input = String::new();
            std::io::stdin().read_to_string(&mut input).unwrap();
            assert_eq!(input.len(), 256 * 1024);
            println!("RECEIVED_CONTEXT");
            std::io::stdout().flush().unwrap();
            thread::sleep(Duration::from_secs(5));
            return;
        }
        let mut cmd = Command::new(std::env::current_exe().unwrap());
        cmd.args(["--nocapture", "cancel_while_child_waits_for_more_work"])
            .env(FLAG, "1");
        let stop = Stop::default();
        let seen = stop.clone();
        let output = Mutex::new(Vec::new());
        let result = run(cmd, "x".repeat(256 * 1024), stop, |chunk| {
            let mut buf = output.lock().unwrap();
            buf.extend_from_slice(&chunk);
            if String::from_utf8_lossy(&buf).contains("RECEIVED_CONTEXT") {
                seen.store(true, Ordering::Release)
            }
            true
        });
        assert_eq!(result.unwrap_err(), "Agent cancelled");
    }
}
