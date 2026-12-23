use super::*;
#[tauri::command]
pub async fn exchange_job(
    app: tauri::AppHandle,
    job: String,
    frames: u32,
    otio: String,
    xml: String,
    edl: String,
    scene: String,
) -> ResultS<String> {
    let src = folder(&app, &job)?;
    let dest = app
        .path()
        .document_dir()
        .map_err(err)?
        .join("Video Agent Studio")
        .join(format!("Exchange-{job}"));
    tauri::async_runtime::spawn_blocking(move || {
        if !(1..=18000).contains(&frames) {
            return Err("Invalid exchange duration".into());
        }
        let work = dest.with_extension("partial");
        fs::create_dir_all(dest.parent().unwrap()).map_err(err)?;
        fs::create_dir(&work).map_err(err)?;
        let result = (|| {
            let images = work.join("Frames");
            fs::create_dir(&images).map_err(err)?;
            for i in 0..frames {
                fs::copy(
                    src.join(format!("{i}.jpg")),
                    images.join(format!("{i:06}.jpg")),
                )
                .map_err(err)?;
            }
            for entry in fs::read_dir(&src).map_err(err)? {
                let name = entry.map_err(err)?.file_name();
                if name.to_string_lossy().starts_with("Stem-") {
                    fs::copy(src.join(&name), work.join(name)).map_err(err)?;
                }
            }
            fs::copy(src.join("audio.wav"), work.join("Master.wav")).map_err(err)?;
            output(
                command("ffmpeg")
                    .current_dir(&work)
                    .args([
                        "-v",
                        "error",
                        "-n",
                        "-framerate",
                        "30",
                        "-i",
                        "Frames/%06d.jpg",
                        "-c:v",
                        "prores_ks",
                        "-profile:v",
                        "2",
                        "-pix_fmt",
                        "yuv422p10le",
                        "Picture.mov",
                    ])
                    .output()
                    .map_err(err)?,
            )?;
            let count = output(
                command("ffprobe")
                    .current_dir(&work)
                    .args([
                        "-v",
                        "error",
                        "-count_frames",
                        "-show_entries",
                        "stream=nb_read_frames",
                        "-of",
                        "csv=p=0",
                        "Picture.mov",
                    ])
                    .output()
                    .map_err(err)?,
            )?;
            if count.trim() != frames.to_string() {
                return Err("Exchange frame count mismatch".into());
            }
            for (name, data) in [
                ("Edit.otio", otio),
                ("Edit.xml", xml),
                ("Edit.edl", edl),
                ("Source.vascene", scene),
            ] {
                fs::write(work.join(name), data).map_err(err)?;
            }
            fs::rename(&work, &dest).map_err(err)?;
            Ok(dest.display().to_string())
        })();
        if result.is_err() {
            let _ = fs::remove_dir_all(work);
        }
        result
    })
    .await
    .map_err(err)?
}
