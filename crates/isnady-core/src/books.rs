//! The imported hadith collections in reading order, and which are active — as the Python isnady's
//! `isnady/core/books.py`: the six books, the Muwatta, the Musnad and al-Darimi first (in their classical order), then
//! the others by name read without its leading apostrophe or article; Shia collections after all Sunni ones, al-Kafi
//! first. A book switched off (`books.disabled`) stays in the database and is left out. A second edition of a book
//! isnady-data already has ("bukhari-lk", "bukhari-ohd" beside "bukhari") is off until switched on (`books.enabled`),
//! so each book is searched, listed and counted once.

use regex::Regex;
use rusqlite::Connection;
use std::collections::HashSet;
use std::sync::OnceLock;

use crate::config;

/// The roads in their order: the Sunni and the Shia collections, the Zaydi and the Ibadi hadith (2026-12-21), any other.
pub const TRADITIONS: [&str; 5] = ["sunni", "shia", "zaydi", "ibadi", "other"];
/// A hadith collection (c: collections): not one of the works beyond them on their shelves (collection_groups,
/// 2026-12-21) — the grades, the statistics and the library count these alone.
pub const HADITH_SHELF: &str =
    "NOT EXISTS (SELECT 1 FROM collection_groups g WHERE g.collection_id = c.id AND g.kind <> 'hadith')";
const CANON_SUNNI: [&str; 9] = [
    "bukhari", "muslim", "abudawud", "tirmidhi", "nasai", "ibnmajah", "malik", "ahmad", "darimi",
];
const CANON_SHIA: [&str; 4] = ["kafi", "faqih", "tahdhib", "istibsar"];
/// The well-known collections after the canon, before the rest by name (0.8.47, `books.KNOWN`): the books readers learn
/// from, then the great sahih, sunan, musannaf, mu'jam and musnad collections.
const KNOWN_SUNNI: [&str; 38] = [
    "riyad",
    "bulugh",
    "mishkat",
    "nawawi",
    "qudsi",
    "adab",
    "shamail",
    "dehlawi",
    "nasai-kubra",
    "ibn-hibban",
    "ibn-khuzayma",
    "mustadrak",
    "sunan-kubra",
    "daraqutni",
    "musannaf-ibn-abi-shayba",
    "musannaf-abd-al-razzaq",
    "tabarani-kabir",
    "tabarani-awsat",
    "tabarani-saghir",
    "abu-yala",
    "bazzar",
    "abu-awana",
    "tayalisi",
    "humaydi",
    "said-ibn-mansur",
    "ibn-rahawayh",
    "abd-ibn-humayd",
    "musnad-shafii",
    "mukhtara",
    "bayhaqi-marifa",
    "bayhaqi-saghir",
    "ibn-al-jarud",
    "ibn-al-jad",
    "jami-mamar",
    "musnad-shihab",
    "matalib-aliya",
    "ithaf-khiyara",
    "kashf-al-astar",
];
const KNOWN_SHIA: [&str; 10] = [
    "amali-saduq",
    "khisal",
    "tawhid",
    "uyun",
    "maani",
    "thawab",
    "amali-mufid",
    "kamil-ziyarat",
    "ghayba-numani",
    "ghayba-tusi",
];

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct Book {
    pub key: String,
    pub name: String,
    pub tradition: String,
    pub count: i64,
    pub active: bool,
    /// its shelf (hadith, tafsir, fiqh …), genre, tags and road (collection_groups, 2026-12-21)
    pub kind: String,
    pub genre: String,
    pub tags: Vec<String>,
    pub road: String,
}

fn re(pattern: &str) -> Regex {
    Regex::new(pattern).expect("pattern")
}

/// A title as it is alphabetised: no leading quote marks or 'ayn signs, no article (al-, an-, as- …).
pub fn sort_name(name: &str) -> String {
    static LEAD: OnceLock<Regex> = OnceLock::new();
    static ART: OnceLock<Regex> = OnceLock::new();
    let lead = LEAD.get_or_init(|| re(r#"^[\s'‘’`ʿʾ"]+"#));
    let art = ART.get_or_init(|| re(r"^(al|an|as|ash|at|ad|adh|ar|az|az-z)[- ]"));
    let n = lead.replace(name, "").to_lowercase();
    let n = art.replace(&n, "").to_string();
    lead.replace(&n, "").to_string()
}

/// The hadith collections first, road by road; then the works beyond them, shelf by shelf (2026-12-21). In a road
/// (0.8.47, `books._key`): the canon, the well-known collections, the rest by name — and when `read` is given (the
/// books with a translation in the interface language), the books the reader can read before those he cannot.
fn sort_key(
    b: &Book,
    read: Option<&std::collections::HashSet<String>>,
) -> (usize, usize, usize, usize, String, String) {
    use crate::sources::catalog::KIND_ORDER;
    let shelf = KIND_ORDER
        .iter()
        .position(|k| *k == b.kind)
        .unwrap_or(KIND_ORDER.len());
    let order = TRADITIONS
        .iter()
        .position(|t| *t == b.road)
        .unwrap_or(TRADITIONS.len());
    let (canon, known): (&[&str], &[&str]) = match (b.kind.as_str(), b.tradition.as_str()) {
        ("hadith", "sunni") => (&CANON_SUNNI, &KNOWN_SUNNI),
        ("hadith", "shia") => (&CANON_SHIA, &KNOWN_SHIA),
        _ => (&[], &[]),
    };
    // a second edition ("bukhari-lk") beside its book; a book of its own ("nasai-kubra") is not al-Nasa'i's Sunan
    let base = if !canon.contains(&b.key.as_str()) && second_edition(&b.key) {
        b.key.split('-').next().unwrap_or("")
    } else {
        b.key.as_str()
    };
    let rank = match canon.iter().position(|k| *k == base) {
        Some(i) => i,
        None => {
            canon.len()
                + known
                    .iter()
                    .position(|k| *k == b.key)
                    .unwrap_or(known.len())
        }
    };
    let unread = usize::from(read.is_some_and(|r| !r.contains(&b.key)));
    (
        shelf,
        order,
        unread,
        rank,
        sort_name(&b.name),
        b.key.clone(),
    )
}

/// The books with a translation in the interface language (view.ui_language), for the order of the books
/// (`books.read_keys`); None for Arabic (every book is read in it).
pub fn read_keys(conn: &Connection) -> rusqlite::Result<Option<std::collections::HashSet<String>>> {
    let code = crate::i18n::ui_language();
    if code == "ar" {
        return Ok(None);
    }
    let name = crate::i18n::languages()
        .iter()
        .find(|l| l.0 == code)
        .map(|l| l.2.clone())
        .unwrap_or_else(|| "English".into());
    Ok(Some(
        languages_of(conn)?
            .into_iter()
            .filter(|(_, have)| have.contains(&name))
            .map(|(k, _)| k)
            .collect(),
    ))
}

/// {book key: the languages of its translations} (not Arabic, the language of every book): under each book on the
/// Books page (0.8.48) and for the order of the books (`books.languages_of`).
pub fn languages_of(
    conn: &Connection,
) -> rusqlite::Result<std::collections::HashMap<String, Vec<String>>> {
    let pairs: Vec<(String, String)> = crate::cache::kept_disk(conn, "book-languages-1", || {
        let mut st = conn.prepare(
            "SELECT DISTINCT c.key, e.language FROM editions e JOIN collections c ON c.id = e.collection_id \
             WHERE e.language IS NOT NULL AND e.language <> 'Arabic'",
        )?;
        let rows = st.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
        rows.collect()
    })?;
    let mut out: std::collections::HashMap<String, Vec<String>> = std::collections::HashMap::new();
    for (key, lang) in pairs {
        out.entry(key).or_default().push(lang);
    }
    Ok(out)
}

/// The group a book is listed in: its road for a hadith collection (sunni, shia, zaydi, ibadi, other), its shelf for
/// a work beyond them (`books.group_of`).
pub fn group_of(b: &Book) -> String {
    if b.kind != "hadith" {
        return b.kind.clone();
    }
    if TRADITIONS.contains(&b.road.as_str()) {
        b.road.clone()
    } else {
        "other".into()
    }
}

fn keys(name: &str) -> HashSet<String> {
    config::get_str(name, "")
        .split(',')
        .filter(|k| !k.is_empty())
        .map(String::from)
        .collect()
}

/// The books switched off by hand.
pub fn disabled() -> HashSet<String> {
    keys("books.disabled")
}

/// The second editions switched on by hand.
pub fn enabled() -> HashSet<String> {
    keys("books.enabled")
}

/// A second edition of a book of isnady-data ("bukhari-lk" beside "bukhari"): its key is the book's key, a dash and
/// the source's mark, and the key itself is no book of the catalog ("amali-saduq" is a book of its own).
pub fn second_edition(key: &str) -> bool {
    let catalog = &crate::works::library().catalog;
    match key.split_once('-') {
        Some((base, _)) => catalog.contains_key(base) && !catalog.contains_key(key),
        None => false,
    }
}

/// Whether a book is left out: switched off by hand, or a second edition not switched on.
pub fn is_off(key: &str, off: &HashSet<String>, on: &HashSet<String>) -> bool {
    off.contains(key) || (second_edition(key) && !on.contains(key))
}

/// What was switched by hand, for the names of the statistics ("-key" off, "+key" on).
pub fn state() -> Vec<String> {
    let mut off: Vec<String> = disabled().into_iter().map(|k| format!("-{k}")).collect();
    off.sort();
    let mut on: Vec<String> = enabled().into_iter().map(|k| format!("+{k}")).collect();
    on.sort();
    off.extend(on);
    off
}

/// A book switched on or off (`books.set_active`): a second edition is switched on in `books.enabled`.
pub fn set_active(keys: &[String], active: bool) -> Result<(), String> {
    let (mut off, mut on) = (disabled(), enabled());
    for k in keys {
        if active {
            off.remove(k);
        } else {
            off.insert(k.clone());
        }
        if second_edition(k) {
            if active {
                on.insert(k.clone());
            } else {
                on.remove(k);
            }
        }
    }
    let join = |s: HashSet<String>| {
        let mut v: Vec<String> = s.into_iter().collect();
        v.sort();
        v.join(",")
    };
    config::set("books.disabled", serde_json::json!(join(off)))?;
    config::set("books.enabled", serde_json::json!(join(on)))
}

/// Every collection that has texts, in reading order; the inactive ones too when asked.
pub fn all_books(conn: &Connection, include_inactive: bool) -> rusqlite::Result<Vec<Book>> {
    // counted once while the database is unchanged (crate::cache, PERF4): every hadith of 448 books was counted
    // again at each call — half a second, and the book order, the search, the lists ask it many times
    let (off, on) = (disabled(), enabled());
    let mut rows = crate::cache::kept_disk(conn, "books-3", || counted_books(conn))?;
    for b in rows.iter_mut() {
        b.active = !is_off(&b.key, &off, &on); // switched on and off by the reader, not by the database
    }
    let read = read_keys(conn)?;
    rows.sort_by_cached_key(|b| sort_key(b, read.as_ref()));
    if !include_inactive {
        rows.retain(|b| b.active);
    }
    Ok(rows)
}

fn counted_books(conn: &Connection) -> rusqlite::Result<Vec<Book>> {
    let (off, on) = (disabled(), enabled());
    // the hadith of the book's own text, as the library counts them (library.rs, 0.8.25)
    // each book's shelf, genre, tags and road (collection_groups, 2026-12-21): a book without a row is a hadith book
    let mut stmt = conn.prepare(&format!(
        "SELECT c.key, c.name, c.tradition, COUNT(DISTINCT h.id), COALESCE(g.kind, 'hadith'), g.genre,
                COALESCE(g.tags, '[]'), g.road FROM collections c
         JOIN hadiths h ON h.collection_id = c.id
         LEFT JOIN collection_groups g ON g.collection_id = c.id
         WHERE {}
         GROUP BY c.id",
        crate::library::ORIGINAL_TEXT
    ))?;
    let rows: Vec<Book> = stmt
        .query_map([], |r| {
            let key: String = r.get(0)?;
            let tradition: Option<String> = r.get(2)?;
            let tradition = tradition
                .filter(|t| !t.is_empty())
                .unwrap_or_else(|| "sunni".into());
            let tags: String = r.get(6)?;
            let road: Option<String> = r.get(7)?;
            Ok(Book {
                active: !is_off(&key, &off, &on),
                key,
                name: r.get(1)?,
                road: road
                    .filter(|t| !t.is_empty())
                    .unwrap_or_else(|| tradition.clone()),
                tradition,
                count: r.get(3)?,
                kind: r.get(4)?,
                genre: r.get::<_, Option<String>>(5)?.unwrap_or_default(),
                tags: serde_json::from_str(&tags).unwrap_or_default(),
            })
        })?
        .collect::<Result<_, _>>()?;
    Ok(rows)
}

/// An SQL expression that sorts by the reading order of the books: the place of each in a small table of this
/// connection (temp, in memory), not a CASE of every book tried branch by branch for every row — with 448 books a
/// search or a narrator's hadith sorted three to four times slower (`books.order_sql`, PERF4).
pub fn order_sql(conn: &Connection, column: &str) -> rusqlite::Result<String> {
    let keys: Vec<String> = all_books(conn, true)?.into_iter().map(|b| b.key).collect();
    if keys.is_empty() {
        return Ok(column.to_string());
    }
    if order_table(conn, &keys) {
        return Ok(format!(
            "COALESCE((SELECT o.ord FROM temp.isnady_book_order o WHERE o.key = {column}), {})",
            keys.len()
        ));
    }
    let whens: Vec<String> = keys
        .iter()
        .enumerate()
        .map(|(i, k)| format!("WHEN '{}' THEN {}", k.replace('\'', "''"), i))
        .collect();
    Ok(format!(
        "CASE {} {} ELSE {} END",
        column,
        whens.join(" "),
        keys.len()
    ))
}

/// temp.isnady_book_order holding these keys in this order on this connection; false when it cannot be written now
/// (the connection is inside a transaction of its own).
fn order_table(conn: &Connection, keys: &[String]) -> bool {
    use std::collections::HashMap;
    use std::sync::Mutex;
    static FILLED: Mutex<Option<HashMap<usize, u64>>> = Mutex::new(None);
    let id = unsafe { conn.handle() } as usize;
    let sum = {
        use std::hash::{Hash, Hasher};
        let mut h = std::collections::hash_map::DefaultHasher::new();
        keys.hash(&mut h);
        h.finish()
    };
    let have: Option<i64> = conn
        .query_row("SELECT COUNT(*) FROM temp.isnady_book_order", [], |r| {
            r.get(0)
        })
        .ok();
    let known = FILLED
        .lock()
        .ok()
        .and_then(|g| g.as_ref().and_then(|m| m.get(&id).copied()));
    if known == Some(sum) && have == Some(keys.len() as i64) {
        return true;
    }
    if !conn.is_autocommit() {
        return false;
    }
    let fill = || -> rusqlite::Result<()> {
        conn.execute_batch(
            "CREATE TEMP TABLE IF NOT EXISTS isnady_book_order (key TEXT PRIMARY KEY, ord INTEGER NOT NULL) \
             WITHOUT ROWID; BEGIN; DELETE FROM temp.isnady_book_order;",
        )?;
        {
            let mut st =
                conn.prepare("INSERT INTO temp.isnady_book_order (key, ord) VALUES (?1, ?2)")?;
            for (i, k) in keys.iter().enumerate() {
                st.execute(rusqlite::params![k, i as i64])?;
            }
        }
        conn.execute_batch("COMMIT;")
    };
    if fill().is_err() {
        let _ = conn.execute_batch("ROLLBACK;");
        return false;
    }
    if let Ok(mut g) = FILLED.lock() {
        let map = g.get_or_insert_with(HashMap::new);
        if map.len() > 64 {
            map.clear();
        }
        map.insert(id, sum);
    }
    true
}

/// The keys to search when "all books" is asked for: None when every book is active.
pub fn active_keys(conn: &Connection) -> rusqlite::Result<Option<Vec<String>>> {
    let rows = all_books(conn, true)?;
    if rows.iter().all(|b| b.active) {
        return Ok(None);
    }
    Ok(Some(
        rows.into_iter()
            .filter(|b| b.active)
            .map(|b| b.key)
            .collect(),
    ))
}

/// The keys of the books left out of "all books", A to Z (switched off, and second editions not switched on).
pub fn inactive_keys(conn: &Connection) -> rusqlite::Result<Vec<String>> {
    let mut off: Vec<String> = all_books(conn, true)?
        .into_iter()
        .filter(|b| !b.active)
        .map(|b| b.key)
        .collect();
    off.sort();
    Ok(off)
}

/// The languages after Arabic in the order chosen (view.language_order); none chosen: Turkish, English, then A to Z
/// (`language.order`, 2026-12-17: "Arapça başta, 2. sıra Türkçe, 3. sıra İngilizce").
pub fn language_order() -> Vec<String> {
    let chosen: Vec<String> = config::get_str("view.language_order", "")
        .split(',')
        .filter(|p| !p.is_empty() && *p != "Arabic")
        .map(String::from)
        .collect();
    if chosen.is_empty() {
        vec!["Turkish".into(), "English".into()]
    } else {
        chosen
    }
}

/// The sort key of a language: Arabic first, then those in the order chosen, then the rest A to Z.
pub fn language_rank(language: &str, chosen: &[String]) -> (u8, usize, String) {
    if language == "Arabic" {
        return (0, 0, String::new());
    }
    if let Some(i) = chosen.iter().position(|c| c == language) {
        return (1, i, String::new());
    }
    (2, 0, language.to_string())
}

/// The languages the imported books have in the data repository's catalog but not on this computer
/// (`search_page._more_languages`): the catalog the Python isnady saved (repos/<repository>.json), its entries and
/// its library, each book's languages by their names (`catalog.LANGUAGE_NAMES`, given here).
pub fn more_languages(
    conn: &Connection,
    imported: &[String],
    names: &std::collections::HashMap<String, String>,
) -> Vec<String> {
    let repo = config::get_str("sources.repository", "");
    let repo = if repo.is_empty() {
        "isnady".to_string()
    } else {
        repo
    };
    let file = crate::paths::data_dir()
        .join("repos")
        .join(format!("{repo}.json"));
    let Some(cat) = std::fs::read_to_string(file)
        .ok()
        .and_then(|t| serde_json::from_str::<serde_json::Value>(&t).ok())
    else {
        return vec![];
    };
    let keys: HashSet<String> = conn
        .prepare("SELECT key FROM collections")
        .and_then(|mut s| s.query_map([], |r| r.get::<_, String>(0))?.collect())
        .unwrap_or_default();
    let mut out: Vec<String> = vec![];
    let entries = cat["entries"]
        .as_array()
        .into_iter()
        .flatten()
        .chain(cat["library"].as_array().into_iter().flatten());
    for e in entries {
        let Some(book) = e.get("book").and_then(|b| b.as_str()) else {
            continue;
        };
        if !keys.contains(book) {
            continue;
        }
        for code in e
            .get("languages")
            .and_then(|l| l.as_array())
            .into_iter()
            .flatten()
        {
            let Some(code) = code.as_str() else { continue };
            let name = names.get(code).cloned().unwrap_or_else(|| code.to_string());
            if !imported.contains(&name) && !out.contains(&name) {
                out.push(name);
            }
        }
    }
    out
}
