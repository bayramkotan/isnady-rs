//! isnady ID: one name for each hadith that never changes (isnady's core/ids.py, 0.8.41).
//!
//! Bayram, 2026-12-20: "kitaplara isnady ID vermemiz lazım. Yani DOI gibi bir şey" — "lütfen literatürü bozmayalım"
//! — "Bu isnady ID çok evrensel bir şey olmalı. Sonradan bir kitap eklediğimizde diğerlerini bozmayacak". The book's
//! code and the hadith's number in the edition the literature cites it by (`MUS.1196.2`, `BUK.1`, `TBK.10.10000`,
//! `MUS.M.5`, `MUS.D128` when that number is not known); given in isnady-data's ids/ and put into the ready database
//! and every pack (`hadith_refs`, scheme `isnady`). Here: a hadith's ID, the hadith an ID names, and its address.

use std::sync::OnceLock;

use regex::Regex;
use rusqlite::{Connection, OptionalExtension};

pub const URL: &str = "https://isnady.net/h/";

fn id_re() -> &'static Regex {
    static R: OnceLock<Regex> = OnceLock::new();
    R.get_or_init(|| {
        Regex::new(
            r"^(?:[A-Z][A-Z0-9]{1,4}(?:\.[A-Z]?[0-9]+)+|[A-Z][A-Z0-9]{1,4}\.M(?:\.[0-9]+)+)$",
        )
        .expect("id")
    })
}

fn spaced_re() -> &'static Regex {
    static R: OnceLock<Regex> = OnceLock::new();
    R.get_or_init(|| Regex::new(r"^([A-Za-z][A-Za-z0-9]{1,4})\s+([0-9DMdm])").expect("spaced"))
}

/// An ID as it is kept: capitals, no spaces; "MUS 1196.2" read as "MUS.1196.2".
pub fn norm(text: &str) -> String {
    let t = spaced_re().replace(text.trim(), "$1.$2");
    t.chars()
        .filter(|c| !c.is_whitespace())
        .collect::<String>()
        .to_uppercase()
}

/// A hadith's isnady ID ("" when the database has none for it).
pub fn of(conn: &Connection, hadith_id: i64) -> String {
    conn.query_row(
        "SELECT value FROM hadith_refs WHERE hadith_id = ? AND scheme = 'isnady'",
        [hadith_id],
        |r| r.get::<_, String>(0),
    )
    .optional()
    .ok()
    .flatten()
    .unwrap_or_default()
}

/// The hadith an isnady ID names (in any case), or None: not an ID, or not in this database.
pub fn find(conn: &Connection, text: &str) -> Option<i64> {
    let t = norm(text);
    if !id_re().is_match(&t) {
        return None;
    }
    conn.query_row(
        "SELECT hadith_id FROM hadith_refs WHERE scheme = 'isnady' AND value = ?",
        [&t],
        |r| r.get::<_, i64>(0),
    )
    .optional()
    .ok()
    .flatten()
}

/// Where an ID opens on the web: isnady.net/h/MUS.1196.2.
pub fn url(isnady_id: &str) -> String {
    format!("{URL}{isnady_id}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ids_are_read_as_typed() {
        assert_eq!(norm(" mus 1196.2 "), "MUS.1196.2");
        assert_eq!(norm("buk.1"), "BUK.1");
        assert!(
            id_re().is_match("MUS.M.5")
                && id_re().is_match("TBK.10.10000")
                && id_re().is_match("MUS.D128")
        );
        assert!(!id_re().is_match("NAMAZ") && !id_re().is_match("MUS."));
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE hadith_refs (hadith_id INTEGER, scheme TEXT, value TEXT);
             INSERT INTO hadith_refs VALUES (7, 'isnady', 'MUS.1196.2');",
        )
        .unwrap();
        assert_eq!(find(&conn, "mus 1196.2"), Some(7));
        assert_eq!(find(&conn, "BUK.1"), None);
        assert_eq!(of(&conn, 7), "MUS.1196.2");
        assert_eq!(url("BUK.1"), "https://isnady.net/h/BUK.1");
    }
}
