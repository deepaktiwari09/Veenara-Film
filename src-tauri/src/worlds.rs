use super::{err, ResultS};
use rusqlite::{params, Connection, OpenFlags};
use serde_json::{json, Value};
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
};
const SOUND: &str = "io.github.deepaktiwari09.audioagentstudio/studio.sqlite";
fn local() -> ResultS<PathBuf> {
    std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .ok_or("Worlds requires Windows local storage.".into())
}
fn read_only(path: &Path) -> ResultS<Connection> {
    Connection::open_with_flags(path, OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(err)
}
fn library(root: &Path) -> ResultS<Connection> {
    let db = read_only(&root.join("library.sqlite"))?;
    let version: (i64, i64) = db
        .query_row(
            "SELECT application_id,user_version FROM pragma_application_id,pragma_user_version",
            [],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .map_err(err)?;
    if version != (1447382610, 1) {
        return Err("Unsupported Worlds library".into());
    }
    Ok(db)
}
fn sha(bytes: &[u8]) -> String {
    ring::digest::digest(&ring::digest::SHA256, bytes)
        .as_ref()
        .iter()
        .map(|x| format!("{x:02x}"))
        .collect()
}
fn snapshot(root: &Path, db: &Connection, id: &str, hash: &str) -> ResultS<Value> {
    if hash.len() != 64 || !hash.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err("Invalid world pin".into());
    }
    let kind: String = db
        .query_row(
            "SELECT kind FROM records WHERE editor='Worlds' AND source=? AND hash=?",
            params![id, hash],
            |r| r.get(0),
        )
        .map_err(|_| "Pinned revision missing. Restore its Worlds backup.")?;
    if !(1..=11).any(|v| kind == format!("world-v{v}")) {
        return Err("Newer world format. Update Film.".into());
    }
    let mut bytes = vec![];
    fs::File::open(root.join("blobs").join(&hash[..2]).join(hash))
        .map_err(err)?
        .take(8388609)
        .read_to_end(&mut bytes)
        .map_err(err)?;
    if bytes.len() > 8388608 || sha(&bytes) != hash {
        return Err("World checksum mismatch".into());
    }
    let w: Value = serde_json::from_slice(&bytes).map_err(err)?;
    if w["id"] != id || w["format"] != format!("veenara-{kind}") || !w["revision"].is_string() {
        return Err("World identity mismatch".into());
    }
    Ok(w)
}
#[tauri::command]
pub async fn world_heads() -> ResultS<Vec<Value>> {
    tauri::async_runtime::spawn_blocking(heads)
        .await
        .map_err(err)?
}
fn heads() -> ResultS<Vec<Value>> {
    let root = local()?.join("OpenSchooler/Veenara/Library");
    if !root.join("library.sqlite").exists() {
        return Ok(vec![]);
    }
    let db = library(&root)?;
    let mut stmt = db
        .prepare(
            "SELECT source,hash FROM records WHERE id IN
 (SELECT MAX(id) FROM records WHERE editor='Worlds' GROUP BY source)
 ORDER BY id DESC",
        )
        .map_err(err)?;
    let mut rows = stmt.query([]).map_err(err)?;
    let mut out = vec![];
    while let Some(row) = rows.next().map_err(err)? {
        let id: String = row.get(0).map_err(err)?;
        let hash: String = row.get(1).map_err(err)?;
        let w = snapshot(&root, &db, &id, &hash)?;
        if w["archived"] == false {
            out.push(
                json!({"id":id,"hash":hash,"name":w["details"]["name"],"revision":w["revision"]}),
            )
        }
    }
    Ok(out)
}
fn original(db: &Connection, id: &str, revision: &str) -> ResultS<Value> {
    let doc: String = db
        .query_row(
            "SELECT document FROM revisions
        WHERE title='Original Worlds take' AND json_valid(document)
        AND json_extract(document,'$.worlds.id')=?
        AND json_extract(document,'$.worlds.revision')=? ORDER BY id DESC LIMIT 1",
            params![id, revision],
            |r| r.get(0),
        )
        .map_err(|_| "No matching original take in Sound.")?;
    let t: Value = serde_json::from_str(&doc).map_err(err)?;
    if t["worlds"]["version"] != 1 || t["worlds"]["rate"] != 48000 {
        return Err("Unsupported Sound reference".into());
    }
    Ok(t)
}
#[tauri::command]
pub async fn world_snapshot(id: String, hash: String) -> ResultS<Value> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = local()?;
        let root = base.join("OpenSchooler/Veenara/Library");
        let w = snapshot(&root, &library(&root)?, &id, &hash)?;
        let take = read_only(&base.join(SOUND))
            .and_then(|db| original(&db, &id, w["revision"].as_str().unwrap()))
            .ok();
        Ok(json!({"world":w,"take":take}))
    })
    .await
    .map_err(err)?
}
#[tauri::command]
pub async fn world_audio(
    id: String,
    revision: String,
    project: String,
    asset: String,
) -> ResultS<tauri::ipc::Response> {
    tauri::async_runtime::spawn_blocking(move || stem(id, revision, project, asset))
        .await
        .map_err(err)?
}
fn stem(
    id: String,
    revision: String,
    project: String,
    asset: String,
) -> ResultS<tauri::ipc::Response> {
    let db = read_only(&local()?.join(SOUND))?;
    let t = original(&db, &id, &revision)?;
    let clip = t["clips"]
        .as_array()
        .and_then(|a| a.iter().find(|c| c["asset"] == asset))
        .ok_or("Unknown stem")?;
    if t["id"] != project {
        return Err("Sound take changed. Refresh before linking.".into());
    }
    let wav: Vec<u8> = db
        .query_row(
            "SELECT media FROM timeline_assets WHERE project=? AND id=? AND length(media)<=800000",
            params![project, asset],
            |r| r.get(0),
        )
        .map_err(err)?;
    if clip["worldSource"]["sha256"] != sha(&wav) {
        return Err("Sound stem checksum mismatch".into());
    }
    Ok(tauri::ipc::Response::new(wav))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pin_survives_head_change_and_rejects_corruption() {
        let root = std::env::temp_dir().join(format!("film-pin-test-{}", std::process::id()));
        fs::create_dir(&root).unwrap();
        let path = root.join("library.sqlite");
        let db = Connection::open(&path).unwrap();
        db.execute_batch("PRAGMA application_id=1447382610; PRAGMA user_version=1; CREATE TABLE records(editor,kind,source,hash)").unwrap();
        let mut pins = vec![];
        for rev in ["first", "next"] {
            let text =
                json!({"format":"veenara-world-v11","id":"valley","revision":rev}).to_string();
            let hash = sha(text.as_bytes());
            let dir = root.join("blobs").join(&hash[..2]);
            fs::create_dir_all(&dir).unwrap();
            fs::write(dir.join(&hash), text).unwrap();
            db.execute(
                "INSERT INTO records VALUES('Worlds','world-v11','valley',?)",
                [&hash],
            )
            .unwrap();
            pins.push(hash);
        }
        drop(db);
        let reader = library(&root).unwrap();
        assert!(reader.execute("DELETE FROM records", []).is_err());
        let pin = &pins[0];
        assert_eq!(
            snapshot(&root, &reader, "valley", pin).unwrap()["revision"],
            "first"
        );
        assert!(snapshot(&root, &reader, "wrong", pin).is_err());
        fs::write(root.join("blobs").join(&pin[..2]).join(pin), "bad").unwrap();
        assert!(snapshot(&root, &reader, "valley", pin).is_err());
        drop(reader);
        fs::remove_dir_all(root).unwrap();
    }
}
