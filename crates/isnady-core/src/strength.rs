//! The strength of a hadith's roads (0.8.33), as the Python isnady's `core/strength.py`: how likely the words reached
//! the books from the Prophet ﷺ through at least one road of its isnad tree — a model of the chains, not a verdict.
//!
//! Each narrator has a reliability r with a range (lo, hi) from his critic's first verdict through the table RANKS
//! (an assumption, written out); a narrator without a verdict of his own, or not identified, stands as the identified
//! narrators of his book (empirical Bayes: their mean, the 10th percentile of their low ends, the 90th of their high
//! ends; UNKNOWN below PRIOR_MIN links). On the tree R(knot) = r · (1 − Π(1 − R(road below))), a book 1; a road with
//! fewer than MIN_MEN narrators read is cut short and its book stands as one unknown man (rank 9). R rises with every
//! r: all at the low end give the lowest R, all at the high end the highest — exact bounds, no sampling. Then the
//! trunk (the narrators all roads pass through), each road's weakest narrator and the sensitivity (each narrator at the
//! foot and at the top of his range, the others in the middle). Percentages: (x · 100 + 0.5).floor(), as in Python.

use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::collections::{BTreeMap, BTreeSet, HashMap};

use crate::isnad_tree;

pub const METHOD: &str = "isnady-strength-1";

type Rel = (f64, f64, f64);

/// Ibn Hajar's twelve ranks (Taqrib al-Tahdhib) → (reliability, low, high).
pub const RANKS: [(i64, Rel); 12] = [
    (1, (0.995, 0.99, 1.00)),
    (2, (0.99, 0.98, 0.997)),
    (3, (0.985, 0.97, 0.995)),
    (4, (0.96, 0.93, 0.98)),
    (5, (0.92, 0.86, 0.96)),
    (6, (0.85, 0.75, 0.92)),
    (7, (0.75, 0.60, 0.88)),
    (8, (0.60, 0.45, 0.75)),
    (9, (0.55, 0.30, 0.75)),
    (10, (0.30, 0.15, 0.45)),
    (11, (0.10, 0.03, 0.20)),
    (12, (0.02, 0.00, 0.05)),
];
/// The Imami categories: thiqa, praised, muwaththaq, weak.
pub const RANKS_SHIA: [(i64, Rel); 4] = [
    (1, (0.985, 0.97, 0.995)),
    (2, (0.95, 0.90, 0.98)),
    (3, (0.97, 0.94, 0.99)),
    (4, (0.60, 0.40, 0.75)),
];
pub const UNKNOWN: Rel = (0.75, 0.30, 0.99);
pub const PRIOR_MIN: i64 = 30;
const SURE: Rel = (1.0, 1.0, 1.0);
const MIN_MEN: usize = 2;
pub const UNCERTAIN: i64 = 40;
pub const DECISIVE: usize = 5;
pub const WORDS: [(i64, &str); 4] = [(90, "Strong"), (75, "Good"), (50, "Weak"), (0, "Very weak")];

fn gap() -> Rel {
    rank_value(None, 9).unwrap_or(UNKNOWN)
}

/// A share as a whole percentage, rounded half up.
pub fn pct(x: f64) -> i64 {
    (x * 100.0 + 0.5).floor() as i64
}

pub fn word(p: i64) -> &'static str {
    WORDS
        .iter()
        .find(|(limit, _)| p >= *limit)
        .map(|w| w.1)
        .unwrap_or("Very weak")
}

/// A narrator's colour step: 3 (≥ 0.90), 2 (≥ 0.75), 1 (≥ 0.40), 0.
pub fn level(r: f64) -> i64 {
    if r >= 0.90 {
        3
    } else if r >= 0.75 {
        2
    } else if r >= 0.40 {
        1
    } else {
        0
    }
}

fn rank_value(scheme: Option<&str>, rank: i64) -> Option<Rel> {
    let table: &[(i64, Rel)] = if scheme == Some("shia") {
        &RANKS_SHIA
    } else {
        &RANKS
    };
    table.iter().find(|(r, _)| *r == rank).map(|x| x.1)
}

/// (scheme, rank, phrase) of a narrator's first verdict.
pub fn verdict(conn: &Connection, person_id: i64) -> (Option<String>, Option<i64>, Option<String>) {
    conn.query_row(
        "SELECT rank_scheme, rank, phrase FROM verdicts WHERE person_id = ? ORDER BY id LIMIT 1",
        params![person_id],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
    )
    .optional()
    .ok()
    .flatten()
    .unwrap_or((None, None, None))
}

/// `prior`, kept while the database is unchanged (0.8.53, `cache::kept`): it reads every link of a book (30–70 ms for
/// Bukhari), and a hadith's roads run through a dozen books — the Roads pane spent nearly all its time here.
pub fn prior_kept(conn: &Connection, collection: &str) -> (f64, f64, f64, i64) {
    crate::cache::kept(conn, &format!("strength-prior:{collection}"), || {
        Ok(prior_on_disk(conn, collection))
    })
    .unwrap_or_else(|_| prior(conn, collection))
}

/// The books' priors kept beside the books too (0.8.54, `<data folder>/cache/rs-strength-priors.json`, with the
/// database's stamp; each figure as its bits, so it comes back to the digit): a new start does not read every link of
/// a book again.
fn prior_on_disk(conn: &Connection, collection: &str) -> (f64, f64, f64, i64) {
    let Ok(stamp) = crate::cache::stamp(conn) else {
        return prior(conn, collection);
    };
    let path = crate::paths::data_dir()
        .join("cache")
        .join("rs-strength-priors.json");
    let mut all: serde_json::Value = std::fs::read_to_string(&path)
        .ok()
        .and_then(|t| serde_json::from_str(&t).ok())
        .filter(|v: &serde_json::Value| v["stamp"].as_str() == Some(stamp.as_str()))
        .unwrap_or_else(|| serde_json::json!({"stamp": stamp, "books": {}}));
    if let Some(a) = all["books"][collection].as_array() {
        let f = |i: usize| a.get(i).and_then(|x| x.as_u64()).map(f64::from_bits);
        if let (Some(r), Some(lo), Some(hi), Some(n)) =
            (f(0), f(1), f(2), a.get(3).and_then(|x| x.as_i64()))
        {
            return (r, lo, hi, n);
        }
    }
    let v = prior(conn, collection);
    all["books"][collection] =
        serde_json::json!([v.0.to_bits(), v.1.to_bits(), v.2.to_bits(), v.3]);
    if std::fs::create_dir_all(path.parent().unwrap_or(&path)).is_ok() {
        let tmp = path.with_extension("json.tmp");
        if std::fs::write(&tmp, all.to_string()).is_ok() {
            let _ = std::fs::rename(&tmp, &path);
        }
    }
    v
}

/// (r, lo, hi, links) of a book's identified, ranked narrators (every link, the Companions left out).
pub fn prior(conn: &Connection, collection: &str) -> (f64, f64, f64, i64) {
    let rows: Vec<(Option<String>, Option<i64>, i64)> = conn
        .prepare(
            "SELECT v.rank_scheme, v.rank, COUNT(*) FROM isnad_links l JOIN isnads i ON i.id = l.isnad_id \
             JOIN hadiths h ON h.id = i.hadith_id JOIN collections c ON c.id = h.collection_id \
             JOIN verdicts v ON v.id = (SELECT MIN(id) FROM verdicts WHERE person_id = l.person_id) \
             WHERE c.key = ? AND l.person_id IS NOT NULL AND v.rank IS NOT NULL GROUP BY v.rank_scheme, v.rank",
        )
        .and_then(|mut st| {
            st.query_map(params![collection], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
                .collect::<Result<Vec<_>, _>>()
        })
        .unwrap_or_default();
    let ranked: Vec<(Rel, i64)> = rows
        .into_iter()
        .filter_map(|(scheme, rank, n)| {
            let rank = rank?;
            if scheme.as_deref() != Some("shia") && rank == 1 {
                return None;
            }
            rank_value(scheme.as_deref(), rank).map(|v| (v, n))
        })
        .collect();
    let total: i64 = ranked.iter().map(|(_, n)| n).sum();
    if total < PRIOR_MIN {
        return (UNKNOWN.0, UNKNOWN.1, UNKNOWN.2, total);
    }
    let at = |which: usize, share: f64| -> f64 {
        let mut values: Vec<(f64, i64)> = ranked
            .iter()
            .map(|(v, n)| (if which == 1 { v.1 } else { v.2 }, *n))
            .collect();
        values.sort_by(|a, b| {
            a.0.partial_cmp(&b.0)
                .unwrap_or(std::cmp::Ordering::Equal)
                .then(a.1.cmp(&b.1))
        });
        let mut seen = 0i64;
        for (x, n) in &values {
            seen += n;
            if seen as f64 >= share * total as f64 {
                return *x;
            }
        }
        values.last().map(|v| v.0).unwrap_or(0.0)
    };
    let mean = ranked.iter().map(|(v, n)| v.0 * *n as f64).sum::<f64>() / total as f64;
    (mean, at(1, 0.10), at(2, 0.90), total)
}

#[derive(Debug, Clone, Serialize)]
pub struct Node {
    pub id: i64,
    pub parent: i64,
    pub label: String,
    pub kind: String,
    pub chains: i64,
    pub depth: i64,
    pub x: i64,
    pub person: Option<i64>,
    pub hadith: Option<i64>,
    pub r: f64,
    pub lo: f64,
    pub hi: f64,
    pub scheme: Option<String>,
    pub rank: Option<i64>,
    pub phrase: Option<String>,
    pub known: bool,
    pub percent: i64,
    pub cut: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct Road {
    pub book: String,
    pub knots: Vec<i64>,
    pub r: f64,
    pub percent: i64,
    pub weakest: Option<i64>,
    pub cut: bool,
}

#[derive(Debug, Clone, Serialize)]
pub struct Swing {
    pub knot: i64,
    pub low: i64,
    pub high: i64,
    pub swing: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct Prior {
    pub r: i64,
    pub low: i64,
    pub high: i64,
    pub links: i64,
}

#[derive(Debug, Clone, Serialize, Default)]
pub struct Strength {
    pub method: String,
    pub reaches: bool,
    pub narrations: usize,
    pub percent: i64,
    pub low: i64,
    pub high: i64,
    pub word: String,
    pub uncertain: bool,
    pub trunk: Vec<i64>,
    pub ceiling: i64,
    pub roads: Vec<Road>,
    pub decisive: Vec<Swing>,
    pub unknown: usize,
    pub priors: BTreeMap<String, Prior>,
    pub nodes: Vec<Node>,
}

fn reach(kids: &HashMap<i64, Vec<i64>>, value: &HashMap<i64, f64>, n: i64) -> f64 {
    let Some(below) = kids.get(&n).filter(|b| !b.is_empty()) else {
        return value[&n];
    };
    let mut lost = 1.0;
    for c in below {
        lost *= 1.0 - reach(kids, value, *c);
    }
    value[&n] * (1.0 - lost)
}

/// Every knot's reach under `value`, each counted as `reach` counts it (0.8.54).
fn reach_all(
    kids: &HashMap<i64, Vec<i64>>,
    value: &HashMap<i64, f64>,
    n: i64,
    out: &mut HashMap<i64, f64>,
) -> f64 {
    let r = match kids.get(&n).filter(|b| !b.is_empty()) {
        None => value[&n],
        Some(below) => {
            let mut lost = 1.0;
            for c in below {
                lost *= 1.0 - reach_all(kids, value, *c, out);
            }
            value[&n] * (1.0 - lost)
        }
    };
    out.insert(n, r);
    r
}

/// The top's reach with one knot at another value: only the knots above it counted again, in the order and the way
/// `reach` counts them, so the figure is the one `reach` gives to the digit (0.8.54: the sensitivity counted the
/// whole tree again for every narrator, twice — a road of 270 knots 145,000 times).
fn reach_with(
    kids: &HashMap<i64, Vec<i64>>,
    value: &HashMap<i64, f64>,
    all: &HashMap<i64, f64>,
    parent: &HashMap<i64, i64>,
    root: i64,
    k: i64,
    v: f64,
) -> f64 {
    let mut cur = match kids.get(&k).filter(|b| !b.is_empty()) {
        None => v,
        Some(below) => {
            let mut lost = 1.0;
            for c in below {
                lost *= 1.0 - all[c];
            }
            v * (1.0 - lost)
        }
    };
    let mut n = k;
    while n != root {
        let p = parent[&n];
        let mut lost = 1.0;
        for c in &kids[&p] {
            lost *= 1.0 - if *c == n { cur } else { all[c] };
        }
        cur = value[&p] * (1.0 - lost);
        n = p;
    }
    cur
}

struct Info {
    rel: Rel,
    scheme: Option<String>,
    rank: Option<i64>,
    phrase: Option<String>,
    known: bool,
    gap: bool,
}

/// `analyse`: the strength of the roads of one hadith (reaches false: no road reaches the Prophet ﷺ).
pub fn analyse(conn: &Connection, hadith_id: i64, lang: &str) -> Strength {
    let tree = isnad_tree::build(conn, hadith_id, lang);
    let nodes = &tree.nodes;
    let mut out = Strength {
        method: METHOD.into(),
        narrations: tree.narrations,
        ..Default::default()
    };
    let Some(root) = nodes
        .iter()
        .find(|n| n.parent == -1 && n.kind == "prophet")
        .map(|n| n.id)
    else {
        return out;
    };
    let mut kids: HashMap<i64, Vec<i64>> = HashMap::new();
    for n in nodes {
        kids.entry(n.parent).or_default().push(n.id);
    }
    let mut inside: BTreeSet<i64> = BTreeSet::new();
    let mut stack = vec![root];
    while let Some(n) = stack.pop() {
        inside.insert(n);
        if let Some(k) = kids.get(&n) {
            stack.extend(k.iter().copied());
        }
    }
    let first_book = |mut n: i64| -> i64 {
        while let Some(k) = kids.get(&n).filter(|k| !k.is_empty()) {
            n = k[0];
        }
        n
    };
    let is_man = |k: i64| matches!(nodes[k as usize].kind.as_str(), "narrator" | "unread");
    let mut priors: BTreeMap<String, (f64, f64, f64, i64)> = BTreeMap::new();
    let mut info: HashMap<i64, Info> = HashMap::new();
    for n in nodes.iter().filter(|n| inside.contains(&n.id)) {
        if n.kind == "prophet" || n.kind == "book" {
            let (mut rel, mut cut) = (SURE, false);
            if n.kind == "book" {
                let (mut men, mut at) = (0usize, n.parent);
                while at != -1 {
                    men += usize::from(is_man(at));
                    at = nodes[at as usize].parent;
                }
                if men < MIN_MEN {
                    rel = gap();
                    cut = true;
                }
            }
            info.insert(
                n.id,
                Info {
                    rel,
                    scheme: None,
                    rank: None,
                    phrase: None,
                    known: true,
                    gap: cut,
                },
            );
            continue;
        }
        let hid = nodes[first_book(n.id) as usize].hadith;
        let key: String = hid
            .and_then(|h| {
                conn.query_row(
                    "SELECT c.key FROM hadiths h JOIN collections c ON c.id = h.collection_id WHERE h.id = ?",
                    params![h],
                    |r| r.get(0),
                )
                .optional()
                .ok()
                .flatten()
            })
            .unwrap_or_default();
        let book = *priors
            .entry(key.clone())
            .or_insert_with(|| prior_kept(conn, &key));
        let (scheme, rank, phrase) = match (n.kind.as_str(), n.person) {
            ("narrator", Some(p)) => verdict(conn, p),
            _ => (None, None, None),
        };
        let found = rank.and_then(|r| rank_value(scheme.as_deref(), r));
        let (rel, known) = match found {
            Some(v) => (v, true),
            None => ((book.0, book.1, book.2), false),
        };
        info.insert(
            n.id,
            Info {
                rel,
                scheme,
                rank,
                phrase,
                known,
                gap: false,
            },
        );
    }
    let mid: HashMap<i64, f64> = info.iter().map(|(k, v)| (*k, v.rel.0)).collect();
    let low: HashMap<i64, f64> = info.iter().map(|(k, v)| (*k, v.rel.1)).collect();
    let high: HashMap<i64, f64> = info.iter().map(|(k, v)| (*k, v.rel.2)).collect();
    let r = reach(&kids, &mid, root);
    let lo = reach(&kids, &low, root);
    let hi = reach(&kids, &high, root);
    let mut trunk = vec![];
    let mut at = root;
    while let Some(k) = kids.get(&at).filter(|k| k.len() == 1) {
        if nodes[k[0] as usize].kind == "book" {
            break;
        }
        at = k[0];
        trunk.push(at);
    }
    let mut ceiling = 1.0;
    for k in &trunk {
        ceiling *= mid[k];
    }
    let mut roads = vec![];
    for n in nodes
        .iter()
        .filter(|n| inside.contains(&n.id) && n.kind == "book")
    {
        let mut path = vec![];
        let mut at = n.parent;
        while at != -1 {
            path.push(at);
            at = nodes[at as usize].parent;
        }
        path.reverse();
        let men: Vec<i64> = path.into_iter().filter(|k| is_man(*k)).collect();
        let mut product = mid[&n.id];
        for k in &men {
            product *= mid[k];
        }
        let mut weakest: Option<i64> = None;
        for k in &men {
            if weakest.map_or(true, |w| mid[k] < mid[&w]) {
                weakest = Some(*k);
            }
        }
        roads.push(Road {
            book: n.label.clone(),
            knots: men,
            r: product,
            percent: pct(product),
            weakest,
            cut: info[&n.id].gap,
        });
    }
    let mut swings = vec![];
    let mut all = HashMap::new();
    reach_all(&kids, &mid, root, &mut all);
    let parent: HashMap<i64, i64> = kids
        .iter()
        .flat_map(|(p, cs)| cs.iter().map(move |c| (*c, *p)))
        .collect();
    for k in inside.iter().copied().filter(|k| is_man(*k)) {
        let (l, h) = (
            pct(reach_with(&kids, &mid, &all, &parent, root, k, low[&k])),
            pct(reach_with(&kids, &mid, &all, &parent, root, k, high[&k])),
        );
        swings.push(Swing {
            knot: k,
            low: l,
            high: h,
            swing: h - l,
        });
    }
    swings.sort_by(|a, b| b.swing.cmp(&a.swing).then(a.knot.cmp(&b.knot)));
    let (p, pl, ph) = (pct(r), pct(lo), pct(hi));
    out.reaches = true;
    out.percent = p;
    out.low = pl;
    out.high = ph;
    out.word = word(p).into();
    out.uncertain = ph - pl >= UNCERTAIN;
    out.trunk = trunk;
    out.ceiling = pct(ceiling);
    out.roads = roads;
    out.decisive = swings
        .into_iter()
        .filter(|s| s.swing > 0)
        .take(DECISIVE)
        .collect();
    out.unknown = inside
        .iter()
        .filter(|k| is_man(**k) && !info[k].known)
        .count();
    out.priors = priors
        .into_iter()
        .map(|(k, v)| {
            (
                k,
                Prior {
                    r: pct(v.0),
                    low: pct(v.1),
                    high: pct(v.2),
                    links: v.3,
                },
            )
        })
        .collect();
    out.nodes = inside
        .iter()
        .map(|k| {
            let n = &nodes[*k as usize];
            let i = &info[k];
            Node {
                id: n.id,
                parent: n.parent,
                label: n.label.clone(),
                kind: n.kind.clone(),
                chains: n.chains,
                depth: n.depth,
                x: n.x,
                person: n.person,
                hadith: n.hadith,
                r: i.rel.0,
                lo: i.rel.1,
                hi: i.rel.2,
                scheme: i.scheme.clone(),
                rank: i.rank,
                phrase: i.phrase.clone(),
                known: i.known,
                percent: pct(i.rel.0),
                cut: i.gap,
            }
        })
        .collect();
    out
}
