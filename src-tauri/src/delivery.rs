use super::*;
fn profile(
    codec: &str,
    video: u32,
    audio: u32,
) -> ResultS<(&'static str, &'static str, &'static str)> {
    if !(250..=150000).contains(&video) || !(64..=320).contains(&audio) {
        return Err("Bitrate outside delivery range".into());
    }
    match codec {
        "h264" => Ok(("libx264", "aac", "mp4")),
        "hevc" => Ok(("libx265", "aac", "mp4")),
        "vp9" => Ok(("libvpx-vp9", "libopus", "webm")),
        _ => Err("Unsupported codec".into()),
    }
}
#[tauri::command]
pub async fn deliver(
    app: tauri::AppHandle,
    job: String,
    frames: u32,
    threads: usize,
    width: u32,
    height: u32,
    codec: String,
    video: u32,
    audio: u32,
) -> ResultS<String> {
    let dir = folder(&app, &job)?;
    let (encoder, sound, ext) = profile(&codec, video, audio)?;
    let dest = app
        .path()
        .document_dir()
        .map_err(err)?
        .join("Video Agent Studio");
    tauri::async_runtime::spawn_blocking(move || {
        fs::create_dir_all(&dest).map_err(err)?;
        let temp = dir.join(format!("output.{ext}"));
        let mut cmd = command("ffmpeg");
        cmd.current_dir(&dir).args([
            "-v",
            "error",
            "-n",
            "-framerate",
            "30",
            "-i",
            "%d.jpg",
            "-i",
            "audio.wav",
            "-pix_fmt",
            "yuv420p",
            "-c:v",
            encoder,
            "-threads:v",
            &threads.clamp(1, 24).to_string(),
            "-b:v",
            &format!("{video}k"),
            "-c:a",
            sound,
            "-ar",
            "48000",
            "-b:a",
            &format!("{audio}k"),
        ]);
        if ext == "webm" {
            cmd.args(["-row-mt", "1", "-cpu-used", "4"]);
        } else {
            cmd.args(["-movflags", "+faststart", "-preset", "fast"]);
            if codec == "hevc" {
                cmd.args(["-tag:v", "hvc1"]);
            }
        }
        output(cmd.arg(&temp).output().map_err(err)?)?;
        let report = output(
            command("ffprobe")
                .args([
                    "-v",
                    "error",
                    "-count_frames",
                    "-show_streams",
                    "-show_format",
                    "-of",
                    "json",
                ])
                .arg(&temp)
                .output()
                .map_err(err)?,
        )?;
        let probe: serde_json::Value = serde_json::from_str(&report).map_err(err)?;
        let v = &probe["streams"][0];
        let a = &probe["streams"][1];
        let duration = probe["format"]["duration"]
            .as_str()
            .unwrap_or("")
            .parse::<f64>()
            .map_err(err)?;
        if v["codec_name"] != codec
            || v["width"] != width
            || v["height"] != height
            || v["nb_read_frames"] != frames.to_string()
            || a["codec_name"] != if sound == "aac" { "aac" } else { "opus" }
            || a["sample_rate"] != "48000"
            || a["channels"] != 2
            || !duration.is_finite()
            || (duration - frames as f64 / 30.).abs() > 0.1
        {
            return Err("Delivery streams, frame count or duration mismatch".into());
        }
        output(
            command("ffmpeg")
                .args(["-v", "error", "-xerror", "-i"])
                .arg(&temp)
                .args(["-f", "null", "-"])
                .output()
                .map_err(err)?,
        )?;
        let path = dest.join(format!("Delivery-{codec}-{job}.{ext}"));
        let partial = path.with_extension("partial");
        if path.exists() || partial.exists() {
            return Err("Delivery already exists".into());
        }
        fs::copy(temp, &partial).map_err(err)?;
        fs::rename(partial, &path).map_err(err)?;
        Ok(format!("Verified {frames} frames · {}", path.display()))
    })
    .await
    .map_err(err)?
}
#[test]
fn bounded_profiles() {
    assert_eq!(profile("vp9", 5000, 160).unwrap().2, "webm");
    assert!(profile("h264", 0, 192).is_err());
    assert!(profile("custom", 8000, 192).is_err());
}
