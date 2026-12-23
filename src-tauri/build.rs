fn main() {
    println!("cargo:rerun-if-changed=../src");
    let npm = if cfg!(windows) { "npm.cmd" } else { "npm" };
    assert!(std::process::Command::new(npm)
        .current_dir("..")
        .args(["run", "mcp"])
        .status()
        .expect("Install Node and npm first")
        .success());
    tauri_build::build()
}
