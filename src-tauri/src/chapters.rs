use super::*;

fn manifest(names: &[String], counts: &[u32]) -> ResultS<String> {
    if !(2..=64).contains(&names.len()) || names.len() != counts.len() {
        return Err("Invalid chapter count".into());
    }
    let mut list = String::new();
    for (name, frames) in names.iter().zip(counts) {
        let stamp = name
            .strip_prefix("Studio-")
            .and_then(|n| n.strip_suffix(".mp4"))
            .unwrap_or("");
        if stamp.is_empty()
            || !stamp.bytes().all(|b| b.is_ascii_digit())
            || !(1..=18000).contains(frames)
        {
            return Err("Invalid chapter".into());
        }
        list.push_str(&format!(
            "file '{}'\nduration {:.9}\n",
            name,
            *frames as f64 / 30.0
        ));
    }
    Ok(list)
}

#[tauri::command]
pub async fn join_chapters(
    app: tauri::AppHandle,
    names: Vec<String>,
    counts: Vec<u32>,
    job: String,
) -> ResultS<String> {
    folder(&app, &job)?;
    let list = manifest(&names, &counts)?;
    let dest = app
        .path()
        .document_dir()
        .map_err(err)?
        .join("Video Agent Studio");
    tauri::async_runtime::spawn_blocking(move || {
        let path = dest.join(format!("Master-{job}.mp4"));
        let file = dest.join(format!("{job}.ffconcat"));
        let frames: u32 = counts.iter().sum();
        fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&file)
            .map_err(err)?
            .write_all(list.as_bytes())
            .map_err(err)?;
        let result = command("ffmpeg")
            .args(["-v", "error", "-n", "-f", "concat", "-safe", "1", "-i"])
            .arg(&file)
            .args([
                "-c:v",
                "copy",
                "-af",
                "aresample=async=1:first_pts=0",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
                "-movflags",
                "+faststart",
            ])
            .arg(&path)
            .output();
        let _ = fs::remove_file(file);
        output(result.map_err(err)?)?;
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
            return Err(format!(
                "Master frame mismatch: expected {frames}, got {count}"
            ));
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

#[test]
fn validates_chapter_names_and_timing() {
    assert!(manifest(&["Studio-1.mp4".into(), "../other.mp4".into()], &[30, 30]).is_err());
    assert!(
        manifest(&["Studio-1.mp4".into(), "Studio-2.mp4".into()], &[45, 30])
            .unwrap()
            .contains("duration 1.500000000")
    );
}
