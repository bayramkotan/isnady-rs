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
pub const MASHYAKHA_BOOKS: [&str; 3] = ["faqih", "tahdhib", "istibsar"];
/// The term of the first link of a road (`ROAD_TERM`).
pub const ROAD_TERM: &str = "rawaytuhu";

fn trim(text: &str) -> String {
    p("_MASH_TRIM_RE").sub(text, "")
}

/// `mashyakha_roads`: [(the man, normalised; the narrators from the compiler down to him, him left out)], in the order
/// of the Mashyakha, the first road given for each man; "فقد رويته بهذه الأسانيد عن محمد بن يعقوب عن فلان" is the road
/// to the first man named and then the men named.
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
        if m.group0().contains("جملة") {
            continue; // "ومن جملة ما ذكرته عن فلان ما رويته …": a road to some of his hadith, not to which
        }
        let body = t.sl(m.end(), end).to_string();
        let b = Ps::new(&body);
        let said = p("_MASH_SAID_RE").search_at(&b, 0);
        let same = said
            .as_ref()
            .and_then(|s| p("_MASH_SAME_RE").match_at(&b, s.end()));
        let (subject, mut names) = match &said {
            None => {
                // "وكذلك ما كان فيه عن حماد بن عيسى." after "… بهذا الإسناد": the same road
                if !(!last.is_empty() && m.group0().contains("كذلك")) {
                    continue;
                }
                (trim(&p("_MASH_BLESS_RE").sub(&body, " ")), last.clone())
            }
            Some(s) => (
                trim(
                    &p("_MASH_TAKEN_RE")
                        .sub(&trim(&p("_MASH_BLESS_RE").sub(b.sl(0, s.start()), " ")), ""),
                ),
                vec![],
            ),
        };
        // a man, not a matter ("جاء نفر من اليهود …") nor his words on one matter ("حريز بن عبد الله في الزكاة")
        if subject.is_empty()
            || split(&subject).len() > 8
            || p("_MASH_MATTER_RE").search(&subject).is_some()
        {
            continue;
        }
        if let Some(s) = &said {
            let after = b
                .from(same.as_ref().map(|x| x.end()).unwrap_or(s.end()))
                .to_string();
            let mut own = one_road(&after, s.group0().contains("خبر"), &subject);
            if same.is_none()
                && !own.is_empty()
                && !own[1..].iter().any(|n| road_name_is(n, &subject))
            {
                // the first road does not name him: the next that does ("وأخبرني به أيضا فلان عن … عن الحسين بن
                // سعيد")
                let a = Ps::new(&after);
                let also = p("_MASH_ALSO_RE")
                    .finditer_in(&a, 0, a.len())
                    .iter()
                    .find_map(|x| {
                        let r = one_road(a.from(x.end()), true, &subject);
                        let k = (1..r.len()).find(|&k| road_name_is(&r[k], &subject))?;
                        Some(r[..k + 1].to_vec())
                    });
                if let Some(also) = also {
                    own = also;
                }
            }
            if same.is_some()
                && (own.is_empty() || last.iter().skip(1).any(|n| road_name_is(n, &subject)))
            {
                names = last.clone(); // "بهذا الإسناد": the road before
            } else if same.is_some() {
                // "بهذه الأسانيد عن محمد بن يعقوب عن …": the road to the first man named, then the men named
                let road = road_of(&own[0], &out, "").cloned();
                let at = last.iter().position(|n| road_name_is(n, &own[0]));
                if road.is_none() && at.is_none() {
                    continue;
                }
                let mut n = match (road, at) {
                    (Some(r), _) => r,
                    (None, Some(at)) => last[..at].to_vec(),
                    _ => vec![],
                };
                n.extend(own);
                last = n.clone();
                names = n;
            } else if !own.is_empty() {
                last = own.clone();
                names = own;
            } else {
                last = vec![];
                continue;
            }
        }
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

/// `_one_road`: one road of a Mashyakha, as far as its end ("." or the next road).
fn one_road(after: &str, akhbar: bool, subject: &str) -> Vec<String> {
    let a = Ps::new(after);
    let mut rest = match p("_MASH_END_RE").search_at(&a, 0) {
        Some(e) => a.sl(0, e.start()).to_string(),
        None => after.to_string(),
    };
    let r = Ps::new(&rest);
    if let Some(him) = p("_MASH_HIM_RE").search_at(&r, 0) {
        let before = r.sl(0, him.start()).to_string();
        let tail = p("_MASH_LINK_RE").split(&before).pop().unwrap_or_default();
        if split(&tail).len() <= 12 {
            rest = format!("{before} عن {subject}"); // "… عن سعد بن عبد الله عنه": from the man himself
        }
    }
    let mut rest = p("_MASH_BLESS_RE").sub(&rest, " ");
    if akhbar {
        rest = format!(" عن {rest}"); // "فقد أخبرني به فلان عن …"
    }
    if p("_MASH_ROAD_START_RE").match_(&rest).is_none() {
        return vec![];
    }
    road_names(&rest)
}

/// `_road_names`: the narrators of one road, "عن فلان عن فلان"; the first of two or three teachers at a link.
fn road_names(rest: &str) -> Vec<String> {
    let mut names = vec![];
    for part in p("_MASH_LINK_RE").split(rest) {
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
    names
}

fn road_words(name: &str) -> Vec<String> {
    let n = normalize(&p("_MASH_BLESS_RE").sub(name, " "))
        .replace('،', " ")
        .replace(',', " ");
    split(&n)
        .into_iter()
        .enumerate()
        .map(|(k, w)| {
            if w == "ابي" || w == "ابا" {
                "ابو".to_string()
            } else if w == "ابن" && k > 0 {
                "بن".to_string() // "محمد ابن يعقوب" is "محمد بن يعقوب"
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

/// `_road_of`: the road to the man a hadith begins with — only when one man of the Mashyakha is he; a road given for
/// one man from another ("وما ذكرته عن محمد بن إسماعيل عن الفضل بن شاذان") is the road of a chain that names both.
fn road_of<'a>(
    name: &str,
    roads: &'a [(String, Vec<String>)],
    second: &str,
) -> Option<&'a Vec<String>> {
    let n = normalize(name);
    if let Some((_, r)) = roads.iter().find(|(k, _)| *k == n) {
        return Some(r);
    }
    let hits: Vec<&(String, Vec<String>)> = roads
        .iter()
        .filter(|(k, _)| match k.split_once(" عن ") {
            Some((head, tail)) => road_name_is(name, head) && road_name_is(second, tail),
            None => road_name_is(name, k),
        })
        .collect();
    if hits.len() == 1 {
        Some(&hits[0].1)
    } else {
        None
    }
}

/// al-Tusi's three books, where "عنه" at the head of a chain is the man the hadith before began with (`FROM_HIM_BOOKS`).
pub const FROM_HIM_BOOKS: [&str; 3] = ["tahdhib", "istibsar", "ghayba-tusi"];
const FROM_HIM_HEADS: [&str; 2] = ["عنه", "وعنه"];

/// A group ("عدة من أصحابنا", "جماعة", "بعض …"): no one a "from him" could name.
fn is_group(name: &str) -> bool {
    let n = normalize(name);
    ["عده", "جماعه", "بعض"].iter().any(|w| {
        n.strip_prefix(w).is_some_and(|rest| {
            !rest
                .chars()
                .next()
                .is_some_and(|c| c.is_alphanumeric() || c == '_')
        })
    })
}

/// `_from_him`: "عنه" / "وعنه" at the head of a chain of al-Tusi's books named as the man the hadith before began
/// with, in the same chapter; how many were named.
pub fn from_him(conn: &Connection, collection_ids: &[i64]) -> rusqlite::Result<i64> {
    let mut done = 0;
    for collection_id in collection_ids {
        let chains: Vec<(i64, Option<String>)> = {
            let mut st = conn.prepare(
                "SELECT i.id, h.section_number FROM hadiths h JOIN isnads i ON i.hadith_id = h.id
                 WHERE h.collection_id = ? AND i.ordinal = 1 ORDER BY h.number_sort, h.id",
            )?;
            let rows = st.query_map([collection_id], |r| {
                Ok((
                    r.get(0)?,
                    r.get::<_, Option<rusqlite::types::Value>>(1)?
                        .map(|v| match v {
                            rusqlite::types::Value::Integer(i) => i.to_string(),
                            rusqlite::types::Value::Real(f) => f.to_string(),
                            rusqlite::types::Value::Text(t) => t,
                            _ => String::new(),
                        }),
                ))
            })?;
            rows.collect::<Result<_, _>>()?
        };
        let mut first = conn.prepare(
            "SELECT position, raw_name, transmission FROM isnad_links WHERE isnad_id = ? ORDER BY position LIMIT 1",
        )?;
        let mut set = conn
            .prepare("UPDATE isnad_links SET raw_name = ? WHERE isnad_id = ? AND position = ?")?;
        let mut head: Option<(String, Option<String>)> = None;
        for (isnad_id, section) in chains {
            let row: Option<(i64, String, Option<String>)> = first
                .query_row([isnad_id], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))
                .optional()?;
            let Some((position, name, term)) = row else {
                continue;
            };
            if term.as_deref() == Some(ROAD_TERM) {
                head = None;
                continue;
            }
            if FROM_HIM_HEADS.contains(&name.as_str()) {
                match &head {
                    Some((man, chapter)) if *chapter == section => {
                        set.execute(params![man, isnad_id, position])?;
                        done += 1;
                    }
                    _ => head = None,
                }
                continue;
            }
            head = if is_group(&name) {
                None
            } else {
                Some((name, section))
            };
        }
    }
    Ok(done)
}

/// al-Kafi, where "عنه" at the head of a chain is named only where the road is the same (isnady-isnad-22).
pub const SAME_ROAD_BOOKS: [&str; 1] = ["kafi"];

/// `_from_him_same_road`: "عنه عن X" after a chain whose second man is X as written there is the man that chain
/// began with; how many were named.
pub fn from_him_same_road(conn: &Connection, collection_ids: &[i64]) -> rusqlite::Result<i64> {
    let mut done = 0;
    for collection_id in collection_ids {
        let chains: Vec<(i64, Option<String>)> = {
            let mut st = conn.prepare(
                "SELECT i.id, h.section_number FROM hadiths h JOIN isnads i ON i.hadith_id = h.id
                 WHERE h.collection_id = ? AND i.ordinal = 1 ORDER BY h.number_sort, h.id",
            )?;
            let rows = st.query_map([collection_id], |r| {
                Ok((
                    r.get(0)?,
                    r.get::<_, Option<rusqlite::types::Value>>(1)?
                        .map(|v| match v {
                            rusqlite::types::Value::Integer(i) => i.to_string(),
                            rusqlite::types::Value::Real(f) => f.to_string(),
                            rusqlite::types::Value::Text(t) => t,
                            _ => String::new(),
                        }),
                ))
            })?;
            rows.collect::<Result<_, _>>()?
        };
        let mut two_st = conn.prepare(
            "SELECT position, raw_name FROM isnad_links WHERE isnad_id = ? ORDER BY position LIMIT 2",
        )?;
        let mut set = conn
            .prepare("UPDATE isnad_links SET raw_name = ? WHERE isnad_id = ? AND position = ?")?;
        // (first man, second man, chapter) of the chain before
        let mut before: Option<(String, String, Option<String>)> = None;
        for (isnad_id, section) in chains {
            let two: Vec<(i64, String)> = two_st
                .query_map([isnad_id], |r| Ok((r.get(0)?, r.get(1)?)))?
                .collect::<Result<_, _>>()?;
            if two.is_empty() {
                continue;
            }
            if FROM_HIM_HEADS.contains(&two[0].1.as_str()) {
                if let Some((man, second, chapter)) = &before {
                    if *chapter == section
                        && two.len() == 2
                        && norm_name(&two[1].1) == norm_name(second)
                    {
                        set.execute(params![man, isnad_id, two[0].0])?;
                        done += 1;
                    }
                }
                before = None;
                continue;
            }
            before = if is_group(&two[0].1) || two.len() < 2 {
                None
            } else {
                Some((two[0].1.clone(), two[1].1.clone(), section))
            };
        }
    }
    Ok(done)
}

/// `_apply_mashyakha`: the compiler's road drawn at the head of each chain of a book with a Mashyakha; how many
/// chains were drawn whole.
pub fn apply_mashyakha(conn: &Connection) -> rusqlite::Result<i64> {
    let mut done = 0;
    for book in MASHYAKHA_BOOKS {
        // al-Tusi's Mashyakha of al-Tahdhib and al-Istibsar: his words from the printed edition (the books in
        // isnady-data are their hadith alone; the Python isnady's assets/sources/mashyakha.json)
        let printed = tables().mashyakha_texts.get(book).cloned();
        let row: Option<(i64, Option<String>)> = if printed.is_some() {
            Some((0, printed))
        } else {
            conn.query_row(
                "SELECT h.id, t.text FROM hadiths h JOIN collections c ON c.id = h.collection_id
                 JOIN texts t ON t.hadith_id = h.id JOIN editions e ON e.id = t.edition_id
                 WHERE c.key = ? AND e.language = 'Arabic' AND t.text LIKE '%ما كان في هذا الكتاب عن%'
                 ORDER BY h.number_sort, h.id LIMIT 1",
                [book],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()?
        };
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
            let second = links.get(1).map(|l| l.0.as_str()).unwrap_or("");
            let Some(road) = road_of(&links[0].0, &roads, second) else {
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
        assert!(road_name_is("محمد ابن يعقوب", "محمد بن يعقوب"));
        assert!(!road_name_is("ابن أبي عمير", "محمد بن أبي عمير"));
    }

    #[test]
    fn roads_of_al_tusi() {
        let text = "فما ذكرته عن محمد بن يعقوب الكليني رحمه الله فقد أخبرنا به الشيخ المفيد أبو عبد الله محمد بن محمد بن النعمان عن أبي القاسم جعفر بن محمد بن قولويه عن محمد بن يعقوب ، وأخبرنا به أيضا الحسين بن عبيد الله عن أبي غالب الزراري عن محمد بن يعقوب. وما ذكرته عن علي بن إبراهيم بن هاشم فقد رويته بهذه الأسانيد عن محمد بن يعقوب عن علي بن إبراهيم. ومن جملة ما ذكرته عن أحمد بن محمد بن عيسى ما رويته بهذه الأسانيد عن محمد بن يعقوب عن عدة من أصحابنا عن أحمد بن محمد بن عيسى. وما ذكرته عن الحسين بن سعيد فقد أخبرني به الشيخ أبو عبد الله عن أحمد بن محمد بن الحسن بن الوليد عن أبيه محمد بن الحسن بن الوليد ، وأخبرني أيضا أبو الحسين بن أبي جيد عن محمد بن الحسن بن الوليد عن الحسين بن الحسن بن أبان عن الحسين بن سعيد. وما ذكرته عن أبي جعفر محمد بن علي بن الحسين فقد اخبرني به الشيخ أبو عبد الله محمد بن محمد بن النعمان عنه ، ";
        let r = mashyakha_roads(text);
        let get = |k: &str| {
            r.iter()
                .find(|(n, _)| n == &normalize(k))
                .map(|x| x.1.clone())
        };
        let kulayni = vec![
            "الشيخ المفيد أبو عبد الله محمد بن محمد بن النعمان",
            "أبي القاسم جعفر بن محمد بن قولويه",
        ];
        assert_eq!(get("محمد بن يعقوب الكليني").unwrap(), kulayni);
        let mut ali = kulayni.clone();
        ali.push("محمد بن يعقوب");
        assert_eq!(get("علي بن إبراهيم بن هاشم").unwrap(), ali);
        assert!(get("أحمد بن محمد بن عيسى").is_none());
        assert_eq!(
            get("الحسين بن سعيد").unwrap(),
            vec![
                "أبو الحسين بن أبي جيد",
                "محمد بن الحسن بن الوليد",
                "الحسين بن الحسن بن أبان"
            ]
        );
        assert_eq!(
            get("أبي جعفر محمد بن علي بن الحسين").unwrap(),
            vec!["الشيخ أبو عبد الله محمد بن محمد بن النعمان"]
        );
    }
}
