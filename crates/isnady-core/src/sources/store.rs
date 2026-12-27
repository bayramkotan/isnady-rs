//! The database written to (`data/db.py`: connect, cleanup), a ready database put in place at the next start
//! (`data/ready.py`) and back to zero (`core/reset.py`).

use rusqlite::{Connection, OpenFlags, OptionalExtension};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use super::tables;
use crate::{bookmarks, cache, config, paths};

pub const LOCK_WAIT: u64 = 15;
pub const INCOMING: &str = ".incoming";

static STARTED: AtomicBool = AtomicBool::new(false);

/// A staged ready database takes the place of the current one at the first connection of a start (`db.connect`).
pub fn first_connect() {
    if !STARTED.swap(true, Ordering::SeqCst) {
        let _ = apply_pending();
    }
}

/// Open the database to write to it, creating or upgrading it as the Python isnady does (`db.connect`).
pub fn connect_rw(path: Option<&Path>) -> Result<Connection, String> {
    if path.is_none() {
        first_connect();
    }
    let path = path.map(PathBuf::from).unwrap_or_else(paths::db_path);
    let t = tables();
    if path.exists() {
        let probe = Connection::open(&path).map_err(|e| e.to_string())?;
        let version: i64 = probe
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        drop(probe);
        if version > t.schema_version {
            return Err(format!(
                "Database schema {version} is newer than this isnady supports ({}). Update isnady.",
                t.schema_version
            ));
        }
        if 0 < version && version < t.oldest_upgradable {
            return Err(format!(
                "Database schema {version} is outdated; open it once with the Python isnady, which sets it aside."
            ));
        }
        if t.oldest_upgradable <= version && version < t.schema_version {
            let mut up = Connection::open(&path).map_err(|e| e.to_string())?;
            let tx = up.transaction().map_err(|e| e.to_string())?;
            for v in version..t.schema_version {
                if let Some((_, stmts)) = t.migrations.iter().find(|(n, _)| *n == v) {
                    for s in stmts {
                        tx.execute_batch(s).map_err(|e| e.to_string())?;
                    }
                }
            }
            tx.execute_batch(&format!("PRAGMA user_version = {}", t.schema_version))
                .map_err(|e| e.to_string())?;
            tx.commit().map_err(|e| e.to_string())?;
        }
    } else if let Some(dir) = path.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    let conn = Connection::open(&path).map_err(|e| e.to_string())?;
    conn.busy_timeout(Duration::from_secs(LOCK_WAIT))
        .map_err(|e| e.to_string())?;
    conn.execute_batch("PRAGMA foreign_keys = ON")
        .map_err(|e| e.to_string())?;
    let _: String = conn
        .query_row("PRAGMA journal_mode = WAL", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    conn.execute_batch(&t.schema).map_err(|e| e.to_string())?;
    let version: i64 = conn
        .query_row("PRAGMA user_version", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    if version != t.schema_version {
        conn.execute_batch(&format!("PRAGMA user_version = {}", t.schema_version))
            .map_err(|e| e.to_string())?;
    }
    Ok(conn)
}

/// The hadith, sections and books nothing points to any more (`db.cleanup`).
pub fn cleanup(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(&tables().cleanup)
}

/// Remove a source and everything imported from it (`imports.remove_source`).
pub fn remove_source(conn: &Connection, key: &str) -> rusqlite::Result<bool> {
    let removed = conn.execute("DELETE FROM sources WHERE key = ?", [key])?;
    cleanup(conn)?;
    Ok(removed > 0)
}

// ------------------------------------------------------------------ the search index, empty again
fn fts_available(conn: &Connection) -> bool {
    conn.execute_batch(
        "CREATE VIRTUAL TABLE IF NOT EXISTS temp._isnady_probe USING fts5(x, tokenize='trigram');
         DROP TABLE temp._isnady_probe;",
    )
    .is_ok()
}

pub(crate) fn create_index_tables(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS core_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
         CREATE TABLE IF NOT EXISTS text_norm (
             text_id INTEGER PRIMARY KEY REFERENCES texts(id) ON DELETE CASCADE,
             norm    TEXT NOT NULL
         );
         CREATE TABLE IF NOT EXISTS words (word TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID;",
    )?;
    if fts_available(conn) {
        conn.execute_batch(
            "CREATE VIRTUAL TABLE IF NOT EXISTS texts_fts USING fts5(
                 norm, content='text_norm', content_rowid='text_id', tokenize='trigram'
             );
             CREATE TRIGGER IF NOT EXISTS text_norm_ai AFTER INSERT ON text_norm BEGIN
                 INSERT INTO texts_fts(rowid, norm) VALUES (new.text_id, new.norm);
             END;
             CREATE TRIGGER IF NOT EXISTS text_norm_ad AFTER DELETE ON text_norm BEGIN
                 INSERT INTO texts_fts(texts_fts, rowid, norm) VALUES ('delete', old.text_id, old.norm);
             END;",
        )?;
    }
    Ok(())
}

// ------------------------------------------------------------------ back to zero (RST1)
/// Remove every imported source and what came with it; how many sources there were (`reset.books`).
pub fn reset_books(conn: &Connection) -> rusqlite::Result<i64> {
    use crate::progress::tick;
    // one source after another, so that a window's bar fills as they go (2026-12-18: "silerken bir progress bar"):
    // the same database at the end as one DELETE of them all
    let ids: Vec<i64> = {
        let mut st = conn.prepare("SELECT id FROM sources ORDER BY id")?;
        let v = st.query_map([], |r| r.get(0))?.collect::<Result<_, _>>()?;
        v
    };
    let n = ids.len();
    let steps = n + 4;
    for (i, id) in ids.iter().enumerate() {
        tick(i, steps);
        conn.execute("DELETE FROM sources WHERE id = ?", [id])?;
    }
    tick(n, steps);
    let tx = conn.unchecked_transaction()?;
    tx.execute("DELETE FROM sources", [])?; // any added meanwhile
    tx.execute("DELETE FROM persons", [])?;
    tx.commit()?;
    tick(n + 1, steps);
    cleanup(conn)?;
    tick(n + 2, steps);
    crate::search::rebuild_index(conn, &|_| {})?; // the search index and its word list, now empty
    tick(n + 3, steps);
    let _ = conn.execute_batch("VACUUM");
    tick(steps, steps);
    let n = n as i64;
    cache::clear();
    crate::log::warning("reset", &format!("⟲ every book removed ({n} sources)"));
    Ok(n)
}

pub struct Everything {
    pub books: i64,
    pub settings: usize,
    pub bookmarks: bool,
}

/// Books, settings, bookmarks, downloaded repositories: all of the profile in use (`reset.everything`).
pub fn reset_everything(conn: &Connection) -> rusqlite::Result<Everything> {
    let books = reset_books(conn)?;
    let settings = config::reset_settings().unwrap_or(0);
    crate::log::warning(
        "reset",
        &format!("⟲ every setting reset ({settings} stored)"),
    );
    let bookmarks = std::fs::remove_file(bookmarks::path()).is_ok();
    let repos = config::profile_folder().join("repos");
    if repos.exists() {
        let _ = std::fs::remove_dir_all(&repos);
    }
    super::repos::forget();
    Ok(Everything {
        books,
        settings,
        bookmarks,
    })
}

// ------------------------------------------------------------------ a ready database (data/ready.py)
pub fn incoming_path() -> PathBuf {
    let db = paths::db_path();
    let name = format!(
        "{}{INCOMING}",
        db.file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("isnady.db")
    );
    db.with_file_name(name)
}

pub fn pending() -> bool {
    incoming_path().exists()
}

pub struct ReadyInfo {
    pub schema: i64,
    pub books: i64,
    pub hadith: i64,
}

fn check(path: &Path) -> Result<ReadyInfo, String> {
    let name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    // immutable: a database copied in WAL mode is read without leaving -wal and -shm files beside it
    let uri = url::Url::from_file_path(path.canonicalize().unwrap_or_else(|_| path.to_path_buf()))
        .map(|u| format!("{u}?mode=ro&immutable=1"))
        .unwrap_or_else(|_| path.display().to_string());
    let read = || -> rusqlite::Result<ReadyInfo> {
        let conn = Connection::open_with_flags(
            &uri,
            OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_URI,
        )?;
        Ok(ReadyInfo {
            schema: conn.query_row("PRAGMA user_version", [], |r| r.get(0))?,
            books: conn.query_row("SELECT COUNT(*) FROM collections", [], |r| r.get(0))?,
            hadith: conn.query_row("SELECT COUNT(*) FROM hadiths", [], |r| r.get(0))?,
        })
    };
    let info = read().map_err(|e| format!("Not an isnady database: {name} ({e})"))?;
    if info.schema > tables().schema_version {
        return Err(format!(
            "The database is newer (schema {}) than this isnady reads ({}). Update isnady first.",
            info.schema,
            tables().schema_version
        ));
    }
    Ok(info)
}

fn sha256_hex(path: &Path) -> std::io::Result<String> {
    // the same digest as hashlib.sha256, read a megabyte at a time (a small, plain implementation)
    use std::io::Read as _;
    let mut f = std::fs::File::open(path)?;
    let mut d = sha256::Hasher::default();
    let mut block = vec![0u8; 1 << 20];
    loop {
        let n = f.read(&mut block)?;
        if n == 0 {
            break;
        }
        d.update(&block[..n]);
    }
    Ok(d.hex())
}

/// Check a database file (isnady.db, or a zip holding it) and stage it for the next start (`ready.stage`).
pub fn stage(file: &str) -> Result<ReadyInfo, String> {
    let src = paths::expand_user(file);
    if !src.is_file() {
        return Err(format!("File not found: {}", src.display()));
    }
    let target = incoming_path();
    if let Some(dir) = target.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    let tmp = target.with_file_name(format!(
        "{}.part",
        target.file_name().unwrap().to_string_lossy()
    ));
    let name = src
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_default();
    let mut head = [0u8; 4];
    let is_zip = std::fs::File::open(&src)
        .and_then(|mut f| f.read_exact(&mut head))
        .is_ok()
        && head == *b"PK\x03\x04";
    if is_zip {
        let sidecar = src.with_file_name("database.json");
        if sidecar.exists() {
            let expected = std::fs::read_to_string(&sidecar)
                .ok()
                .and_then(|t| serde_json::from_str::<serde_json::Value>(&t).ok())
                .and_then(|v| v.get("sha256").and_then(|x| x.as_str()).map(str::to_string))
                .filter(|x| !x.is_empty());
            if let Some(expected) = expected {
                if sha256_hex(&src).map_err(|e| e.to_string())? != expected {
                    return Err(format!(
                        "{name} does not match the sha256 in database.json beside it: the download is incomplete \
                         or the file was changed."
                    ));
                }
            }
        }
        let f = std::fs::File::open(&src).map_err(|e| e.to_string())?;
        let mut z = zip::ZipArchive::new(f).map_err(|e| e.to_string())?;
        let inner = (0..z.len())
            .filter_map(|i| {
                z.by_index(i)
                    .ok()
                    .and_then(|e| e.name().ok().map(|n| n.to_string()))
            })
            .find(|n| n.ends_with("isnady.db"))
            .ok_or_else(|| format!("{name} holds no isnady.db."))?;
        let mut r = z.by_name(&inner).map_err(|e| e.to_string())?;
        let mut w = std::fs::File::create(&tmp).map_err(|e| e.to_string())?;
        std::io::copy(&mut r, &mut w).map_err(|e| e.to_string())?;
    } else {
        std::fs::copy(&src, &tmp).map_err(|e| e.to_string())?;
    }
    match check(&tmp) {
        Ok(info) => {
            std::fs::rename(&tmp, &target).map_err(|e| e.to_string())?;
            Ok(info)
        }
        Err(e) => {
            let _ = std::fs::remove_file(&tmp);
            Err(e)
        }
    }
}

/// Put a staged database in place; the database it replaces is kept (`ready.apply_pending`). The backup's path.
pub fn apply_pending() -> std::io::Result<Option<PathBuf>> {
    let incoming = incoming_path();
    if !incoming.exists() {
        return Ok(None);
    }
    let current = paths::db_path();
    let mut backup = None;
    if current.exists() {
        let b = current.with_file_name(format!(
            "isnady.{}.bak.db",
            chrono::Local::now().format("%Y%m%d-%H%M%S")
        ));
        std::fs::rename(&current, &b)?;
        for extra in ["-wal", "-shm"] {
            let side = current.with_file_name(format!("isnady.db{extra}"));
            if side.exists() {
                std::fs::rename(
                    &side,
                    b.with_file_name(format!(
                        "{}{extra}",
                        b.file_name().unwrap().to_string_lossy()
                    )),
                )?;
            }
        }
        backup = Some(b);
    }
    std::fs::rename(&incoming, &current)?;
    Ok(backup)
}

// ------------------------------------------------------------------ the ready database of isnady-data (DB-READY)
pub const INFO_URL: &str =
    "https://raw.githubusercontent.com/kotan-tech/isnady-data/main/database.json";

/// Where isnady-data's database.json is read (`ready.info_location`): ISNADY_DATABASE_INFO, else at the place of
/// isnady-data chosen in Data sources (Kotan Tech's by default).
pub fn info_location() -> String {
    std::env::var("ISNADY_DATABASE_INFO")
        .ok()
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| format!("{}database.json", super::repos::own_base()))
}

/// A size in whole megabytes (10^6), rounded half up (`ready.megabytes`).
pub fn megabytes(size: u64) -> u64 {
    (size + 500_000) / 1_000_000
}

/// isnady-data's ready database as its database.json describes it (`ready.available`).
#[derive(Debug, Clone, serde::Serialize)]
pub struct ReadyOffer {
    pub date: String,
    pub schema: i64,
    pub books: i64,
    pub hadith: i64,
    pub texts: i64,
    pub narrators: i64,
    pub grades: i64,
    pub size: u64,
    pub sha256: String,
    pub file: String,
    pub url: String,
    pub usable: bool,
    /// a zip over GitHub's 2 GiB comes in parts (tools/publish_database.py, 2026-12-21), each with its address
    pub parts: Vec<ReadyPart>,
}

/// One part of a ready database's zip.
#[derive(Debug, Clone, serde::Serialize)]
pub struct ReadyPart {
    pub file: String,
    pub size: u64,
    pub sha256: String,
    pub url: String,
}

/// Read isnady-data's database.json: the url made absolute, `usable` when this isnady can open it.
pub fn available(timeout: Option<u64>) -> Result<ReadyOffer, String> {
    let where_ = info_location();
    let cannot = |e: String| format!("The ready database of isnady-data cannot be read: {e}");
    let bytes = super::read_bytes(&where_, timeout).map_err(|e| cannot(e.0))?;
    let v: serde_json::Value = serde_json::from_slice(&bytes).map_err(|e| cannot(e.to_string()))?;
    let url = v
        .get("url")
        .and_then(|x| x.as_str())
        .filter(|x| !x.is_empty())
        .ok_or_else(|| cannot("database.json names no file.".into()))?;
    let url = super::resolve(&where_, url);
    let int = |k: &str| -> i64 {
        match v.get(k) {
            Some(serde_json::Value::Number(n)) => n.as_i64().unwrap_or(0),
            Some(serde_json::Value::String(t)) => t.trim().parse().unwrap_or(0),
            _ => 0,
        }
    };
    let text = |k: &str| -> String { v.get(k).and_then(|x| x.as_str()).unwrap_or("").to_string() };
    let file = Some(text("file"))
        .filter(|f| !f.is_empty())
        .unwrap_or_else(|| {
            Path::new(&url)
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_default()
        });
    let schema = int("schema");
    let parts = v
        .get("parts")
        .and_then(|x| x.as_array())
        .into_iter()
        .flatten()
        .filter_map(|p| {
            let s = |k: &str| p.get(k).and_then(|x| x.as_str()).unwrap_or("").to_string();
            let at = Some(s("url"))
                .filter(|x| !x.is_empty())
                .unwrap_or_else(|| s("file"));
            if at.is_empty() {
                return None;
            }
            Some(ReadyPart {
                file: s("file"),
                size: p.get("size").and_then(|x| x.as_u64()).unwrap_or(0),
                sha256: s("sha256"),
                url: super::resolve(&where_, &at),
            })
        })
        .collect();
    Ok(ReadyOffer {
        date: text("date"),
        schema,
        books: int("books"),
        hadith: int("hadith"),
        texts: int("texts"),
        narrators: int("narrators"),
        grades: int("grades"),
        size: int("size").max(0) as u64,
        sha256: text("sha256"),
        file,
        url,
        usable: schema <= tables().schema_version,
        parts,
    })
}

/// One line: the date, the books, the hadith and the size (`ready.describe`).
pub fn describe(o: &ReadyOffer) -> String {
    use crate::py::thousands;
    format!(
        "{}: {} books, {} hadith, {} narrators, {} MB",
        if o.date.is_empty() { "?" } else { &o.date },
        o.books,
        thousands(o.hadith),
        thousands(o.narrators),
        thousands(megabytes(o.size) as i64)
    )
}

/// Download isnady-data's ready database into the data folder, check its size and sha256 and stage it for the next
/// start (`ready.download`); `progress(done, total)` while it comes.
pub fn download(
    offer: &ReadyOffer,
    progress: &mut dyn FnMut(u64, u64),
) -> Result<ReadyInfo, String> {
    use crate::py::thousands;
    if !offer.usable {
        return Err(format!(
            "The ready database of isnady-data is newer (schema {}) than this isnady reads ({}). Update isnady first.",
            offer.schema,
            tables().schema_version
        ));
    }
    let name = Path::new(&offer.file)
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "isnady-db.zip".into());
    let target = incoming_path().with_file_name(&name);
    let part = target.with_file_name(format!("{name}.part"));
    let result = (|| {
        let got = if offer.parts.is_empty() {
            super::save_to(&offer.url, &part, progress, None)
        } else {
            fetch_parts(offer, &part, progress)
        }
        .map_err(|e| format!("The ready database could not be downloaded: {}", e.0))?;
        if offer.size > 0 && got != offer.size {
            return Err(format!(
                "The download is incomplete ({} of {} bytes); try again.",
                thousands(got as i64),
                thousands(offer.size as i64)
            ));
        }
        if !offer.sha256.is_empty() && sha256_hex(&part).map_err(|e| e.to_string())? != offer.sha256
        {
            return Err(format!(
                "{} does not match the sha256 in database.json: the download is incomplete or the file was \
                 changed; try again.",
                offer.file
            ));
        }
        std::fs::rename(&part, &target).map_err(|e| e.to_string())?;
        stage(&target.display().to_string())
    })();
    let _ = std::fs::remove_file(&part);
    let _ = std::fs::remove_file(&target);
    result
}

/// The zip's parts one after the other into one file, each checked against its own sha256; when a part cannot be had
/// from any copy of isnady-data, the whole zip from "url" (isnady.net keeps it joined) (`ready._fetch_parts`).
fn fetch_parts(
    offer: &ReadyOffer,
    target: &Path,
    progress: &mut dyn FnMut(u64, u64),
) -> Result<u64, super::ResourceError> {
    use std::io::Write as _;
    let total = offer.size;
    let joined = (|| -> Result<u64, super::ResourceError> {
        let err = |e: std::io::Error| super::ResourceError(e.to_string());
        let mut out = std::fs::File::create(target).map_err(err)?;
        let mut done = 0u64;
        let piece = target.with_file_name(format!(
            "{}.piece",
            target
                .file_name()
                .map(|n| n.to_string_lossy().to_string())
                .unwrap_or_default()
        ));
        for p in &offer.parts {
            let base = done;
            let got = (|| {
                let got =
                    super::save_to(&p.url, &piece, &mut |d, _| progress(base + d, total), None)?;
                if p.size > 0 && got != p.size {
                    return Err(super::ResourceError(format!(
                        "{} is incomplete ({got} of {} bytes)",
                        p.file, p.size
                    )));
                }
                if !p.sha256.is_empty() && sha256_hex(&piece).map_err(err)? != p.sha256 {
                    return Err(super::ResourceError(format!(
                        "{} does not match its sha256",
                        p.file
                    )));
                }
                let mut f = std::fs::File::open(&piece).map_err(err)?;
                std::io::copy(&mut f, &mut out).map_err(err)?;
                Ok(got)
            })();
            let _ = std::fs::remove_file(&piece);
            done += got?;
        }
        out.flush().map_err(err)?;
        Ok(done)
    })();
    match joined {
        Ok(n) => Ok(n),
        Err(_) => super::save_to(&offer.url, target, progress, None),
    }
}

/// Whether a source with this key is imported.
pub fn has_source(conn: &Connection, key: &str) -> rusqlite::Result<bool> {
    Ok(conn
        .query_row("SELECT 1 FROM sources WHERE key = ?", [key], |r| {
            r.get::<_, i64>(0)
        })
        .optional()?
        .is_some())
}

pub(crate) mod sha256 {
    //! SHA-256 (FIPS 180-4), for the database.json check of a ready database.
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
        0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
        0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
        0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
        0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
        0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
        0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
        0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
        0xc67178f2,
    ];

    /// A running digest: data in blocks of any size, the hex at the end — a file of gigabytes is read a megabyte at a
    /// time, never held whole (the ready database is over 2 GB, 2026-12-21).
    pub struct Hasher {
        h: [u32; 8],
        buf: Vec<u8>,
        len: u64,
    }

    impl Default for Hasher {
        fn default() -> Self {
            Hasher {
                h: [
                    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
                    0x1f83d9ab, 0x5be0cd19,
                ],
                buf: Vec::with_capacity(128),
                len: 0,
            }
        }
    }

    impl Hasher {
        pub fn update(&mut self, mut data: &[u8]) {
            self.len = self.len.wrapping_add(data.len() as u64);
            if !self.buf.is_empty() {
                let need = 64 - self.buf.len();
                let take = need.min(data.len());
                self.buf.extend_from_slice(&data[..take]);
                data = &data[take..];
                if self.buf.len() == 64 {
                    let block: [u8; 64] = self.buf[..].try_into().unwrap();
                    compress(&mut self.h, &block);
                    self.buf.clear();
                }
            }
            let mut chunks = data.chunks_exact(64);
            for block in &mut chunks {
                compress(&mut self.h, block.try_into().unwrap());
            }
            self.buf.extend_from_slice(chunks.remainder());
        }

        pub fn hex(mut self) -> String {
            let bits = self.len.wrapping_mul(8);
            let mut tail = std::mem::take(&mut self.buf);
            tail.push(0x80);
            while tail.len() % 64 != 56 {
                tail.push(0);
            }
            tail.extend_from_slice(&bits.to_be_bytes());
            for block in tail.chunks(64) {
                compress(&mut self.h, block.try_into().unwrap());
            }
            self.h.iter().map(|x| format!("{x:08x}")).collect()
        }
    }

    fn compress(h: &mut [u32; 8], chunk: &[u8; 64]) {
        let mut w = [0u32; 64];
        for (i, word) in chunk.chunks(4).enumerate() {
            w[i] = u32::from_be_bytes([word[0], word[1], word[2], word[3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }
        let mut v = *h;
        for i in 0..64 {
            let s1 = v[4].rotate_right(6) ^ v[4].rotate_right(11) ^ v[4].rotate_right(25);
            let ch = (v[4] & v[5]) ^ (!v[4] & v[6]);
            let t1 = v[7]
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(K[i])
                .wrapping_add(w[i]);
            let s0 = v[0].rotate_right(2) ^ v[0].rotate_right(13) ^ v[0].rotate_right(22);
            let maj = (v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]);
            let t2 = s0.wrapping_add(maj);
            v = [
                t1.wrapping_add(t2),
                v[0],
                v[1],
                v[2],
                v[3].wrapping_add(t1),
                v[4],
                v[5],
                v[6],
            ];
        }
        for i in 0..8 {
            h[i] = h[i].wrapping_add(v[i]);
        }
    }

    pub fn hex(data: &[u8]) -> String {
        let mut d = Hasher::default();
        d.update(data);
        d.hex()
    }

    #[cfg(test)]
    #[test]
    fn as_hashlib() {
        assert_eq!(
            hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
        // in blocks of any size, the same digest
        let data: Vec<u8> = (0..1000u32).map(|i| (i * 7 % 251) as u8).collect();
        for step in [1, 3, 63, 64, 65, 200] {
            let mut d = Hasher::default();
            for c in data.chunks(step) {
                d.update(c);
            }
            assert_eq!(d.hex(), hex(&data));
        }
    }
}
