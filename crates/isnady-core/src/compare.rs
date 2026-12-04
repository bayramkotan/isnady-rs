//! Two books side by side (0.8.9), as the Python isnady's `core/compare.py`: their hadith, the chains read, how long
//! they are, how many links name a known narrator, how many reach the Prophet ﷺ, their narrators and the narrators they
//! share. Shares in tenths of a percent and lengths in hundredths, rounded half up in whole numbers (the same digits).

use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::collections::HashMap;

use crate::common_link;

pub const METHOD_ID: &str = "isnady-compare-1";

#[derive(Debug, Clone, Serialize)]
pub struct Figures {
    pub key: String,
    pub title: String,
    pub hadith: i64,
    pub chains: i64,
    pub links: i64,
    pub identified: i64,
    pub identified_tenths: i64,
    pub mean_length_hundredths: i64,
    pub reaches: i64,
    pub reaches_tenths: i64,
    pub narrators: i64,
    pub graded: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct Shared {
    pub id: i64,
    pub name: String,
    pub a: i64,
    pub b: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct Comparison {
    pub method: String,
    pub books: Vec<Figures>,
    pub shared: i64,
    pub only_a: i64,
    pub only_b: i64,
    pub top: Vec<Shared>,
}

fn half_up(num: i64, den: i64, scale: i64) -> i64 {
    if den == 0 {
        0
    } else {
        (2 * scale * num + den).div_euclid(2 * den)
    }
}

fn one(conn: &Connection, sql: &str, cid: i64) -> i64 {
    conn.query_row(sql, params![cid], |r| r.get(0)).unwrap_or(0)
}

/// `book_figures`: one book's figures; None when it is not imported.
pub fn book_figures(conn: &Connection, key: &str, lang: &str) -> Option<Figures> {
    let (cid, name): (i64, String) = conn
        .query_row(
            "SELECT id, name FROM collections WHERE key = ?",
            params![key],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()
        .ok()
        .flatten()?;
    let hadith = one(
        conn,
        "SELECT count(*) FROM hadiths WHERE collection_id = ?",
        cid,
    );
    let (chains, links, known, reaches): (i64, i64, i64, i64) = conn
        .query_row(
            "SELECT count(DISTINCT i.id), count(l.position), count(l.person_id),
                    count(DISTINCT CASE WHEN i.reaches_prophet = 1 THEN i.id END)
             FROM hadiths h JOIN isnads i ON i.hadith_id = h.id AND i.ordinal = 1
             JOIN isnad_links l ON l.isnad_id = i.id WHERE h.collection_id = ?",
            params![cid],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)),
        )
        .unwrap_or((0, 0, 0, 0));
    let narrators = one(
        conn,
        "SELECT count(DISTINCT l.person_id) FROM hadiths h JOIN isnads i ON i.hadith_id = h.id
         JOIN isnad_links l ON l.isnad_id = i.id WHERE h.collection_id = ? AND l.person_id IS NOT NULL",
        cid,
    );
    let graded = one(
        conn,
        "SELECT count(DISTINCT g.hadith_id) FROM grades g JOIN hadiths h ON h.id = g.hadith_id \
         WHERE h.collection_id = ?",
        cid,
    );
    Some(Figures {
        key: key.to_string(),
        title: crate::works::book_title(key, &name, lang),
        hadith,
        chains,
        links,
        identified: known,
        identified_tenths: half_up(known, links, 1000),
        mean_length_hundredths: half_up(links, chains, 100),
        reaches,
        reaches_tenths: half_up(reaches, chains, 1000),
        narrators,
        graded,
    })
}

fn counts(conn: &Connection, key: &str) -> HashMap<i64, i64> {
    conn.prepare(
        "SELECT l.person_id, count(*) FROM collections c JOIN hadiths h ON h.collection_id = c.id
         JOIN isnads i ON i.hadith_id = h.id JOIN isnad_links l ON l.isnad_id = i.id
         WHERE c.key = ? AND l.person_id IS NOT NULL GROUP BY l.person_id",
    )
    .and_then(|mut st| {
        st.query_map(params![key], |r| Ok((r.get(0)?, r.get(1)?)))?
            .collect::<Result<HashMap<i64, i64>, _>>()
    })
    .unwrap_or_default()
}

/// `compare`: two books and the narrators they share; None when either is not imported.
pub fn compare(conn: &Connection, a: &str, b: &str, top: usize, lang: &str) -> Option<Comparison> {
    let fa = book_figures(conn, a, lang)?;
    let fb = book_figures(conn, b, lang)?;
    let (ca, cb) = (counts(conn, a), counts(conn, b));
    let mut both: Vec<i64> = ca.keys().filter(|k| cb.contains_key(k)).copied().collect();
    let shared = both.len() as i64;
    both.sort_by_key(|pid| (-(ca[pid].min(cb[pid])), *pid));
    both.truncate(top);
    Some(Comparison {
        method: METHOD_ID.into(),
        books: vec![fa, fb],
        shared,
        only_a: ca.len() as i64 - shared,
        only_b: cb.len() as i64 - shared,
        top: both
            .into_iter()
            .map(|pid| Shared {
                id: pid,
                name: common_link::short_name(conn, pid),
                a: ca[&pid],
                b: cb[&pid],
            })
            .collect(),
    })
}

/// 54.2 from 542.
pub fn tenths(v: i64) -> String {
    format!("{}.{}", v.div_euclid(10), v.rem_euclid(10))
}

pub fn hundredths(v: i64) -> String {
    format!("{}.{:02}", v.div_euclid(100), v.rem_euclid(100))
}
