use super::{err, home, ResultS};
use rusqlite::{params, Connection, TransactionBehavior};
use serde_json::{json, Value};
use std::path::Path;

fn open(path: &Path) -> ResultS<Connection> {
    let mut db = Connection::open(path).map_err(err)?;
    let version: i32 = db
        .query_row("PRAGMA user_version", [], |r| r.get(0))
        .map_err(err)?;
    match version {
        2 => return Ok(db),
        0 => (),
        _ => {
            return Err(format!(
                "Unsupported library schema {version}. Open with a compatible Studio version."
            ))
        }
    }
    let legacy: bool = db
        .query_row(
            "SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='revisions')",
            [],
            |r| r.get(0),
        )
        .map_err(err)?;
    if legacy {
        let backup = path.with_extension(format!(
            "before-v2-{}.sqlite",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map_err(err)?
                .as_nanos()
        ));
        db.execute("VACUUM INTO ?1", [backup.to_string_lossy().as_ref()])
            .map_err(err)?;
    }
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(err)?;
    tx.execute_batch(
        "CREATE TABLE IF NOT EXISTS revisions(id INTEGER PRIMARY KEY, data TEXT NOT NULL);
        ALTER TABLE revisions ADD COLUMN created INTEGER;
        ALTER TABLE revisions ADD COLUMN label TEXT;
        PRAGMA user_version=2;",
    )
    .map_err(err)?;
    tx.commit().map_err(err)?;
    Ok(db)
}

#[tauri::command]
pub async fn verify_library(app: tauri::AppHandle, backup: bool) -> ResultS<String> {
    let path = home(&app)?.join("studio.sqlite");
    tauri::async_runtime::spawn_blocking(move || verify_copy(&path, backup))
        .await
        .map_err(err)?
}

fn verify_copy(path: &Path, backup: bool) -> ResultS<String> {
    let check = |db: &Connection| -> ResultS<i64> {
        let result: String = db
            .query_row("PRAGMA integrity_check", [], |r| r.get(0))
            .map_err(err)?;
        if result != "ok" {
            return Err(result);
        }
        db.query_row("SELECT count(*) FROM revisions", [], |r| r.get(0))
            .map_err(err)
    };
    let db = Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
        .map_err(err)?;
    let count = check(&db)?;
    if !backup {
        return Ok(format!("Integrity OK · {count} revisions"));
    }
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(err)?
        .as_nanos();
    let copy = path.with_extension(format!("backup-{stamp}.sqlite"));
    db.execute("VACUUM INTO ?1", [copy.to_string_lossy().as_ref()])
        .map_err(err)?;
    let saved = check(
        &Connection::open_with_flags(&copy, rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY)
            .map_err(err)?,
    )?;
    Ok(format!("Verified {saved} revisions · {}", copy.display()))
}

#[test]
fn verifies_backup_independently() {
    let path = std::env::temp_dir().join(format!("studio-check-{}.sqlite", std::process::id()));
    let db = open(&path).unwrap();
    db.execute("INSERT INTO revisions(data) VALUES ('test')", [])
        .unwrap();
    drop(db);
    let status = verify_copy(&path, true).unwrap();
    let copy = Path::new(status.split(" · ").last().unwrap());
    std::fs::remove_file(path).unwrap();
    assert_eq!(
        verify_copy(copy, false).unwrap(),
        "Integrity OK · 1 revisions"
    );
    std::fs::remove_file(copy).unwrap();
}

#[tauri::command]
pub fn history(app: tauri::AppHandle) -> ResultS<Vec<Value>> {
    let db = open(&home(&app)?.join("studio.sqlite"))?;
    let mut stmt = db
        .prepare("SELECT id,created,label FROM revisions ORDER BY id DESC")
        .map_err(err)?;
    let rows=stmt.query_map([],|r|Ok(json!({"id":r.get::<_,i64>(0)?,"created":r.get::<_,Option<i64>>(1)?,"label":r.get::<_,Option<String>>(2)?}))).map_err(err)?;
    rows.collect::<Result<_, _>>().map_err(err)
}

#[tauri::command]
pub fn read_revision(app: tauri::AppHandle, id: i64) -> ResultS<String> {
    open(&home(&app)?.join("studio.sqlite"))?
        .query_row("SELECT data FROM revisions WHERE id=?", [id], |r| r.get(0))
        .map_err(err)
}

fn append(
    db: &mut Connection,
    expected: i64,
    data: &str,
    label: Option<String>,
    keep: u32,
) -> ResultS<i64> {
    if !(10..=500).contains(&keep)
        || label
            .as_ref()
            .is_some_and(|v| v.trim().is_empty() || v.len() > 320)
    {
        return Err("Invalid version settings".into());
    }
    let tx = db
        .transaction_with_behavior(TransactionBehavior::Immediate)
        .map_err(err)?;
    let head: i64 = tx
        .query_row("SELECT COALESCE(MAX(id),0) FROM revisions", [], |r| {
            r.get(0)
        })
        .map_err(err)?;
    if head != expected {
        return Err(
            "Another window saved changes. Pack your work and reopen Studio before continuing."
                .into(),
        );
    }
    tx.execute(
        "INSERT INTO revisions(data,created,label) VALUES(?,unixepoch()*1000,?)",
        params![data, label],
    )
    .map_err(err)?;
    let id = tx.last_insert_rowid();
    tx.execute("DELETE FROM revisions WHERE id IN (SELECT id FROM revisions WHERE label IS NULL ORDER BY id DESC LIMIT -1 OFFSET ?)",[keep]).map_err(err)?;
    tx.commit().map_err(err)?;
    Ok(id)
}
#[tauri::command]
pub fn save(
    app: tauri::AppHandle,
    expected: i64,
    data: String,
    label: Option<String>,
    keep: u32,
) -> ResultS<i64> {
    append(
        &mut open(&home(&app)?.join("studio.sqlite"))?,
        expected,
        &data,
        label,
        keep,
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn migrate_reopen_and_protect_checkpoints() {
        let dir = std::env::temp_dir().join(format!(
            "studio-qa-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir(&dir).unwrap();
        let file = dir.join("studio.sqlite");
        Connection::open(&file).unwrap().execute_batch("CREATE TABLE revisions(id INTEGER PRIMARY KEY,data TEXT NOT NULL);INSERT INTO revisions VALUES(45,'legacy');").unwrap();
        let mut db = open(&file).unwrap();
        let backup = std::fs::read_dir(&dir)
            .unwrap()
            .flatten()
            .find(|e| e.path() != file)
            .unwrap();
        assert_eq!(
            Connection::open(backup.path())
                .unwrap()
                .query_row("SELECT data FROM revisions", [], |r| r.get::<_, String>(0))
                .unwrap(),
            "legacy"
        );
        let mut id = append(&mut db, 45, "checkpoint", Some("Approved".into()), 10).unwrap();
        assert!(append(&mut db, 45, "stale", None, 10).is_err());
        for _ in 0..25 {
            id = append(&mut db, id, "autosave", None, 10).unwrap()
        }
        drop(db);
        let db = open(&file).unwrap();
        assert_eq!(
            db.query_row(
                "SELECT count(*),min(id),max(id) FROM revisions",
                [],
                |r| Ok((
                    r.get::<_, i64>(0)?,
                    r.get::<_, i64>(1)?,
                    r.get::<_, i64>(2)?
                ))
            )
            .unwrap(),
            (11, 46, id)
        );
        db.execute_batch("PRAGMA user_version=3").unwrap();
        drop(db);
        assert!(open(&file).is_err());
        std::fs::remove_dir_all(dir).unwrap();
    }
}
