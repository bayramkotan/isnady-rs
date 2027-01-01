//! Each book's work in openislamicrepo (OIR), Kotan Tech's open catalog of Islamic works: its permanent ID
//! (oir-000023) and its page (<https://openislamicrepo.com/oir-000023>), as isnady 0.8.58's core/oir.py.
//!
//! data/oir.json: isnady's book keys matched on the Arabic title and the author's year of death against OIR's
//! catalog, the uncertain ones checked by hand; a book OIR does not have yet has none (0.8.58, Bayram 2026-12-27:
//! "tum kitaplari/datalari OIR ID ile beraber (hatta linki ile beraber) ver").

use serde_json::Value;
use std::sync::OnceLock;

static TABLE: OnceLock<Value> = OnceLock::new();

fn table() -> &'static Value {
    TABLE.get_or_init(|| {
        serde_json::from_str(include_str!("../data/oir.json")).unwrap_or(Value::Null)
    })
}

/// The OIR work ID of a book (its isnady key), if OIR has it.
pub fn of(key: &str) -> Option<&'static str> {
    let books = &table()["books"];
    [
        key.to_string(),
        key.replace('_', "-"),
        key.replace('-', "_"),
    ]
    .iter()
    .find_map(|k| books[k.as_str()].as_str())
}

/// The work's page on openislamicrepo.com.
pub fn url(id: &str) -> String {
    format!("https://openislamicrepo.com/{id}")
}

/// The work's record in the openislamicrepo repository on GitHub.
pub fn record(id: &str) -> String {
    let folder = id.get(4..7).unwrap_or("000");
    format!("https://github.com/openislamicrepo/openislamicrepo/blob/main/catalog/works/{folder}/{id}.json")
}

/// Every book of the table, with its OIR ID or none, in the order of their keys.
pub fn all() -> Vec<(String, Option<String>)> {
    table()["books"]
        .as_object()
        .map(|m| {
            m.iter()
                .map(|(k, v)| (k.clone(), v.as_str().map(String::from)))
                .collect()
        })
        .unwrap_or_default()
}

/// The version of OIR's catalog the table was matched against.
pub fn catalog_version() -> &'static str {
    table()["oir_version"].as_str().unwrap_or("")
}

#[cfg(test)]
mod tests {
    #[test]
    fn known_books() {
        assert_eq!(super::of("bukhari"), Some("oir-000023"));
        assert_eq!(super::of("taqrib"), Some("oir-000112"));
        assert_eq!(
            super::url("oir-000023"),
            "https://openislamicrepo.com/oir-000023"
        );
        assert!(super::record("oir-001502").contains("/works/001/oir-001502.json"));
        assert!(super::all().len() > 400);
    }
}
