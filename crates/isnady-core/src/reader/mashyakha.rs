//! The compiler's roads (Mashyakha), as the Python isnady's `core/isnad.py` reads them (isnady-isnad-17): al-Saduq
//! gives in al-Faqih only the man he took a hadith from ("وروى حريز عن أبي عبد الله"); at the end of the book, in his
//! Mashyakha, he gives his own road to each of them ("وما كان فيه عن حريز بن عبد الله فقد رويته عن أبي … عن حريز").
//! Those roads are his words, so the chain of such a hadith is drawn whole: his road (the first he gives) and then the
//! hadith's own links, the man named in both once. The book's text is not changed; the first link of the road is
//! marked "rawaytuhu" (رويته عن).

use rusqlite::{params, Connection, OptionalExtension};

use super::pyre::{split, Ps};
use super::*;

/// The books with a Mashyakha (`MASHYAKHA_BOOKS`).
pub const MASHYAKHA_BOOKS: [&str; 1] = ["faqih"];
/// The term of the first link of a road (`ROAD_TERM`).
pub const ROAD_TERM: &str = "rawaytuhu";

fn trim(text: &str) -> String {
    p("_MASH_TRIM_RE").sub(text, "")
}

/// `mashyakha_roads`: [(the man, normalised; the narrators from the compiler down to him, him left out)], in the order
/// of the Mashyakha, the first road given for each man.
pub fn mashyakha_roads(text: &str) -> Vec<(String, Vec<String>)> {
    let t = Ps::new(text);
    let starts = p("_MASH_STMT_RE").finditer_in(&t, 0, t.len());
    let mut out: Vec<(String, Vec<String>)> = vec![];
    let mut last: Vec<String> = vec![];
    for (i, m) in starts.iter().enumerate() {
        let end = if i + 1 < starts.len() {
            starts[i + 1].start()
        } else {
            t.len()
        };
        let body = t.sl(m.end(), end).to_string();
        let b = Ps::new(&body);
        let said = p("_MASH_SAID_RE").search_at(&b, 0);
        let mut same = said
            .as_ref()
            .is_some_and(|s| p("_MASH_SAME_RE").match_at(&b, s.end()).is_some());
        let subject = match &said {
            None => {
                // "وكذلك ما كان فيه عن حماد بن عيسى." after "… بهذا الإسناد": the same road
                if !(!last.is_empty() && m.group0().contains("كذلك")) {
                    continue;
                }
                same = true;
                trim(&p("_MASH_BLESS_RE").sub(&body, " "))
            }
            Some(s) => trim(&p("_MASH_BLESS_RE").sub(b.sl(0, s.start()), " ")),
        };
        // a man, not a matter ("جاء نفر من اليهود …") nor his words on one matter ("حريز بن عبد الله في الزكاة")
        if subject.is_empty()
            || split(&subject).len() > 8
            || p("_MASH_MATTER_RE").search(&subject).is_some()
        {
            continue;
        }
        let names: Vec<String> = if same {
            last.clone()
        } else {
            let s = said.as_ref().expect("said");
            let rest_full = b.from(s.end()).to_string();
            let r = Ps::new(&rest_full);
            let cut = match p("_MASH_END_RE").search_at(&r, 0) {
                Some(e) => r.sl(0, e.start()).to_string(),
                None => rest_full.clone(),
            };
            let rest = p("_MASH_BLESS_RE").sub(&cut, " ");
            if p("_MASH_ROAD_START_RE").match_(&rest).is_none() {
                last = vec![];
                continue;
            }
            let mut names = vec![];
            for part in p("_MASH_LINK_RE").split(&rest) {
                let part = trim(&p("_MASH_ALL_RE").sub(&trim(&part), ""));
                if !part.is_empty() {
                    let no_comma = p("_MASH_NAME_COMMA_RE").sub(&part, "");
                    let first = p("_MASH_AND_RE")
                        .split(&no_comma)
                        .into_iter()
                        .next()
                        .unwrap_or_default();
                    names.push(trim(&p("_MASH_SPACES_RE").sub(&first, " ")));
                }
            }
            last = names.clone();
            names
        };
        let Some(at) = (0..names.len())
            .rev()
            .find(|&k| road_name_is(&names[k], &subject))
        else {
            continue;
        };
        if at == 0 {
            continue;
        }
        let key = normalize(&subject);
        if !out.iter().any(|(k, _)| *k == key) {
            out.push((key, names[..at].to_vec()));
        }
    }
    out
}

fn road_words(name: &str) -> Vec<String> {
    let n = normalize(&p("_MASH_BLESS_RE").sub(name, " "))
        .replace('،', " ")
        .replace(',', " ");
    split(&n)
        .into_iter()
        .map(|w| {
            if w == "ابي" || w == "ابا" {
                "ابو".to_string()
            } else {
                w.to_string()
            }
        })
        .collect()
}

/// `_road_name_is`: one man — the same name, or the words of the shorter all in the longer in their order, both
/// beginning with the same word.
pub fn road_name_is(short: &str, full: &str) -> bool {
    let (a, b) = (road_words(short), road_words(full));
    if a.is_empty() || b.is_empty() {
        return false;
    }
    if a == b {
        return true;
    }
    let (a, b) = if b.len() < a.len() { (b, a) } else { (a, b) };
    if a[0] != b[0] {
        return false;
    }
    let mut it = b.iter();
    a.iter().all(|w| it.any(|x| x == w))
}

fn road_of<'a>(name: &str, roads: &'a [(String, Vec<String>)]) -> Option<&'a Vec<String>> {
    let hits: Vec<&(String, Vec<String>)> = roads
        .iter()
        .filter(|(k, _)| road_name_is(name, k))
        .collect();
    if hits.len() == 1 {
        Some(&hits[0].1)
    } else {
        None
    }
}

/// `_apply_mashyakha`: the compiler's road drawn at the head of each chain of a book with a Mashyakha; how many
/// chains were drawn whole.
pub fn apply_mashyakha(conn: &Connection) -> rusqlite::Result<i64> {
    let mut done = 0;
    for book in MASHYAKHA_BOOKS {
        let row: Option<(i64, Option<String>)> = conn
            .query_row(
                "SELECT h.id, t.text FROM hadiths h JOIN collections c ON c.id = h.collection_id
                 JOIN texts t ON t.hadith_id = h.id JOIN editions e ON e.id = t.edition_id
                 WHERE c.key = ? AND e.language = 'Arabic' AND t.text LIKE '%ما كان في هذا الكتاب عن%'
                 ORDER BY h.number_sort, h.id LIMIT 1",
                [book],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?;
        let Some((mash_id, text)) = row else {
            continue;
        };
        let roads = mashyakha_roads(text.as_deref().unwrap_or(""));
        if roads.is_empty() {
            continue;
        }
        let chains: Vec<i64> = {
            let mut st = conn.prepare(
                "SELECT i.id FROM isnads i JOIN hadiths h ON h.id = i.hadith_id JOIN collections c ON c.id = h.collection_id
                 WHERE c.key = ? AND i.ordinal = 1 AND i.derived_by IS NOT NULL AND h.id != ?
                 ORDER BY h.number_sort, h.id",
            )?;
            let rows = st.query_map(params![book, mash_id], |r| r.get(0))?;
            rows.collect::<Result<_, _>>()?
        };
        let mut get = conn.prepare(
            "SELECT raw_name, transmission FROM isnad_links WHERE isnad_id = ? ORDER BY position",
        )?;
        let mut ins = conn.prepare(
            "INSERT INTO isnad_links (isnad_id, position, raw_name, transmission) VALUES (?, ?, ?, ?)",
        )?;
        for isnad_id in chains {
            let links: Vec<(String, Option<String>)> = get
                .query_map([isnad_id], |r| Ok((r.get(0)?, r.get(1)?)))?
                .collect::<Result<_, _>>()?;
            if links.is_empty() || links[0].1.as_deref() == Some(ROAD_TERM) {
                continue;
            }
            let Some(road) = road_of(&links[0].0, &roads) else {
                continue;
            };
            if road.is_empty() {
                continue;
            }
            let mut drawn: Vec<(Option<String>, String)> = road
                .iter()
                .enumerate()
                .map(|(k, n)| {
                    (
                        Some(if k == 0 { ROAD_TERM } else { "'an" }.to_string()),
                        n.clone(),
                    )
                })
                .collect();
            drawn.push((Some("'an".to_string()), links[0].0.clone()));
            drawn.extend(links[1..].iter().map(|(n, t)| (t.clone(), n.clone())));
            conn.execute("DELETE FROM isnad_links WHERE isnad_id = ?", [isnad_id])?;
            for (k, (t, n)) in drawn.iter().enumerate() {
                ins.execute(params![isnad_id, k as i64 + 1, n, t])?;
            }
            done += 1;
        }
    }
    Ok(done)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roads_of_the_faqih() {
        let text = "بسم الله الرحمن الرحيم يقول محمد بن علي:\nكل ما كان في هذا الكتاب عن عمار بن موسى الساباطي فقد رويته عن أبي، ومحمد بن الحسن بن أحمد بن الوليد رضي الله عنهما عن سعيد بن عبد الله، عن مصدق بن صدقة، عن عمار بن موسى الساباطي.\nوما كان فيه عن زرارة بن أعين فقد رويته عن أبي رضي الله عنه عن عبد الله ابن جعفر الحميري، عن محمد بن عيسى بن عبيد، والحسن بن ظريف كلهم عن حماد بن عيسى عن حريز بن عبد الله عن زرارة بن أعين.\nوكذلك ما كان فيه عن حريز بن عبد الله فقد رويته بهذا الاسناد، وكذلك ما كان فيه عن حماد بن عيسى.\n";
        let r = mashyakha_roads(text);
        let get = |k: &str| {
            r.iter()
                .find(|(n, _)| n == &normalize(k))
                .map(|x| x.1.clone())
        };
        assert_eq!(
            get("عمار بن موسى الساباطي").unwrap(),
            vec!["أبي", "سعيد بن عبد الله", "مصدق بن صدقة"]
        );
        assert_eq!(
            get("حماد بن عيسى").unwrap(),
            vec!["أبي", "عبد الله ابن جعفر الحميري", "محمد بن عيسى بن عبيد"]
        );
        assert!(road_name_is("عمار الساباطي", "عمار بن موسى الساباطي"));
        assert!(!road_name_is("ابن أبي عمير", "محمد بن أبي عمير"));
    }
}
