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
    let entries = kattani();
    if entries.is_empty() || hadith_ids.is_empty() {
        return None;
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
        let mut path: Vec<i64> = vec![];
        for pid in links {
            let Some(pid) = pid else { break };
            if path.last() != Some(&pid) {
                path.push(pid);
            }
        }
        if !path.is_empty() {
            out.push(path);
        }
    }
    out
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
    let mut all: Vec<Vec<i64>> = vec![];
    for h in &narrations {
        all.extend(paths(conn, *h));
    }
    let mut out = Roads {
        method: METHOD_ID.into(),
        narrations: narrations.len(),
        takhrij: built(conn),
        chains: all.len(),
        mutawatir: mutawatir(conn, &narrations),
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
        if fewest.as_ref().map_or(true, |(_, w)| who.len() < w.len()) {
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
