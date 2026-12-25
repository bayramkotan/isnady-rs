//! Books as prepared packs (0.8.13; the Python isnady's core/packs.py since 0.8.12): a book's rows as the
//! publisher's computer made them, added here at once.
//!
//! isnady-data's tools/build_packs.py cuts each ready database into packs (pack-core.zip: the narrators and the
//! works that are not a hadith book; pack-<book>.zip: a hadith book with its chains read and their narrators
//! identified; pack-<book>-<lang>.zip: one translation) and packs.json names them. Reading a book from its raw files
//! splits every chain and looks for every narrator here — minutes for a large book; a pack carries the result.
//!
//! sources.fetch: "packs" (the default) or "raw" (every book read and processed here, as before).
//!
//! Two ways of adding them, as in the Python isnady:
//!
//!   * the database is empty, or was made from packs of the same date (core_meta "pack_build"): the rows go in with
//!     their own ids — the core first, then the book, its translations, its links;
//!   * otherwise (a database read here from raw files: other ids): the rows are matched by what names them — a
//!     source, a narrator, a book by its key, a hadith by its book and number, a translation by its source and key —
//!     and added under this database's own ids. Chains go in only for hadith that have none here yet. When the
//!     narrators would be found otherwise here (another matcher, the guesses, rules of one's own, a narrator this
//!     database lacks) the new chains' narrators are looked for here instead.
//!
//! A book the packs do not have is read from its raw files as before; after that the database no longer has the
//! packs' ids ("pack_build" goes) and later packs are matched by key.

use std::io::Read as _;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;

use super::catalog::{code_for, Entry, DEFAULT_LANGUAGES};
use super::importers::ImportReport;
use super::{is_url, read_bytes, save_to};
use crate::{config, i18n, paths};

pub const INFO_URL: &str =
    "https://raw.githubusercontent.com/kotan-tech/isnady-data/main/packs.json";
pub const FORMAT: i64 = 1;
const ARABIC: &str = "Arabic";

/// "packs" or "raw" (`packs.mode`).
pub fn mode() -> String {
    let v = config::get_str("sources.fetch", "packs");
    if v == "raw" {
        v
    } else {
        "packs".into()
    }
}

/// ISNADY_PACKS_INFO, else packs.json at the place of isnady-data chosen in Data sources (`packs.info_location`).
pub fn info_location() -> String {
    std::env::var("ISNADY_PACKS_INFO")
        .ok()
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| format!("{}packs.json", super::repos::own_base()))
}

static INFO: Mutex<Option<Value>> = Mutex::new(None);

/// packs.json (read once a session); None when it cannot be read (`packs.info`).
pub fn info() -> Option<Value> {
    if let Some(v) = INFO.lock().ok()?.clone() {
        return Some(v);
    }
    let location = info_location();
    let bytes = read_bytes(&location, Some(30)).ok()?;
    let mut data: Value = serde_json::from_slice(&bytes).ok()?;
    if data["format"].as_i64() != Some(FORMAT) || !data["books"].is_object() {
        return None;
    }
    let mut base = data["base"].as_str().unwrap_or("").to_string();
    // the packs from the place packs.json was read at; on GitHub, Kotan Tech's release first; then each other place
    // (packs.json's mirrors, its own base), in that order (_bases, `packs.info`)
    if let Some(kotan) = data["mirrors"]["kotan-tech"]
        .as_str()
        .filter(|_| location.contains("raw.githubusercontent.com/"))
    {
        base = kotan.to_string();
    }
    let whole = |b: &str| -> String {
        let mut b = if is_url(b) || Path::new(b).is_absolute() {
            b.to_string()
        } else if is_url(&location) {
            match location.rfind('/') {
                Some(i) => format!("{}{}", &location[..=i], b),
                None => b.to_string(),
            }
        } else {
            paths::expand_user(&location)
                .parent()
                .map(|p| p.join(b).to_string_lossy().to_string())
                .unwrap_or_else(|| b.to_string())
        };
        if !b.ends_with('/') && !b.ends_with(std::path::MAIN_SEPARATOR) {
            b.push('/');
        }
        b
    };
    let first = whole(&base);
    let mut bases = vec![first.clone()];
    for b in [
        data["mirrors"]["kotan-tech"].as_str().unwrap_or(""),
        data["base"].as_str().unwrap_or(""),
        data["mirrors"]["isnady.net"].as_str().unwrap_or(""),
    ] {
        if is_url(b) && !bases.contains(&whole(b)) {
            bases.push(whole(b));
        }
    }
    data["_base"] = Value::from(first);
    data["_bases"] = Value::from(bases);
    if let Ok(mut slot) = INFO.lock() {
        *slot = Some(data.clone());
    }
    Some(data)
}

/// A book read from its raw files: the database no longer has only the packs' ids (`packs.forget`).
pub fn forget(conn: &Connection) {
    let _ = conn.execute("DELETE FROM core_meta WHERE key = 'pack_build'", []);
}

/// The packs of a book with its languages.
#[derive(Clone)]
pub struct Plan {
    pub entry: Entry,
    pub book: Value,
    pub languages: Vec<String>,
}

/// The packs of this book with these languages, or None when it is read from its raw files (`packs.plan`).
pub fn plan(entry: &Entry, codes: Option<&[String]>) -> Option<Plan> {
    plan_with(entry, codes, None)
}

fn plan_with(entry: &Entry, codes: Option<&[String]>, data: Option<&Value>) -> Option<Plan> {
    if mode() != "packs" || !entry.builtin || entry.kind != "hadith" {
        return None;
    }
    let book_key = entry.book.as_ref()?;
    if !super::repos::is_own(&entry.repo) {
        return None;
    }
    let owned;
    let data = match data {
        Some(d) => d,
        None => {
            owned = info()?;
            &owned
        }
    };
    if data["schema"].as_i64() != Some(crate::SCHEMA_VERSION) {
        return None;
    }
    let book = data["books"].get(book_key)?;
    if let Some(src) = book["source"].as_str() {
        if !src.is_empty() && src != entry.source_key {
            return None;
        }
    }
    let asked: Vec<String> = match codes {
        Some(c) if !c.is_empty() => c.to_vec(),
        _ => DEFAULT_LANGUAGES.iter().map(|s| s.to_string()).collect(),
    };
    let mut wanted: Vec<String> = asked
        .into_iter()
        .filter(|c| entry.languages.is_empty() || entry.languages.contains(c))
        .collect();
    if wanted.is_empty() {
        wanted.push("ara".into());
    }
    let names: Vec<String> = book["languages"]
        .as_object()
        .map(|o| o.keys().cloned().collect())
        .unwrap_or_default();
    let mut langs = vec![];
    for c in &wanted {
        let code = code_for(c);
        if c == "ara" || code == "ara" {
            continue;
        }
        let name = names.iter().find(|n| code_for(n) == code)?; // a translation not packed: the whole book raw
        langs.push(name.clone());
    }
    Some(Plan {
        entry: entry.clone(),
        book: book.clone(),
        languages: langs,
    })
}

// ------------------------------------------------------------------ downloading
fn sha(path: &Path) -> String {
    std::fs::read(path)
        .map(|d| super::store::sha256::hex(&d))
        .unwrap_or_default()
}

fn folder(data: &Value) -> PathBuf {
    let root = paths::data_dir().join("packs");
    let here = root.join(data["date"].as_str().unwrap_or("undated"));
    if let Ok(dirs) = std::fs::read_dir(&root) {
        for d in dirs.flatten() {
            let p = d.path();
            if p.is_dir() && p != here {
                let _ = std::fs::remove_dir_all(&p);
            }
        }
    }
    let _ = std::fs::create_dir_all(&here);
    here
}

/// A pack's pack.db, downloaded (or kept from before) and checked (`packs._fetch`).
/// This pack is here already, whole (its size and sha256 as packs.json has them).
fn fresh(data: &Value, item: &Value) -> bool {
    let Some(file) = item["file"].as_str() else {
        return false;
    };
    let z = folder(data).join(file);
    z.is_file()
        && std::fs::metadata(&z).map(|m| m.len()).unwrap_or(0) == item["size"].as_u64().unwrap_or(0)
        && sha(&z) == item["sha256"].as_str().unwrap_or("")
}

fn fetch(data: &Value, item: &Value, say: &dyn Fn(&str)) -> Result<PathBuf, String> {
    let file = item["file"]
        .as_str()
        .ok_or("packs.json: a pack without a file")?;
    let size = item["size"].as_u64().unwrap_or(0);
    let dir = folder(data);
    let z = dir.join(file);
    if !fresh(data, item) {
        let mb = std::cmp::max(1, (size as f64 / 1e6).round() as i64);
        say(&i18n::t(
            &i18n::ui_language(),
            "Downloading {name} ({mb} MB)",
            &[("name", file.to_string()), ("mb", mb.to_string())],
        ));
        let part = dir.join(format!("{file}.part"));
        let bases: Vec<String> = data["_bases"]
            .as_array()
            .map(|a| {
                a.iter()
                    .filter_map(|v| v.as_str().map(str::to_string))
                    .collect()
            })
            .unwrap_or_else(|| vec![data["_base"].as_str().unwrap_or("").to_string()]);
        let mut error = String::new();
        let mut done = false;
        for b in bases {
            match save_to(&format!("{b}{file}"), &part, &mut |_d, _t| {}, None) {
                Ok(_) => {
                    done = true;
                    break;
                }
                Err(e) => error = e.0,
            }
        }
        if !done {
            return Err(error);
        }
        if sha(&part) != item["sha256"].as_str().unwrap_or("") {
            let _ = std::fs::remove_file(&part);
            return Err(format!("{file}: sha256 does not match packs.json"));
        }
        std::fs::rename(&part, &z).map_err(|e| e.to_string())?;
    }
    let stem = file.trim_end_matches(".zip");
    let db = dir.join(format!("{stem}.db"));
    if !db.is_file() {
        let f = std::fs::File::open(&z).map_err(|e| e.to_string())?;
        let mut zf = zip::ZipArchive::new(f).map_err(|e| e.to_string())?;
        let mut inner = zf.by_name("pack.db").map_err(|e| e.to_string())?;
        let mut bytes = vec![];
        inner.read_to_end(&mut bytes).map_err(|e| e.to_string())?;
        let tmp = dir.join(format!("{stem}.part"));
        std::fs::write(&tmp, bytes).map_err(|e| e.to_string())?;
        std::fs::rename(&tmp, &db).map_err(|e| e.to_string())?;
    }
    Ok(db)
}

// ------------------------------------------------------------------ the database
fn build_of(conn: &Connection) -> Option<String> {
    conn.query_row(
        "SELECT value FROM core_meta WHERE key = 'pack_build'",
        [],
        |r| r.get(0),
    )
    .optional()
    .ok()
    .flatten()
}

fn empty(conn: &Connection) -> bool {
    conn.query_row(
        "SELECT (SELECT COUNT(*) FROM persons) + (SELECT COUNT(*) FROM collections)",
        [],
        |r| r.get::<_, i64>(0),
    )
    .map(|n| n == 0)
    .unwrap_or(false)
}

fn columns(conn: &Connection, schema: &str, table: &str) -> Vec<String> {
    let Ok(mut st) = conn.prepare(&format!("PRAGMA {schema}.table_info({table})")) else {
        return vec![];
    };
    st.query_map([], |r| r.get::<_, String>(1))
        .map(|rows| rows.flatten().collect())
        .unwrap_or_default()
}

fn rollback(conn: &Connection) {
    if !conn.is_autocommit() {
        let _ = conn.execute_batch("ROLLBACK");
    }
}

fn quoted(cols: &[String], prefix: &str) -> String {
    cols.iter()
        .map(|c| format!("{prefix}\"{c}\""))
        .collect::<Vec<_>>()
        .join(",")
}

/// One pack's rows with their own ids (`packs._apply`).
fn apply(conn: &Connection, pack: &Path, build: &str) -> Result<(), String> {
    conn.execute("ATTACH DATABASE ?1 AS p", params![pack.to_string_lossy()])
        .map_err(|e| e.to_string())?;
    let result = (|| -> Result<(), String> {
        let meta: std::collections::HashMap<String, String> = {
            let mut st = conn
                .prepare("SELECT key, value FROM p._pack")
                .map_err(|e| e.to_string())?;
            let rows = st
                .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
                .map_err(|e| e.to_string())?;
            rows.flatten().collect()
        };
        if meta.get("build").map(String::as_str) != Some(build) {
            return Err(format!(
                "{}: a pack of {}, not of {build}",
                pack.display(),
                meta.get("build").cloned().unwrap_or_default()
            ));
        }
        conn.execute_batch("BEGIN; PRAGMA defer_foreign_keys = ON;")
            .map_err(|e| e.to_string())?;
        let tables: Vec<String> = meta
            .get("tables")
            .map(|t| t.split(',').map(String::from).collect())
            .unwrap_or_default();
        for t in &tables {
            if t == "_links" {
                continue;
            }
            if columns(conn, "main", t).is_empty() {
                let sql: String = conn
                    .query_row(
                        "SELECT sql FROM p.sqlite_master WHERE type = 'table' AND name = ?1",
                        [t],
                        |r| r.get(0),
                    )
                    .map_err(|e| e.to_string())?;
                conn.execute_batch(&sql).map_err(|e| e.to_string())?;
            }
            let have = columns(conn, "main", t);
            let cols: Vec<String> = columns(conn, "p", t)
                .into_iter()
                .filter(|c| have.contains(c))
                .collect();
            let names = quoted(&cols, "");
            conn.execute(
                &format!("INSERT OR IGNORE INTO main.{t} ({names}) SELECT {names} FROM p.{t}"),
                [],
            )
            .map_err(|e| e.to_string())?;
        }
        if tables.iter().any(|t| t == "_links") {
            conn.execute(
                "UPDATE work_nodes SET hadith_id = (SELECT l.hadith_id FROM p._links l WHERE l.node_id = work_nodes.id) \
                 WHERE id IN (SELECT node_id FROM p._links)",
                [],
            )
            .map_err(|e| e.to_string())?;
        }
        conn.execute_batch("COMMIT").map_err(|e| e.to_string())?;
        // the pack's normalised texts into the search index as they are (0.8.53): no normalising them again here
        let _ = crate::search::adopt_norm(conn, meta.get("normalizer").map(String::as_str));
        Ok(())
    })();
    if result.is_err() {
        rollback(conn);
    }
    let _ = conn.execute_batch("DETACH DATABASE p");
    result
}

/// The packs' narrators were found otherwise than they would be here (`packs._matcher_differs`).
fn matcher_differs(conn: &Connection) -> bool {
    let theirs: Option<String> = conn
        .query_row(
            "SELECT value FROM c.core_meta WHERE key = 'narrator_matcher'",
            [],
            |r| r.get(0),
        )
        .optional()
        .ok()
        .flatten();
    let Some(theirs) = theirs else { return true };
    let Ok(ours) = crate::reader::matcher::stamp(conn) else {
        return true;
    };
    let t: Vec<&str> = theirs.split('|').collect();
    let o: Vec<&str> = ours.split('|').collect();
    let guess = |v: &[&str]| v.contains(&"guess");
    let rules = |v: &[&str]| v.iter().any(|p| p.starts_with("rules:"));
    t.len() < 3
        || o.len() < 3
        || t[0] != o[0]
        || t[2] != o[2]
        || guess(&t) != guess(&o)
        || rules(&t)
        || rules(&o)
}

fn x(conn: &Connection, sql: &str) -> Result<usize, String> {
    conn.execute(sql, []).map_err(|e| e.to_string())
}

fn count(conn: &Connection, sql: &str) -> Result<i64, String> {
    conn.query_row(sql, [], |r| r.get(0))
        .map_err(|e| e.to_string())
}

/// The sources these rows name, added when missing; m_src filled (`packs._sources`).
fn sources(conn: &Connection, used: &[&str]) -> Result<(), String> {
    x(
        conn,
        "CREATE TEMP TABLE IF NOT EXISTS used_src (id INTEGER PRIMARY KEY)",
    )?;
    x(conn, "DELETE FROM temp.used_src")?;
    for sql in used {
        x(conn, &format!("INSERT OR IGNORE INTO temp.used_src {sql}"))?;
    }
    let have = columns(conn, "main", "sources");
    let cols: Vec<String> = columns(conn, "c", "sources")
        .into_iter()
        .filter(|c| c != "id" && have.contains(c))
        .collect();
    let names = quoted(&cols, "");
    x(
        conn,
        &format!(
            "INSERT OR IGNORE INTO main.sources ({names}) SELECT {names} FROM c.sources WHERE id IN \
             (SELECT id FROM temp.used_src) AND key NOT IN (SELECT key FROM main.sources)"
        ),
    )?;
    x(conn, "DELETE FROM m_src")?;
    x(
        conn,
        "INSERT INTO m_src SELECT s.id, m.id FROM c.sources s JOIN main.sources m ON m.key = s.key",
    )?;
    Ok(())
}

/// The editions, texts and chapter titles of one pack (p: the book's Arabic; l: a translation), by key.
fn editions(conn: &Connection, schema: &str) -> Result<i64, String> {
    let have = columns(conn, "main", "editions");
    let cols: Vec<String> = columns(conn, schema, "editions")
        .into_iter()
        .filter(|c| !["id", "source_id", "collection_id"].contains(&c.as_str()) && have.contains(c))
        .collect();
    x(
        conn,
        &format!(
            "INSERT OR IGNORE INTO main.editions (source_id, collection_id, {}) SELECT s.new, m.new, {} \
             FROM {schema}.editions e JOIN m_src s ON s.old = e.source_id JOIN m_col m ON m.old = e.collection_id",
            quoted(&cols, ""),
            quoted(&cols, "e.")
        ),
    )?;
    x(conn, "DELETE FROM m_ed")?;
    x(
        conn,
        &format!(
            "INSERT INTO m_ed SELECT e.id, t.id FROM {schema}.editions e JOIN m_src s ON s.old = e.source_id \
             JOIN main.editions t ON t.source_id = s.new AND t.key = e.key"
        ),
    )?;
    let added = x(
        conn,
        &format!(
            "INSERT OR IGNORE INTO main.texts (hadith_id, edition_id, text) SELECT h.new, d.new, t.text \
             FROM {schema}.texts t JOIN m_had h ON h.old = t.hadith_id JOIN m_ed d ON d.old = t.edition_id"
        ),
    )?;
    x(
        conn,
        &format!(
            "INSERT OR IGNORE INTO main.section_titles (section_id, edition_id, title) SELECT s.new, d.new, t.title \
             FROM {schema}.section_titles t JOIN m_sec s ON s.old = t.section_id JOIN m_ed d ON d.old = t.edition_id"
        ),
    )?;
    x(
        conn,
        "UPDATE main.editions SET text_count = (SELECT COUNT(*) FROM main.texts WHERE edition_id = editions.id) \
         WHERE id IN (SELECT new FROM m_ed)",
    )?;
    Ok(added as i64)
}

#[derive(Default)]
struct Counts {
    hadith: i64,
    texts: i64,
    relink: bool,
}

/// A book (and translations) added under this database's own ids (`packs._merge`).
fn merge(conn: &Connection, core: &Path, book: &Path, langs: &[PathBuf]) -> Result<Counts, String> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS isnad_meetings (
            isnad_id INTEGER PRIMARY KEY, hadith_id INTEGER NOT NULL, ordinal INTEGER NOT NULL,
            first_position INTEGER NOT NULL, first_name TEXT NOT NULL, student_id INTEGER,
            teacher_id INTEGER, attested INTEGER NOT NULL, reaches_before INTEGER NOT NULL,
            ends_before TEXT)",
    )
    .map_err(|e| e.to_string())?;
    conn.execute("ATTACH DATABASE ?1 AS c", params![core.to_string_lossy()])
        .map_err(|e| e.to_string())?;
    if let Err(e) = conn.execute("ATTACH DATABASE ?1 AS p", params![book.to_string_lossy()]) {
        let _ = conn.execute_batch("DETACH DATABASE c");
        return Err(e.to_string());
    }
    let mut out = Counts::default();
    let result = (|| -> Result<(), String> {
        let mut relink = matcher_differs(conn);
        conn.execute_batch("BEGIN; PRAGMA defer_foreign_keys = ON;")
            .map_err(|e| e.to_string())?;
        for t in ["m_src", "m_per", "m_col", "m_sec", "m_had", "m_ed", "m_isn"] {
            x(conn, &format!("DROP TABLE IF EXISTS temp.{t}"))?;
            x(
                conn,
                &format!("CREATE TEMP TABLE {t} (old INTEGER PRIMARY KEY, new INTEGER)"),
            )?;
        }
        sources(
            conn,
            &[
                "SELECT source_id FROM p.editions",
                "SELECT source_id FROM p.isnads WHERE source_id IS NOT NULL",
                "SELECT source_id FROM p.grades",
            ],
        )?;
        x(conn, "INSERT INTO m_per SELECT s.id, m.id FROM c.persons s JOIN main.persons m ON m.key = s.key")?;
        let missing = count(
            conn,
            "SELECT COUNT(*) FROM (SELECT person_id FROM p.isnad_links WHERE person_id IS NOT NULL \
             UNION SELECT grader_id FROM p.grades WHERE grader_id IS NOT NULL) WHERE person_id NOT IN \
             (SELECT old FROM m_per)",
        )?;
        relink = relink || missing > 0;
        out.relink = relink;
        x(
            conn,
            "INSERT OR IGNORE INTO main.collections (key, name, compiler_id, tradition) SELECT c.key, c.name, \
             (SELECT new FROM m_per WHERE old = c.compiler_id), c.tradition FROM p.collections c",
        )?;
        x(conn, "INSERT INTO m_col SELECT s.id, m.id FROM p.collections s JOIN main.collections m ON m.key = s.key")?;
        x(
            conn,
            "INSERT OR IGNORE INTO main.sections (collection_id, number, first_number, last_number) \
             SELECT m.new, s.number, s.first_number, s.last_number FROM p.sections s JOIN m_col m ON m.old = s.collection_id",
        )?;
        x(
            conn,
            "INSERT INTO m_sec SELECT s.id, t.id FROM p.sections s JOIN m_col m ON m.old = s.collection_id \
             JOIN main.sections t ON t.collection_id = m.new AND t.number = s.number",
        )?;
        let before = count(conn, "SELECT COUNT(*) FROM main.hadiths")?;
        x(
            conn,
            "INSERT OR IGNORE INTO main.hadiths (collection_id, number, number_sort, section_number) \
             SELECT m.new, h.number, h.number_sort, h.section_number FROM p.hadiths h JOIN m_col m ON m.old = h.collection_id",
        )?;
        out.hadith = count(conn, "SELECT COUNT(*) FROM main.hadiths")? - before;
        x(
            conn,
            "INSERT INTO m_had SELECT h.id, t.id FROM p.hadiths h JOIN m_col m ON m.old = h.collection_id \
             JOIN main.hadiths t ON t.collection_id = m.new AND t.number = h.number",
        )?;
        x(
            conn,
            "INSERT OR IGNORE INTO main.hadith_refs (hadith_id, scheme, value) SELECT m.new, r.scheme, r.value \
             FROM p.hadith_refs r JOIN m_had m ON m.old = r.hadith_id",
        )?;
        out.texts += editions(conn, "p")?;
        let off = count(
            conn,
            "SELECT COALESCE((SELECT MAX(id) FROM main.isnads), 0) + 1 - COALESCE((SELECT MIN(id) FROM p.isnads), 0)",
        )?;
        conn.execute(
            "INSERT INTO m_isn SELECT i.id, i.id + ?1 FROM p.isnads i JOIN m_had m ON m.old = i.hadith_id \
             WHERE m.new NOT IN (SELECT hadith_id FROM main.isnads)",
            [off],
        )
        .map_err(|e| e.to_string())?;
        let have = columns(conn, "main", "isnads");
        let cols: Vec<String> = columns(conn, "p", "isnads")
            .into_iter()
            .filter(|c| !["id", "hadith_id", "source_id"].contains(&c.as_str()) && have.contains(c))
            .collect();
        x(
            conn,
            &format!(
                "INSERT INTO main.isnads (id, hadith_id, source_id, {}) SELECT n.new, h.new, \
                 (SELECT new FROM m_src WHERE old = i.source_id), {} FROM p.isnads i JOIN m_isn n ON n.old = i.id \
                 JOIN m_had h ON h.old = i.hadith_id",
                cols.join(","),
                quoted(&cols, "i.")
            ),
        )?;
        if relink {
            x(
                conn,
                "INSERT INTO main.isnad_links (isnad_id, position, raw_name, person_id, match_confidence, candidates, \
                 transmission) SELECT n.new, l.position, l.raw_name, NULL, NULL, NULL, l.transmission \
                 FROM p.isnad_links l JOIN m_isn n ON n.old = l.isnad_id",
            )?;
        } else {
            x(
                conn,
                "INSERT INTO main.isnad_links (isnad_id, position, raw_name, person_id, match_confidence, candidates, \
                 transmission) SELECT n.new, l.position, l.raw_name, (SELECT new FROM m_per WHERE old = l.person_id), \
                 l.match_confidence, l.candidates, l.transmission FROM p.isnad_links l JOIN m_isn n ON n.old = l.isnad_id",
            )?;
        }
        if !columns(conn, "p", "isnad_meetings").is_empty() {
            x(conn, "DELETE FROM main.isnad_meetings WHERE isnad_id NOT IN (SELECT id FROM main.isnads)")?;
            x(
                conn,
                "INSERT OR IGNORE INTO main.isnad_meetings (isnad_id, hadith_id, ordinal, first_position, first_name, \
                 student_id, teacher_id, attested, reaches_before, ends_before) SELECT n.new, h.new, g.ordinal, \
                 g.first_position, g.first_name, (SELECT new FROM m_per WHERE old = g.student_id), \
                 (SELECT new FROM m_per WHERE old = g.teacher_id), g.attested, g.reaches_before, g.ends_before \
                 FROM p.isnad_meetings g JOIN m_isn n ON n.old = g.isnad_id JOIN m_had h ON h.old = g.hadith_id",
            )?;
        }
        x(
            conn,
            "INSERT OR IGNORE INTO main.grades (hadith_id, isnad_id, grader_id, grader_name, grade, source_id) \
             SELECT h.new, (SELECT new FROM m_isn WHERE old = g.isnad_id), (SELECT new FROM m_per WHERE old = g.grader_id), \
             g.grader_name, g.grade, s.new FROM p.grades g JOIN m_had h ON h.old = g.hadith_id \
             JOIN m_src s ON s.old = g.source_id",
        )?;
        conn.execute_batch("COMMIT").map_err(|e| e.to_string())?;
        for lang in langs {
            conn.execute("ATTACH DATABASE ?1 AS l", params![lang.to_string_lossy()])
                .map_err(|e| e.to_string())?;
            let step = (|| -> Result<i64, String> {
                conn.execute_batch("BEGIN; PRAGMA defer_foreign_keys = ON;")
                    .map_err(|e| e.to_string())?;
                sources(conn, &["SELECT source_id FROM l.editions"])?;
                let n = editions(conn, "l")?;
                conn.execute_batch("COMMIT").map_err(|e| e.to_string())?;
                Ok(n)
            })();
            if step.is_err() {
                rollback(conn);
            }
            let _ = conn.execute_batch("DETACH DATABASE l");
            out.texts += step?;
        }
        Ok(())
    })();
    if result.is_err() {
        rollback(conn);
    }
    let _ = conn.execute_batch("DETACH DATABASE p");
    let _ = conn.execute_batch("DETACH DATABASE c");
    result.map(|_| out)
}

pub type Imported = Vec<(String, ImportReport)>;

/// Add these books from their packs (`packs.import_books`). Returns (imported, failed [(plan, why)], whether the
/// core was added); a book that failed is read from its raw files by the caller, and the derived tables are the
/// caller's (imports::finish).
pub fn import_books(
    conn: &Connection,
    plans: &[Plan],
    say: &dyn Fn(&str),
) -> (Imported, Vec<(Plan, String)>, bool) {
    let mut imported: Imported = vec![];
    let mut failed: Vec<(Plan, String)> = vec![];
    let Some(data) = info() else {
        return (
            imported,
            plans
                .iter()
                .map(|p| (p.clone(), "no packs.json".to_string()))
                .collect(),
            false,
        );
    };
    if plans.is_empty() {
        return (imported, failed, false);
    }
    let build = data["date"].as_str().unwrap_or("").to_string();
    let core = match fetch(&data, &data["core"], say) {
        Ok(c) => c,
        Err(e) => {
            return (
                imported,
                plans.iter().map(|p| (p.clone(), e.clone())).collect(),
                false,
            )
        }
    };
    let had = build_of(conn);
    let same = had.as_deref() == Some(build.as_str()) || (had.is_none() && empty(conn));
    let mut core_added = false;
    if same && had.is_none() {
        say(&i18n::t(&i18n::ui_language(), "Adding the narrators", &[]));
        if let Err(e) = apply(conn, &core, &build) {
            return (
                imported,
                plans.iter().map(|p| (p.clone(), e.clone())).collect(),
                false,
            );
        }
        core_added = true;
    }
    // every pack downloaded beside the work, PARALLEL at a time, while the books are added one by one in their order
    // (2026-12-17: a first start waited for 110 packs one after the other, the database idle meanwhile)
    let items: Vec<&Value> = plans
        .iter()
        .flat_map(|p| {
            std::iter::once(&p.book).chain(p.languages.iter().map(|n| &p.book["languages"][n]))
        })
        .collect();
    // the downloads say nothing on their threads: the messages come here in the books' order, one for each pack that
    // was not here yet, as when they came one by one (the parity with iy compares them word for word)
    let new: Vec<bool> = items.iter().map(|item| !fresh(&data, item)).collect();
    let (senders, receivers): (Vec<_>, Vec<_>) = items
        .iter()
        .map(|_| std::sync::mpsc::channel::<Result<PathBuf, String>>())
        .unzip();
    let next = std::sync::atomic::AtomicUsize::new(0);
    let stop = std::sync::atomic::AtomicBool::new(false);
    let data_ref = &data;
    std::thread::scope(|scope| {
        for _ in 0..PARALLEL {
            scope.spawn(|| loop {
                if stop.load(std::sync::atomic::Ordering::Relaxed) {
                    break;
                }
                let i = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                let Some(item) = items.get(i) else { break };
                let _ = senders[i].send(fetch(data_ref, item, &|_m: &str| {}));
            });
        }
        let mut waiting = receivers.iter().zip(items.iter()).zip(new.iter());
        let mut take = || -> Result<PathBuf, String> {
            let ((rx, item), &new) = waiting.next().ok_or("packs: nothing to wait for")?;
            if new {
                let size = item["size"].as_u64().unwrap_or(0);
                say(&i18n::t(
                    &i18n::ui_language(),
                    "Downloading {name} ({mb} MB)",
                    &[
                        ("name", item["file"].as_str().unwrap_or("").to_string()),
                        (
                            "mb",
                            std::cmp::max(1, (size as f64 / 1e6).round() as i64).to_string(),
                        ),
                    ],
                ));
            }
            rx.recv().map_err(|e| e.to_string())?
        };
        for (k, p) in plans.iter().enumerate() {
            crate::progress::tick(k, plans.len());
            // every file of this book taken in order, also when one failed, so that the next book waits for its own
            let got: Vec<Result<PathBuf, String>> =
                (0..=p.languages.len()).map(|_| take()).collect();
            add_one(
                conn,
                p,
                got,
                &core,
                &build,
                same,
                say,
                &mut imported,
                &mut failed,
            );
        }
        crate::progress::tick(plans.len(), plans.len());
        stop.store(true, std::sync::atomic::Ordering::Relaxed);
    });
    (imported, failed, core_added)
}

const PARALLEL: usize = 6;

#[allow(clippy::too_many_arguments)]
fn add_one(
    conn: &Connection,
    p: &Plan,
    got: Vec<Result<PathBuf, String>>,
    core: &Path,
    build: &str,
    same: bool,
    say: &dyn Fn(&str),
    imported: &mut Imported,
    failed: &mut Vec<(Plan, String)>,
) {
    {
        let step = (|| -> Result<ImportReport, String> {
            let files: Vec<PathBuf> = got.into_iter().collect::<Result<_, _>>()?;
            say(&i18n::t(
                &i18n::ui_language(),
                "Adding {title}",
                &[("title", p.entry.title.clone())],
            ));
            let started = std::time::Instant::now();
            let counts = if same {
                for f in &files {
                    apply(conn, f, build)?;
                }
                Counts {
                    hadith: p.book["hadith"].as_i64().unwrap_or(0),
                    texts: p
                        .languages
                        .iter()
                        .map(|n| p.book["languages"][n]["texts"].as_i64().unwrap_or(0))
                        .sum(),
                    relink: false,
                }
            } else {
                merge(conn, core, &files[0], &files[1..])?
            };
            crate::log::info(
                "import",
                &format!(
                    "✔ packs {} ({}) in {}",
                    p.entry.book.clone().unwrap_or_default(),
                    if p.languages.is_empty() {
                        "Arabic".to_string()
                    } else {
                        p.languages.join(", ")
                    },
                    crate::log::since(started)
                ),
            );
            let mut eds = vec![ARABIC.to_string()];
            eds.extend(p.languages.iter().cloned());
            let mut report = ImportReport {
                source_key: p.entry.source_key.clone(),
                editions: eds,
                texts: counts.texts,
                new_hadiths: counts.hadith,
                ..Default::default()
            };
            if counts.relink {
                report.warnings.push("narrators looked for here".into());
            }
            Ok(report)
        })();
        match step {
            Ok(r) => imported.push((p.entry.title.clone(), r)),
            Err(e) => {
                crate::log::warning(
                    "import",
                    &format!("packs: {}: {e}", p.entry.book.clone().unwrap_or_default()),
                );
                failed.push((p.clone(), e));
            }
        }
    }
}

// ------------------------------------------------------------------ the same hadith across the books (0.8.39)
const TAKHRIJ_MARK: &str = "takhrij_pack";

/// The narrations of the same hadith across the books (takhrij) from pack-takhrij.zip, matched once where isnady-data
/// is published, in place of comparing every text here (Bayram, 2026-12-20, of the phone: "Hazır/işlenmiş datanın
/// içinde olması gerekiyordu … tabii desktop için de yap"). Its pairs go by book and number: those whose two hadith
/// are here go in, in place of the takhrij there was. A takhrij matched here (iy ai build, or one the ready database
/// brought) is kept: only one that came from the pack is put in again, after an import or a removal. The number of
/// pairs, or None when there was nothing to do or the pack could not be had (never an error). `again` false (the
/// window's start): not when the pack of this date is in already (`packs.takhrij`).
pub fn takhrij(conn: &Connection, say: &dyn Fn(&str), again: bool) -> Option<usize> {
    if mode() != "packs" {
        return None;
    }
    conn.execute(
        "CREATE TABLE IF NOT EXISTS core_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
        [],
    )
    .ok()?;
    let have: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM hadith_relations WHERE method LIKE 'isnady-takhrij%'",
            [],
            |r| r.get(0),
        )
        .ok()?;
    let mark: Option<String> = conn
        .query_row(
            "SELECT value FROM core_meta WHERE key = ?1",
            [TAKHRIJ_MARK],
            |r| r.get(0),
        )
        .optional()
        .ok()?;
    let books = conn
        .query_row("SELECT 1 FROM hadiths LIMIT 1", [], |_| Ok(()))
        .optional()
        .ok()?
        .is_some();
    if !books || (have > 0 && mark.is_none()) {
        return None;
    }
    let data = info()?;
    let entry = data.get("takhrij").filter(|e| e.is_object())?.clone();
    let date = data["date"].as_str().unwrap_or("").to_string();
    if !again && have > 0 && mark.as_deref() == Some(date.as_str()) {
        return None;
    }
    let step = (|| -> Result<usize, String> {
        let db = fetch(&data, &entry, say)?;
        let n = apply_takhrij(conn, &db)?;
        conn.execute(
            "INSERT OR REPLACE INTO core_meta (key, value) VALUES (?1, ?2)",
            params![TAKHRIJ_MARK, date],
        )
        .map_err(|e| e.to_string())?;
        Ok(n)
    })();
    match step {
        Ok(n) => {
            let (_, same, report) = crate::takhrij::status(conn);
            crate::takhrij::say_ready(say, same, report);
            Some(n)
        }
        Err(e) => {
            // no takhrij from the pack: the roads wait for iy ai build, as before
            crate::log::warning("import", &format!("⚠ pack-takhrij: {e}"));
            None
        }
    }
}

/// pack-takhrij's pairs whose two hadith are here, by book and number (tools/build_packs.apply_takhrij).
pub fn apply_takhrij(conn: &Connection, pack: &Path) -> Result<usize, String> {
    let e = |x: rusqlite::Error| x.to_string();
    conn.execute(
        "ATTACH DATABASE ?1 AS tk",
        [pack.to_string_lossy().to_string()],
    )
    .map_err(e)?;
    let out = (|| -> Result<usize, String> {
        let kind: Option<String> = conn
            .query_row("SELECT value FROM tk._pack WHERE key = 'kind'", [], |r| {
                r.get(0)
            })
            .optional()
            .map_err(e)?;
        if kind.as_deref() != Some("takhrij") {
            return Err(format!("{}: not a takhrij pack", pack.display()));
        }
        let method: String = conn
            .query_row("SELECT value FROM tk._pack WHERE key = 'method'", [], |r| {
                r.get(0)
            })
            .map_err(e)?;
        let tx = conn.unchecked_transaction().map_err(e)?;
        tx.execute(
            "DELETE FROM hadith_relations WHERE method LIKE 'isnady-takhrij%'",
            [],
        )
        .map_err(e)?;
        let n = tx
            .execute(
                "INSERT OR IGNORE INTO hadith_relations (hadith_a, hadith_b, kind, score, method) \
                 SELECT MIN(ha.id, hb.id), MAX(ha.id, hb.id), r.kind, r.score, ?1 \
                 FROM tk.pairs r \
                 JOIN tk.books ba ON ba.id = r.book_a JOIN main.collections ca ON ca.key = ba.key \
                 JOIN main.hadiths ha ON ha.collection_id = ca.id AND ha.number = r.number_a \
                 JOIN tk.books bb ON bb.id = r.book_b JOIN main.collections cb ON cb.key = bb.key \
                 JOIN main.hadiths hb ON hb.collection_id = cb.id AND hb.number = r.number_b",
                [&method],
            )
            .map_err(e)?;
        tx.commit().map_err(e)?;
        Ok(n)
    })();
    let _ = conn.execute("DETACH DATABASE tk", []);
    out
}

// ------------------------------------------------------------------ the isnady IDs (0.8.41)
const IDS_MARK: &str = "ids_pack";

/// Every hadith's isnady ID (crate::ids) from pack-ids.zip, by book and number: for books installed before the IDs
/// (a book pack or isnady-data's ids/ brings them with a book; isnady's packs.ids). The number given, or None when
/// there was nothing to do or the pack could not be had (never an error). `again` false (the window's start): not
/// when the pack of this date is in already.
pub fn ids(conn: &Connection, say: &dyn Fn(&str), again: bool) -> Option<usize> {
    conn.execute(
        "CREATE TABLE IF NOT EXISTS core_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
        [],
    )
    .ok()?;
    let mark: Option<String> = conn
        .query_row(
            "SELECT value FROM core_meta WHERE key = ?1",
            [IDS_MARK],
            |r| r.get(0),
        )
        .optional()
        .ok()?;
    let books = conn
        .query_row("SELECT 1 FROM hadiths LIMIT 1", [], |_| Ok(()))
        .optional()
        .ok()?
        .is_some();
    if !books {
        return None;
    }
    let data = info()?;
    let entry = data.get("ids").filter(|e| e.is_object())?.clone();
    let date = data["date"].as_str().unwrap_or("").to_string();
    if !again && mark.as_deref() == Some(date.as_str()) {
        return None;
    }
    let step = (|| -> Result<usize, String> {
        let db = fetch(&data, &entry, say)?;
        let n = apply_ids(conn, &db)?;
        conn.execute(
            "INSERT OR REPLACE INTO core_meta (key, value) VALUES (?1, ?2)",
            params![IDS_MARK, date],
        )
        .map_err(|e| e.to_string())?;
        Ok(n)
    })();
    match step {
        Ok(n) => Some(n),
        Err(e) => {
            crate::log::warning("import", &format!("⚠ pack-ids: {e}"));
            None
        }
    }
}

/// pack-ids' IDs of the hadith that are here, by book and number, in place of those there were.
pub fn apply_ids(conn: &Connection, pack: &Path) -> Result<usize, String> {
    let e = |x: rusqlite::Error| x.to_string();
    conn.execute(
        "ATTACH DATABASE ?1 AS ip",
        [pack.to_string_lossy().to_string()],
    )
    .map_err(e)?;
    let out = (|| -> Result<usize, String> {
        let kind: Option<String> = conn
            .query_row("SELECT value FROM ip._pack WHERE key = 'kind'", [], |r| {
                r.get(0)
            })
            .optional()
            .map_err(e)?;
        if kind.as_deref() != Some("ids") {
            return Err(format!("{}: not an ids pack", pack.display()));
        }
        let tx = conn.unchecked_transaction().map_err(e)?;
        tx.execute("DELETE FROM hadith_refs WHERE scheme = 'isnady'", [])
            .map_err(e)?;
        let n = tx
            .execute(
                "INSERT OR IGNORE INTO hadith_refs (hadith_id, scheme, value) \
                 SELECT h.id, 'isnady', x.id FROM ip.ids x JOIN ip.books b ON b.id = x.book \
                 JOIN main.collections c ON c.key = b.key \
                 JOIN main.hadiths h ON h.collection_id = c.id AND h.number = x.number",
                [],
            )
            .map_err(e)?;
        tx.commit().map_err(e)?;
        Ok(n)
    })();
    let _ = conn.execute("DETACH DATABASE ip", []);
    out
}
