//! A hadith's roads counted (0.8.8, `core/turuq.py`): gharib, aziz, mashhur — and mutawatir where a scholar said it.
//!
//! Ibn Hajar's division in Nukhbat al-fikar by the number of the roads: mashhur, more than two at every place of the
//! chain; aziz, never fewer than two; gharib, one alone at some place. Tawatur is not a number: a hadith is called
//! mutawatir only where al-Kattani's Nazm al-mutanathir names it (data/mutanathir.json), his words found in its text.
//! The roads are this hadith's chains and those of its other narrations (the takhrij, kind "same": iy ai build), each
//! read from its top down as far as its narrators are identified; at each place every counted chain reaches, the
//! different narrators are counted, and the fewest gives the division.

use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

use crate::normalize::normalize;

pub const METHOD_ID: &str = "isnady-turuq-1";
pub const KINDS: [&str; 3] = ["gharib", "aziz", "mashhur"];

#[derive(Deserialize, Clone)]
struct Entry {
    n: i64,
    chapter: String,
    words: String,
    said: String,
}

#[derive(Deserialize)]
struct Holder {
    entries: Vec<Entry>,
}

#[derive(Serialize, Clone, Debug)]
pub struct Kattani {
    pub n: i64,
    pub chapter: String,
    pub words: String,
    pub said: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct Named {
    pub id: i64,
    pub name: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct Place {
    pub place: usize,
    pub count: usize,
    pub narrators: Vec<Named>,
}

#[derive(Serialize, Clone, Debug)]
pub struct Alone {
    pub place: usize,
    pub id: i64,
    pub name: String,
}

#[derive(Serialize, Clone, Debug, Default)]
pub struct Roads {
    pub method: String,
    pub narrations: usize,
    pub takhrij: bool,
    pub chains: usize,
    pub places: Vec<Place>,
    pub kind: Option<String>,
    pub alone: Option<Alone>,
    pub mutawatir: Option<Kattani>,
}

#[derive(Serialize, Clone, Debug, Default)]
pub struct BookSummary {
    pub hadith: usize,
    pub counted: usize,
    pub gharib: usize,
    pub aziz: usize,
    pub mashhur: usize,
    pub mutawatir: usize,
    pub takhrij: bool,
}

fn squash(text: &str) -> String {
    normalize(text)
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// al-Kattani's entries with the words of a hadith (three words or more), each with its words normalised (`kattani`).
fn kattani() -> &'static [(Entry, String)] {
    static K: OnceLock<Vec<(Entry, String)>> = OnceLock::new();
    K.get_or_init(|| {
        let h: Holder = serde_json::from_str(include_str!("../data/mutanathir.json"))
            .expect("data/mutanathir.json");
        h.entries
            .into_iter()
            .filter_map(|e| {
                let norm = squash(&e.words);
                (norm.split(' ').filter(|w| !w.is_empty()).count() >= 3).then_some((e, norm))
            })
            .collect()
    })
}

/// al-Kattani's entry whose words are in the Arabic text of one of these narrations (`mutawatir`).
pub fn mutawatir(conn: &Connection, hadith_ids: &[i64]) -> Option<Kattani> {
    mutawatir_with(conn, hadith_ids, index_ready(conn))
}

fn mutawatir_with(conn: &Connection, hadith_ids: &[i64], kept: bool) -> Option<Kattani> {
    let entries = kattani();
    if entries.is_empty() || hadith_ids.is_empty() {
        return None;
    }
    if kept {
        let marks = vec!["?"; hadith_ids.len()].join(",");
        let k: Option<i64> = conn
            .query_row(
                &format!("SELECT MIN(entry) FROM road_kattani WHERE hadith_id IN ({marks})"),
                rusqlite::params_from_iter(hadith_ids.iter()),
                |r| r.get(0),
            )
            .ok()
            .flatten();
        return k
            .and_then(|k| entries.get(k as usize))
            .map(|(e, _)| Kattani {
                n: e.n,
                chapter: e.chapter.clone(),
                words: e.words.clone(),
                said: e.said.clone(),
            });
    }
    let marks = vec!["?"; hadith_ids.len()].join(",");
    let sql = format!(
        "SELECT t.text FROM texts t JOIN editions e ON e.id = t.edition_id
         WHERE e.language = 'Arabic' AND t.hadith_id IN ({marks})"
    );
    let texts: Vec<String> = conn
        .prepare(&sql)
        .and_then(|mut st| {
            st.query_map(rusqlite::params_from_iter(hadith_ids.iter()), |r| {
                r.get::<_, Option<String>>(0)
            })?
            .map(|r| r.map(|t| squash(&t.unwrap_or_default())))
            .collect()
        })
        .unwrap_or_default();
    entries
        .iter()
        .find(|(_, norm)| texts.iter().any(|t| t.contains(norm.as_str())))
        .map(|(e, _)| Kattani {
            n: e.n,
            chapter: e.chapter.clone(),
            words: e.words.clone(),
            said: e.said.clone(),
        })
}

/// Every chain of a hadith that is read, as its identified narrators from the top down to the first unidentified.
fn paths(conn: &Connection, hadith_id: i64) -> Vec<Vec<i64>> {
    let ids: Vec<i64> = conn
        .prepare("SELECT id FROM isnads WHERE hadith_id = ? AND problem IS NULL ORDER BY ordinal")
        .and_then(|mut st| st.query_map([hadith_id], |r| r.get(0))?.collect())
        .unwrap_or_default();
    let mut out = vec![];
    for isnad_id in ids {
        let links: Vec<Option<i64>> = conn
            .prepare("SELECT person_id FROM isnad_links WHERE isnad_id = ? ORDER BY position DESC")
            .and_then(|mut st| st.query_map([isnad_id], |r| r.get(0))?.collect())
            .unwrap_or_default();
        let path = path_of(links.into_iter());
        if !path.is_empty() {
            out.push(path);
        }
    }
    out
}

/// One chain's identified narrators from the top down, as far as the first unidentified, a narrator named twice in a
/// row once.
fn path_of(links: impl Iterator<Item = Option<i64>>) -> Vec<i64> {
    let mut path: Vec<i64> = vec![];
    for pid in links {
        let Some(pid) = pid else { break };
        if path.last() != Some(&pid) {
            path.push(pid);
        }
    }
    path
}

// ------------------------------------------------------------------ the roads made once (mobile 0.4.38, desktop 0.8.56)
// Bayram, 2026-12-25: "Yollar'a girince duraklıyor … hesaplanmış bir şekilde mobil (ve desktop için varsa) yapıp
// versek olmaz mı?". Counting a hadith's roads read every chain of every narration of it (60 and more for the hadith
// of intentions), link by link, and the Arabic text of each for al-Kattani's list: hundreds of small reads scattered
// over a 4.6 GB database, 8 s cold on a computer. road_paths keeps each hadith's chains as they are counted (the
// identified narrators from the top down) in one row, road_kattani the hadith whose Arabic text has the words of one
// of al-Kattani's entries; both made once in the background, again when the chains, the texts or the narrators'
// identification change. Until they are made the roads are counted as before; the result is the same either way.
pub const INDEX_ID: &str = "isnady-roads-index-1";

fn one(conn: &Connection, sql: &str) -> String {
    conn.query_row(sql, [], |r| r.get::<_, Option<rusqlite::types::Value>>(0))
        .ok()
        .flatten()
        .map(|v| match v {
            rusqlite::types::Value::Integer(i) => i.to_string(),
            rusqlite::types::Value::Text(t) => t,
            _ => String::new(),
        })
        .unwrap_or_default()
}

/// What the index is made from: the chains, their links, the texts, how the narrators were found, al-Kattani's list.
fn index_sign(conn: &Connection) -> String {
    format!(
        "{INDEX_ID}|{}|{}|{}|{}|{}",
        one(conn, "SELECT MAX(id) FROM isnads"),
        one(conn, "SELECT MAX(rowid) FROM isnad_links"),
        one(conn, "SELECT MAX(rowid) FROM texts"),
        one(
            conn,
            "SELECT value FROM core_meta WHERE key = 'narrator_matcher'"
        ),
        kattani().len()
    )
}

/// Whether the roads index is made and still fits the database.
pub fn index_ready(conn: &Connection) -> bool {
    let made = one(conn, "SELECT value FROM core_meta WHERE key = 'road_index'");
    !made.is_empty()
        && conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('road_paths', 'road_kattani', 'road_first')",
                [],
                |r| r.get::<_, i64>(0),
            )
            .unwrap_or(0)
            == 3
        && made == index_sign(conn)
}

fn put_varint(out: &mut Vec<u8>, mut v: u64) {
    loop {
        let b = (v & 0x7f) as u8;
        v >>= 7;
        if v == 0 {
            out.push(b);
            return;
        }
        out.push(b | 0x80);
    }
}

fn get_varint(data: &[u8], at: &mut usize) -> Option<u64> {
    let mut v = 0u64;
    let mut shift = 0;
    loop {
        let b = *data.get(*at)?;
        *at += 1;
        v |= ((b & 0x7f) as u64) << shift;
        if b & 0x80 == 0 {
            return Some(v);
        }
        shift += 7;
        if shift > 63 {
            return None;
        }
    }
}

fn encode(paths: &[Vec<i64>]) -> Vec<u8> {
    let mut out = vec![];
    put_varint(&mut out, paths.len() as u64);
    for p in paths {
        put_varint(&mut out, p.len() as u64);
        for &id in p {
            put_varint(&mut out, id.max(0) as u64);
        }
    }
    out
}

fn decode(data: &[u8]) -> Vec<Vec<i64>> {
    let mut at = 0;
    let n = get_varint(data, &mut at).unwrap_or(0);
    let mut out = Vec::with_capacity(n as usize);
    for _ in 0..n {
        let Some(len) = get_varint(data, &mut at) else {
            break;
        };
        let mut p = Vec::with_capacity(len as usize);
        for _ in 0..len {
            let Some(id) = get_varint(data, &mut at) else {
                break;
            };
            p.push(id as i64);
        }
        out.push(p);
    }
    out
}

/// A hadith's chains from road_paths (the index being made).
fn kept_paths(conn: &Connection, hadith_id: i64) -> Vec<Vec<i64>> {
    conn.query_row(
        "SELECT paths FROM road_paths WHERE hadith_id = ?",
        [hadith_id],
        |r| r.get::<_, Vec<u8>>(0),
    )
    .map(|b| decode(&b))
    .unwrap_or_default()
}

/// A first chain as road_first keeps it: (reaches the Prophet, without a problem, its links from the top down).
pub type FirstChain = (bool, bool, Vec<(Option<i64>, String)>);

/// A hadith's first chain (ordinal 1) from road_first, the index being made: Some((reaches the Prophet, without a
/// problem, its links from the top down with the written name where the tree shows it)); Some of no links when it has
/// none; None when it is to be read as before (two first chains).
pub fn first_chain(conn: &Connection, hadith_id: i64) -> Option<FirstChain> {
    let row: Option<Option<Vec<u8>>> = conn
        .query_row(
            "SELECT chain FROM road_first WHERE hadith_id = ?",
            [hadith_id],
            |r| r.get(0),
        )
        .ok();
    let Some(row) = row else {
        return Some((false, false, vec![]));
    };
    let data = row?;
    let flags = *data.first()?;
    let mut at = 1;
    let n = get_varint(&data, &mut at)?;
    let mut links = Vec::with_capacity(n as usize);
    for _ in 0..n {
        let v = get_varint(&data, &mut at)?;
        let pid = (v >> 1) as i64;
        let raw = if v & 1 == 1 {
            let len = get_varint(&data, &mut at)? as usize;
            let s = String::from_utf8_lossy(data.get(at..at + len)?).into_owned();
            at += len;
            s
        } else {
            String::new()
        };
        links.push(((pid > 0).then_some(pid), raw));
    }
    Some((flags & 1 == 1, flags & 2 == 2, links))
}

/// The roads index made, unless it is made and fits already: whether it was made now. say(done, total).
pub fn ensure_index(conn: &Connection, say: &dyn Fn(usize, usize)) -> Result<bool, String> {
    if index_ready(conn) {
        return Ok(false);
    }
    let e = |x: rusqlite::Error| x.to_string();
    // the chains that are counted: their hadith and order; and each hadith's first chain (ordinal 1), which the
    // common link, the isnad tree and the strength of the roads read whole
    let mut chain: std::collections::HashMap<i64, (i64, i64)> = std::collections::HashMap::new();
    let mut first: std::collections::HashMap<i64, (i64, u8)> = std::collections::HashMap::new();
    let mut firsts_of: std::collections::HashMap<i64, u32> = std::collections::HashMap::new();
    {
        let mut st = conn
            .prepare("SELECT id, hadith_id, ordinal, problem IS NULL, COALESCE(reaches_prophet, 0) != 0 FROM isnads")
            .map_err(e)?;
        let mut rows = st.query([]).map_err(e)?;
        while let Some(r) = rows.next().map_err(e)? {
            let (id, hadith, ordinal): (i64, i64, i64) = (
                r.get(0).map_err(e)?,
                r.get(1).map_err(e)?,
                r.get(2).map_err(e)?,
            );
            let clean: bool = r.get(3).map_err(e)?;
            let reaches: bool = r.get(4).map_err(e)?;
            if clean {
                chain.insert(id, (hadith, ordinal));
            }
            if ordinal == 1 {
                *firsts_of.entry(hadith).or_insert(0) += 1;
                first.insert(id, (hadith, (reaches as u8) | ((clean as u8) << 1)));
            }
        }
    }
    let total = chain.len();
    // made beside the old ones and put in their place at the end: the roads keep working meanwhile, and the first
    // chains (the largest part, with the written names) go in by turns, not held in memory
    conn.execute_batch(
        "DROP TABLE IF EXISTS road_paths_new;
         DROP TABLE IF EXISTS road_first_new;
         DROP TABLE IF EXISTS road_kattani_new;
         CREATE TABLE road_paths_new (hadith_id INTEGER PRIMARY KEY, paths BLOB NOT NULL);
         CREATE TABLE road_first_new (hadith_id INTEGER PRIMARY KEY, chain BLOB);
         CREATE TABLE road_kattani_new (hadith_id INTEGER PRIMARY KEY, entry INTEGER NOT NULL);",
    )
    .map_err(e)?;
    let put_firsts = |rows: &mut Vec<(i64, Vec<u8>)>| -> Result<(), String> {
        if rows.is_empty() {
            return Ok(());
        }
        conn.execute_batch("BEGIN").map_err(e)?;
        let done = (|| -> Result<(), rusqlite::Error> {
            let mut put =
                conn.prepare_cached("INSERT INTO road_first_new (hadith_id, chain) VALUES (?, ?)")?;
            for (h, blob) in rows.iter() {
                put.execute(rusqlite::params![h, blob])?;
            }
            Ok(())
        })();
        match done {
            Ok(()) => conn.execute_batch("COMMIT").map_err(e)?,
            Err(x) => {
                let _ = conn.execute_batch("ROLLBACK");
                return Err(x.to_string());
            }
        }
        rows.clear();
        Ok(())
    };
    let mut shorts: std::collections::HashMap<i64, bool> = std::collections::HashMap::new();
    let mut firsts: Vec<(i64, Vec<u8>)> = Vec::with_capacity(20000);
    // every link once, chain by chain (isnad_id, position: the table's own key)
    let mut found: Vec<(i64, i64, i64, Vec<i64>)> = Vec::with_capacity(total);
    {
        let mut st = conn
            .prepare(
                "SELECT isnad_id, person_id, raw_name FROM isnad_links ORDER BY isnad_id, position",
            )
            .map_err(e)?;
        let mut rows = st.query([]).map_err(e)?;
        let mut cur: Option<i64> = None;
        let mut links: Vec<(Option<i64>, Option<String>)> = vec![];
        let mut seen = 0usize;
        let mut failed: Option<String> = None;
        let mut flush = |isnad: i64, links: &mut Vec<(Option<i64>, Option<String>)>| {
            if let Some(&(hadith, ordinal)) = chain.get(&isnad) {
                let path = path_of(links.iter().rev().map(|(p, _)| *p));
                if !path.is_empty() {
                    found.push((hadith, ordinal, isnad, path));
                }
            }
            if let Some(&(hadith, flags)) = first.get(&isnad) {
                if firsts_of.get(&hadith) == Some(&1) && !links.is_empty() {
                    let mut blob = vec![flags];
                    put_varint(&mut blob, links.len() as u64);
                    for (pid, raw) in links.iter().rev() {
                        // the written name kept only where the tree would show it: an unidentified narrator, or one
                        // whose entry gives no short name
                        let keep_raw = match pid {
                            None => true,
                            Some(p) => *shorts.entry(*p).or_insert_with(|| {
                                crate::common_link::short_name(conn, *p).is_empty()
                            }),
                        };
                        put_varint(
                            &mut blob,
                            (pid.unwrap_or(0).max(0) as u64) << 1 | keep_raw as u64,
                        );
                        if keep_raw {
                            let r = raw
                                .as_deref()
                                .unwrap_or("")
                                .split_whitespace()
                                .collect::<Vec<_>>()
                                .join(" ");
                            put_varint(&mut blob, r.len() as u64);
                            blob.extend_from_slice(r.as_bytes());
                        }
                    }
                    firsts.push((hadith, blob));
                    if firsts.len() >= 20000 && failed.is_none() {
                        if let Err(x) = put_firsts(&mut firsts) {
                            failed = Some(x);
                        }
                    }
                }
            }
            links.clear();
        };
        while let Some(r) = rows.next().map_err(e)? {
            let isnad: i64 = r.get(0).map_err(e)?;
            if cur != Some(isnad) {
                if let Some(c) = cur {
                    flush(c, &mut links);
                    seen += 1;
                    if seen.is_multiple_of(50000) {
                        say(seen.min(total), total);
                    }
                }
                cur = Some(isnad);
            }
            links.push((r.get(1).map_err(e)?, r.get(2).map_err(e)?));
        }
        if let Some(c) = cur {
            flush(c, &mut links);
        }
        if let Some(x) = failed {
            return Err(x);
        }
    }
    put_firsts(&mut firsts)?;
    // a hadith with two first chains is read as before (never seen, but the old reading stays the rule for it)
    let doubled: Vec<i64> = firsts_of
        .iter()
        .filter(|(_, n)| **n > 1)
        .map(|(h, _)| *h)
        .collect();
    found.sort_by_key(|(h, o, i, _)| (*h, *o, *i));
    // al-Kattani's entries in each hadith's Arabic text: the first of his list that is there
    let entries = kattani();
    let words: Vec<&str> = entries.iter().map(|(_, n)| n.as_str()).collect();
    let ac = aho_corasick::AhoCorasick::new(&words).map_err(|x| x.to_string())?;
    let mut kattani_of: std::collections::HashMap<i64, usize> = std::collections::HashMap::new();
    {
        let mut st = conn
            .prepare(
                "SELECT t.hadith_id, t.text FROM texts t JOIN editions e ON e.id = t.edition_id
                 WHERE e.language = 'Arabic'",
            )
            .map_err(e)?;
        let mut rows = st.query([]).map_err(e)?;
        while let Some(r) = rows.next().map_err(e)? {
            let hadith: i64 = r.get(0).map_err(e)?;
            let text: Option<String> = r.get(1).map_err(e)?;
            let text = squash(&text.unwrap_or_default());
            if let Some(k) = ac
                .find_overlapping_iter(&text)
                .map(|m| m.pattern().as_usize())
                .min()
            {
                let best = kattani_of.entry(hadith).or_insert(k);
                if k < *best {
                    *best = k;
                }
            }
        }
    }
    let sign = index_sign(conn);
    conn.execute_batch("BEGIN").map_err(e)?;
    let written = (|| -> Result<(), rusqlite::Error> {
        let mut put =
            conn.prepare("INSERT INTO road_paths_new (hadith_id, paths) VALUES (?, ?)")?;
        let mut i = 0;
        while i < found.len() {
            let h = found[i].0;
            let mut ps: Vec<Vec<i64>> = vec![];
            while i < found.len() && found[i].0 == h {
                ps.push(std::mem::take(&mut found[i].3));
                i += 1;
            }
            put.execute(rusqlite::params![h, encode(&ps)])?;
        }
        let mut put =
            conn.prepare("INSERT INTO road_first_new (hadith_id, chain) VALUES (?, ?)")?;
        for h in &doubled {
            put.execute(rusqlite::params![h, rusqlite::types::Null])?;
        }
        let mut put =
            conn.prepare("INSERT INTO road_kattani_new (hadith_id, entry) VALUES (?, ?)")?;
        for (h, k) in &kattani_of {
            put.execute(rusqlite::params![h, *k as i64])?;
        }
        conn.execute_batch(
            "DROP TABLE IF EXISTS road_paths;
             DROP TABLE IF EXISTS road_first;
             DROP TABLE IF EXISTS road_kattani;
             ALTER TABLE road_paths_new RENAME TO road_paths;
             ALTER TABLE road_first_new RENAME TO road_first;
             ALTER TABLE road_kattani_new RENAME TO road_kattani;",
        )?;
        conn.execute(
            "INSERT OR REPLACE INTO core_meta (key, value) VALUES ('road_index', ?)",
            [&sign],
        )?;
        Ok(())
    })();
    match written {
        Ok(()) => {
            conn.execute_batch("COMMIT").map_err(e)?;
            say(total, total);
            Ok(true)
        }
        Err(x) => {
            let _ = conn.execute_batch("ROLLBACK");
            Err(x.to_string())
        }
    }
}

fn built(conn: &Connection) -> bool {
    conn.query_row("SELECT 1 FROM hadith_relations LIMIT 1", [], |_| Ok(()))
        .is_ok()
}

/// The roads of one hadith counted (`classify`).
pub fn classify(conn: &Connection, hadith_id: i64, names: bool) -> Roads {
    let mut narrations = vec![hadith_id];
    narrations.extend(
        crate::takhrij::related(conn, hadith_id, "en")
            .into_iter()
            .filter(|r| r.kind == "same")
            .map(|r| r.hadith_id),
    );
    let kept = index_ready(conn);
    let mut all: Vec<Vec<i64>> = vec![];
    for h in &narrations {
        all.extend(if kept {
            kept_paths(conn, *h)
        } else {
            paths(conn, *h)
        });
    }
    let mut out = Roads {
        method: METHOD_ID.into(),
        narrations: narrations.len(),
        takhrij: built(conn),
        chains: all.len(),
        mutawatir: mutawatir_with(conn, &narrations, kept),
        ..Default::default()
    };
    if all.is_empty() || !out.takhrij {
        return out; // without the takhrij every hadith would look gharib: nothing is said
    }
    let depth = all.iter().map(|p| p.len()).min().unwrap_or(0);
    let mut fewest: Option<(usize, Vec<i64>)> = None;
    for k in 0..depth {
        let mut who: Vec<i64> = vec![];
        for p in &all {
            if !who.contains(&p[k]) {
                who.push(p[k]);
            }
        }
        let narrators = if names {
            who.iter()
                .take(12)
                .map(|&id| Named {
                    id,
                    name: crate::common_link::short_name(conn, id),
                })
                .collect()
        } else {
            vec![]
        };
        out.places.push(Place {
            place: k + 1,
            count: who.len(),
            narrators,
        });
        if fewest.as_ref().is_none_or(|(_, w)| who.len() < w.len()) {
            fewest = Some((k, who));
        }
    }
    if let Some((k, who)) = fewest {
        out.kind = Some(KINDS[who.len().min(3) - 1].to_string());
        if who.len() == 1 {
            out.alone = Some(Alone {
                place: k + 1,
                id: who[0],
                name: if names {
                    crate::common_link::short_name(conn, who[0])
                } else {
                    String::new()
                },
            });
        }
    }
    out
}

/// How the hadith of a book divide (`book_summary`).
pub fn book_summary(conn: &Connection, book: &str) -> BookSummary {
    let mut out = BookSummary {
        takhrij: built(conn),
        ..Default::default()
    };
    let ids: Vec<i64> = conn
        .prepare(
            "SELECT h.id FROM hadiths h JOIN collections c ON c.id = h.collection_id
             WHERE c.key = ? ORDER BY h.number_sort, h.id",
        )
        .and_then(|mut st| st.query_map(params![book], |r| r.get(0))?.collect())
        .unwrap_or_default();
    for hid in ids {
        out.hadith += 1;
        let found = classify(conn, hid, false);
        if found.mutawatir.is_some() {
            out.mutawatir += 1;
        }
        if let Some(kind) = found.kind.as_deref() {
            out.counted += 1;
            match kind {
                "gharib" => out.gharib += 1,
                "aziz" => out.aziz += 1,
                _ => out.mashhur += 1,
            }
        }
    }
    out
}
