//! What is counted once while the database is unchanged (the Python isnady's `core/cache.py`, in memory): a value is
//! kept with the database's stamp — a few counts and highest ids that move whenever anything is imported, read again
//! or identified — and counted again when the stamp moves.

use rusqlite::Connection;
use std::any::Any;
use std::collections::HashMap;
use std::sync::Mutex;

type Kept = HashMap<String, (String, Box<dyn Any + Send>)>;

static KEPT: Mutex<Option<Kept>> = Mutex::new(None);

/// The last stamp read on each connection, with what told then that nothing was written since: SQLite's
/// `data_version` (another connection wrote) and the connection's own `total_changes` (this one wrote).
type Stamps = HashMap<usize, (i64, u64, String)>;

static STAMPS: Mutex<Option<Stamps>> = Mutex::new(None);

/// The database's stamp (`cache._full_stamp`, the parts isnady-rs reads): read again only when something was written
/// (`cache.stamp`, PERF4 — it counted 3.8 million links of 448 books at every value kept, 0.1 s each time).
pub fn stamp(conn: &Connection) -> rusqlite::Result<String> {
    let version: i64 = conn.query_row("PRAGMA data_version", [], |r| r.get(0))?;
    let changes = conn.total_changes();
    // the connection's own handle: the same for as long as it is open
    let id = unsafe { conn.handle() } as usize;
    if let Ok(guard) = STAMPS.lock() {
        if let Some((v, c, s)) = guard.as_ref().and_then(|m| m.get(&id)) {
            if *v == version && *c == changes {
                return Ok(s.clone());
            }
        }
    }
    let value = full_stamp(conn)?;
    if let Ok(mut guard) = STAMPS.lock() {
        let map = guard.get_or_insert_with(HashMap::new);
        if map.len() > 64 {
            map.clear(); // connections come and go (each background count has its own)
        }
        map.insert(id, (version, changes, value.clone()));
    }
    Ok(value)
}

fn full_stamp(conn: &Connection) -> rusqlite::Result<String> {
    let row: [Option<i64>; 8] = conn.query_row(
        "SELECT (SELECT COUNT(*) FROM collections), (SELECT MAX(id) FROM hadiths), (SELECT MAX(id) FROM isnads),
                (SELECT COUNT(*) FROM isnads), (SELECT MAX(id) FROM grades), (SELECT COUNT(*) FROM grades),
                (SELECT SUM(person_id) FROM isnad_links), (SELECT MAX(id) FROM persons)",
        [],
        |r| {
            Ok([
                r.get(0)?,
                r.get(1)?,
                r.get(2)?,
                r.get(3)?,
                r.get(4)?,
                r.get(5)?,
                r.get(6)?,
                r.get(7)?,
            ])
        },
    )?;
    // what the database holds, not which connection read it: a value counted on one connection (a count in the
    // background) is the window's too
    Ok(format!("{:?}|{row:?}", conn.path()))
}

/// The value kept under a name for this database, or counted now and kept (`cache.kept`).
pub fn kept<T: Clone + Send + 'static>(
    conn: &Connection,
    name: &str,
    count: impl FnOnce() -> rusqlite::Result<T>,
) -> rusqlite::Result<T> {
    let now = stamp(conn)?;
    if let Ok(guard) = KEPT.lock() {
        if let Some((s, v)) = guard.as_ref().and_then(|m| m.get(name)) {
            if *s == now {
                if let Some(v) = v.downcast_ref::<T>() {
                    return Ok(v.clone());
                }
            }
        }
    }
    let v = count()?;
    if let Ok(mut guard) = KEPT.lock() {
        guard
            .get_or_insert_with(HashMap::new)
            .insert(name.to_string(), (now, Box::new(v.clone())));
    }
    Ok(v)
}

/// The value kept under a name, as `kept`, and on disk too (0.8.59): `cache-rs/<name>.json` in the data folder
/// with the database's stamp, so it is read from there at the next start instead of counted again while the
/// database is unchanged (Bayram, 2027-01-01: "Hicbirseyi hesaplamasin gerekmiyorsa"). The name carries the way it
/// is counted ("grade-counts-4"): a change to how a value is counted must change its name.
pub fn kept_disk<T>(
    conn: &Connection,
    name: &str,
    count: impl FnOnce() -> rusqlite::Result<T>,
) -> rusqlite::Result<T>
where
    T: Clone + Send + serde::Serialize + serde::de::DeserializeOwned + 'static,
{
    let now = stamp(conn)?;
    if let Ok(guard) = KEPT.lock() {
        if let Some((s, v)) = guard.as_ref().and_then(|m| m.get(name)) {
            if *s == now {
                if let Some(v) = v.downcast_ref::<T>() {
                    return Ok(v.clone());
                }
            }
        }
    }
    // a database in memory (the tests) is kept in memory only: another one with the same counts is not the same
    if conn.path().is_none_or(str::is_empty) {
        return kept(conn, name, count);
    }
    let path = disk_path(name);
    let from_disk = std::fs::read(&path).ok().and_then(|bytes| {
        let (s, v): (String, T) = serde_json::from_slice(&bytes).ok()?;
        (s == now).then_some(v)
    });
    let v = match from_disk {
        Some(v) => v,
        None => {
            let v = count()?;
            if let Some(dir) = path.parent() {
                let _ = std::fs::create_dir_all(dir);
            }
            if let Ok(bytes) = serde_json::to_vec(&(&now, &v)) {
                let tmp = path.with_extension("tmp");
                if std::fs::write(&tmp, bytes).is_ok() {
                    let _ = std::fs::rename(&tmp, &path);
                }
            }
            v
        }
    };
    if let Ok(mut guard) = KEPT.lock() {
        guard
            .get_or_insert_with(HashMap::new)
            .insert(name.to_string(), (now, Box::new(v.clone())));
    }
    Ok(v)
}

fn disk_path(name: &str) -> std::path::PathBuf {
    let safe: String = name
        .chars()
        .map(|c| {
            if c.is_alphanumeric() || "-_.".contains(c) {
                c
            } else {
                '_'
            }
        })
        .collect();
    crate::paths::data_dir()
        .join("cache-rs")
        .join(format!("{safe}.json"))
}

/// Whether a value is kept under a name for the database as it is now (`cache.ready`).
pub fn is_kept(conn: &Connection, name: &str) -> bool {
    let Ok(now) = stamp(conn) else {
        return false;
    };
    KEPT.lock()
        .ok()
        .and_then(|g| g.as_ref().and_then(|m| m.get(name)).map(|(s, _)| *s == now))
        .unwrap_or(false)
}

/// Forget every value kept (`cache.clear`): in memory, and the files of `kept_disk`.
pub fn clear() {
    if let Ok(dir) = std::fs::read_dir(crate::paths::data_dir().join("cache-rs")) {
        for e in dir.flatten() {
            if e.path().extension().is_some_and(|x| x == "json") {
                let _ = std::fs::remove_file(e.path());
            }
        }
    }
    if let Ok(mut g) = KEPT.lock() {
        *g = None;
    }
    if let Ok(mut g) = STAMPS.lock() {
        *g = None;
    }
}
