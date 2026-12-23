use super::*;
#[tauri::command]
pub async fn hyper_project(
    app: tauri::AppHandle,
    job: String,
    index: String,
    scenes: Vec<String>,
    gsap: String,
    manifest: String,
) -> ResultS<String> {
    folder(&app, &job)?;
    if scenes.is_empty() || scenes.len() > 500 {
        return Err("Use 1–500 graphic beats".into());
    }
    let root = app
        .path()
        .document_dir()
        .map_err(err)?
        .join("Video Agent Studio")
        .join(format!("HyperFrames-{job}"));
    tauri::async_runtime::spawn_blocking(move || {
        fs::create_dir_all(root.parent().unwrap()).map_err(err)?;
        fs::create_dir(&root).map_err(err)?;
        fs::create_dir(root.join("compositions")).map_err(err)?;
        fs::create_dir(root.join("assets")).map_err(err)?;
        fs::write(root.join("assets/gsap.min.js"), gsap).map_err(err)?;
        fs::write(root.join("graphics.json"), manifest).map_err(err)?;
        for (i, html) in scenes.iter().enumerate() {
            fs::write(root.join(format!("compositions/beat{i}.html")), html).map_err(err)?;
        }
        fs::write(root.join("index.html"), index).map_err(err)?;
        Ok(root.display().to_string())
    })
    .await
    .map_err(err)?
}
