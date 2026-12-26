//! The common link (ST7-L, 0.8.4), as the Python isnady's `core/common_link.py`: where the chains of one hadith's
//! narrations meet. The narrations are the hadith and those its takhrij finds with the same text; each first chain is
//! read from the top (the Companion or the Imam) down, as far as its narrators are identified.
//!
//!   common link (madar)   the narrator through whom every chain passes and below whom they part (two students or
//!                         more among them); above him the chains are one strand.
//!   partial common links  a narrator through whom two chains or more pass, with two students or more.

use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::collections::{HashMap, HashSet};

use crate::{narrators, py, takhrij};

pub const METHOD_ID: &str = "isnady-common-link-1";

#[derive(Debug, Clone, Serialize)]
pub struct Narration {
    pub hadith_id: i64,
    pub book: String,
    pub book_name: String,
    pub number: String,
    pub chain: Vec<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Node {
    pub id: i64,
    pub name: String,
    pub students: usize,
    pub chains: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct Named {
    pub id: i64,
    pub name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct Analysis {
    pub method: String,
    pub narrations: Vec<Narration>,
    pub chains: usize,
    pub common_link: Option<Node>,
    pub strand: Vec<Named>,
    pub partial: Vec<Node>,
}

/// `_path`: the identified narrators of a hadith's first chain, from the top down, as far as the first unidentified.
fn path(conn: &Connection, hadith_id: i64, kept: bool) -> Vec<i64> {
    // from the roads index when it is made (0.8.56; mobile 0.4.38): the same chain, one small read
    if kept {
        if let Some((_reaches, clean, links)) = crate::turuq::first_chain(conn, hadith_id) {
            if !clean {
                return vec![];
            }
            let mut out: Vec<i64> = vec![];
            for (pid, _) in links {
                let Some(pid) = pid else { break };
                if out.last() != Some(&pid) {
                    out.push(pid);
                }
            }
            return out;
        }
    }
    let rows: Vec<Option<i64>> = conn
        .prepare(
            "SELECT l.person_id FROM isnads i JOIN isnad_links l ON l.isnad_id = i.id
             WHERE i.hadith_id = ? AND i.ordinal = 1 AND i.problem IS NULL ORDER BY l.position DESC",
        )
        .and_then(|mut st| {
            st.query_map(params![hadith_id], |r| r.get(0))?
                .collect::<Result<Vec<_>, _>>()
        })
        .unwrap_or_default();
    let mut out: Vec<i64> = vec![];
    for pid in rows {
        let Some(pid) = pid else {
            break;
        };
        if out.last() != Some(&pid) {
            out.push(pid);
        }
    }
    out
}

/// `_name`: his name as the entry begins it, at most five words, not ending on "b." or "Abu".
pub fn short_name(conn: &Connection, person_id: i64) -> String {
    let row: Option<Option<String>> = conn
        .query_row(
            "SELECT name_ar FROM persons WHERE id = ?",
            params![person_id],
            |r| r.get(0),
        )
        .optional()
        .ok()
        .flatten();
    let Some(raw) = row else {
        return String::new();
    };
    let shown = narrators::display_name(raw.as_deref().unwrap_or(""));
    let mut words: Vec<&str> = py::words(&shown).into_iter().take(5).collect();
    while words
        .last()
        .is_some_and(|w| ["بن", "بنت", "ابن", "أبو", "أبي", "أم"].contains(w))
    {
        words.pop();
    }
    words.join(" ")
}

/// `analyse`: the narrations of one hadith, its common link, the strand above him and the partial common links.
pub fn analyse(conn: &Connection, hadith_id: i64, lang: &str) -> Analysis {
    let others: Vec<takhrij::Related> = takhrij::related(conn, hadith_id, lang)
        .into_iter()
        .filter(|r| r.kind == "same")
        .collect();
    let here: Option<(String, String, String)> = conn
        .query_row(
            "SELECT c.key, c.name, h.number FROM hadiths h JOIN collections c ON c.id = h.collection_id \
             WHERE h.id = ?",
            params![hadith_id],
            |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
        )
        .optional()
        .ok()
        .flatten();
    let mut narrations: Vec<Narration> = vec![];
    if let Some((key, cname, number)) = here {
        narrations.push(Narration {
            hadith_id,
            book_name: crate::works::book_title(&key, &cname, lang),
            book: key,
            number,
            chain: vec![],
        });
    }
    for r in others {
        narrations.push(Narration {
            hadith_id: r.hadith_id,
            book: r.book,
            book_name: r.book_name,
            number: r.number,
            chain: vec![],
        });
    }
    let mut paths: Vec<Vec<i64>> = vec![];
    let kept = crate::turuq::index_ready(conn);
    for n in narrations.iter_mut() {
        n.chain = path(conn, n.hadith_id, kept);
        if n.chain.len() >= 2 {
            paths.push(n.chain.clone());
        }
    }
    let mut out = Analysis {
        method: METHOD_ID.to_string(),
        narrations,
        chains: paths.len(),
        common_link: None,
        strand: vec![],
        partial: vec![],
    };
    if paths.len() < 2 {
        return out;
    }
    let mut through: HashMap<i64, usize> = HashMap::new();
    let mut students: HashMap<i64, HashSet<i64>> = HashMap::new();
    for p in &paths {
        for (i, pid) in p.iter().enumerate() {
            *through.entry(*pid).or_insert(0) += 1;
            if i + 1 < p.len() {
                students.entry(*pid).or_default().insert(p[i + 1]);
            }
        }
    }
    let n_students = |pid: i64| students.get(&pid).map(|s| s.len()).unwrap_or(0);
    let in_all: Vec<i64> = paths[0]
        .iter()
        .copied()
        .filter(|pid| through.get(pid) == Some(&paths.len()))
        .collect();
    let mut common: Option<i64> = None;
    if let Some(&last) = in_all.last() {
        // the lowest of those every chain passes through: where they part
        if n_students(last) >= 2 {
            common = Some(last);
        }
    }
    if let Some(c) = common {
        out.common_link = Some(Node {
            id: c,
            name: short_name(conn, c),
            students: n_students(c),
            chains: through[&c],
        });
        out.strand = in_all[..in_all.len() - 1]
            .iter()
            .map(|pid| Named {
                id: *pid,
                name: short_name(conn, *pid),
            })
            .collect();
    }
    let mut seen: Vec<i64> = vec![];
    for p in &paths {
        for pid in p {
            if Some(*pid) != common
                && !seen.contains(pid)
                && through[pid] >= 2
                && n_students(*pid) >= 2
            {
                seen.push(*pid);
            }
        }
    }
    // stable, as Python's sort: the most chains first, then the most students
    seen.sort_by(|a, b| {
        through[b]
            .cmp(&through[a])
            .then(n_students(*b).cmp(&n_students(*a)))
    });
    out.partial = seen
        .iter()
        .map(|pid| Node {
            id: *pid,
            name: short_name(conn, *pid),
            students: n_students(*pid),
            chains: through[pid],
        })
        .collect();
    out
}

#[derive(Debug, Clone, Serialize)]
pub struct Often {
    pub id: i64,
    pub name: String,
    pub hadith: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct BookSummary {
    pub method: String,
    pub book: String,
    pub with_other: usize,
    pub with_chains: usize,
    pub common_link: usize,
    pub top: Vec<Often>,
}

/// `book_summary` (0.8.6): the common link over a whole book — of its hadith with another narration of the same
/// text, how many have two chains or more read and identified at their top, how many of those a common link, and the
/// narrators most often the common link.
pub fn book_summary(conn: &Connection, book: &str, top: usize) -> BookSummary {
    let rows: Vec<i64> = conn
        .prepare(
            "SELECT h.id FROM hadiths h JOIN collections c ON c.id = h.collection_id
             WHERE c.key = ? AND EXISTS (SELECT 1 FROM hadith_relations r WHERE r.kind = 'same'
                                         AND (r.hadith_a = h.id OR r.hadith_b = h.id))
             ORDER BY h.number_sort, h.id",
        )
        .and_then(|mut st| {
            st.query_map(params![book], |r| r.get(0))?
                .collect::<Result<Vec<_>, _>>()
        })
        .unwrap_or_default();
    let (mut with_chains, mut found) = (0usize, 0usize);
    let mut by: HashMap<i64, usize> = HashMap::new();
    for hid in &rows {
        let a = analyse(conn, *hid, "en");
        if a.chains < 2 {
            continue;
        }
        with_chains += 1;
        if let Some(cl) = a.common_link {
            found += 1;
            *by.entry(cl.id).or_insert(0) += 1;
        }
    }
    let mut best: Vec<(i64, usize)> = by.into_iter().collect();
    best.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    best.truncate(top);
    BookSummary {
        method: METHOD_ID.to_string(),
        book: book.to_string(),
        with_other: rows.len(),
        with_chains,
        common_link: found,
        top: best
            .into_iter()
            .map(|(id, n)| Often {
                id,
                name: short_name(conn, id),
                hadith: n,
            })
            .collect(),
    }
}
