//! The library's own numbers (0.8.25: "Her yerde sayılar eşit olacak. Kaynaklarımız sabit"), as the Python isnady's
//! core.library: the hadith, books and narrators of the ready database of isnady-data, counted once by the Python
//! isnady's tools/library_counts.py into data/library.json (tools/gen_tables.py). isnady, isnady-rs and isnady mobile
//! show them on their home and in the status line, with how many of the books are on this computer.
//!
//! A hadith is one of its book's own text: it has a text in the book's Arabic edition (any text for a book with no
//! Arabic edition); a translation's numbers of its own (a hadith split in two, a number the Arabic edition does not
//! have) are not the book's hadith. ORIGINAL_TEXT is that rule for what is counted in the database.

use serde_json::Value;
use std::sync::OnceLock;

/// A hadith (aliased h) of its book's own text.
pub const ORIGINAL_TEXT: &str = "EXISTS (SELECT 1 FROM texts t JOIN editions e ON e.id = t.edition_id \
     WHERE t.hadith_id = h.id AND (e.language IN ('Arabic', 'ara', 'ar') OR NOT EXISTS (SELECT 1 FROM editions a \
     WHERE a.collection_id = h.collection_id AND a.language IN ('Arabic', 'ara', 'ar'))))";

const DATA: &str = include_str!("../data/library.json");

/// {"date", "books", "hadith", "narrators", "traditions": {tradition: {"books", "hadith"}}, "per_book": {key: n}}
pub fn numbers() -> &'static Value {
    static PARSED: OnceLock<Value> = OnceLock::new();
    PARSED.get_or_init(|| serde_json::from_str(DATA).unwrap_or(Value::Null))
}

/// How many of the library's books are among these book keys.
pub fn installed<'a>(keys: impl IntoIterator<Item = &'a str>) -> i64 {
    let per = &numbers()["per_book"];
    let mut seen = std::collections::HashSet::new();
    keys.into_iter()
        .filter(|k| per.get(*k).is_some() && seen.insert(k.to_string()))
        .count() as i64
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_library_adds_up() {
        let n = super::numbers();
        let per: i64 = n["per_book"]
            .as_object()
            .unwrap()
            .values()
            .map(|v| v.as_i64().unwrap())
            .sum();
        assert_eq!(per, n["hadith"].as_i64().unwrap());
        assert_eq!(
            n["per_book"].as_object().unwrap().len() as i64,
            n["books"].as_i64().unwrap()
        );
        assert_eq!(super::installed(["bukhari", "bukhari", "nothing"]), 1);
    }
}
