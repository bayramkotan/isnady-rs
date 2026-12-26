//! The isnad tree of a hadith (0.8.9), as the Python isnady's `core/isnad_tree.py`: every narration of the same text —
//! the hadith and those its takhrij finds with the same words — with its first chain, drawn as one tree from the top
//! down: the Prophet ﷺ (when the chain reaches him), the Companion and each narrator below, a branch where the chains
//! part, the book and its number at the foot of each. Two chains share a branch only as far as the same identified
//! narrators stand at the same places from the top; a narrator not identified is his own knot. The SVG is the same as
//! the Python one, to the byte.

use rusqlite::{params, Connection, OptionalExtension};
use serde::Serialize;
use std::collections::HashMap;

use crate::{common_link, takhrij};

pub const METHOD_ID: &str = "isnady-isnad-tree-1";
const W: i64 = 170;
const H: i64 = 74;
const PAD: i64 = 24;
const PROPHET: &str = "النبي ﷺ";

#[derive(Debug, Clone, Serialize)]
pub struct Knot {
    pub id: i64,
    pub parent: i64,
    pub label: String,
    pub kind: String,
    pub chains: i64,
    pub depth: i64,
    pub x: i64,
    /// the narrator's id (strength reads his verdict); None for the others
    pub person: Option<i64>,
    /// a book's hadith id; None for the others
    pub hadith: Option<i64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Tree {
    pub method: String,
    pub narrations: usize,
    pub nodes: Vec<Knot>,
    pub width: i64,
    pub height: i64,
}

fn chain(conn: &Connection, hadith_id: i64, kept: bool) -> (Vec<(Option<i64>, String)>, bool) {
    // from the roads index when it is made (0.8.56; mobile 0.4.38): the same chain, one small read
    if kept {
        if let Some((reaches, _clean, links)) = crate::turuq::first_chain(conn, hadith_id) {
            return (links, reaches);
        }
    }
    let row: Option<(i64, Option<i64>)> = conn
        .query_row(
            "SELECT id, reaches_prophet FROM isnads WHERE hadith_id = ? AND ordinal = 1",
            params![hadith_id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .optional()
        .ok()
        .flatten();
    let Some((isnad, reaches)) = row else {
        return (vec![], false);
    };
    let links: Vec<(Option<i64>, Option<String>)> = conn
        .prepare(
            "SELECT person_id, raw_name FROM isnad_links WHERE isnad_id = ? ORDER BY position DESC",
        )
        .and_then(|mut st| {
            st.query_map(params![isnad], |r| Ok((r.get(0)?, r.get(1)?)))?
                .collect::<Result<Vec<_>, _>>()
        })
        .unwrap_or_default();
    let out = links
        .into_iter()
        .map(|(pid, raw)| {
            (
                pid,
                raw.unwrap_or_default()
                    .split_whitespace()
                    .collect::<Vec<_>>()
                    .join(" "),
            )
        })
        .collect();
    (out, reaches.unwrap_or(0) != 0)
}

struct Builder {
    nodes: Vec<Knot>,
    children: HashMap<i64, Vec<i64>>,
    index: HashMap<(i64, String), i64>,
}

impl Builder {
    fn child(
        &mut self,
        parent: i64,
        key: String,
        label: &str,
        kind: &str,
        depth: i64,
        person: Option<i64>,
    ) -> i64 {
        if let Some(&found) = self.index.get(&(parent, key.clone())) {
            self.nodes[found as usize].chains += 1;
            return found;
        }
        let id = self.nodes.len() as i64;
        self.nodes.push(Knot {
            id,
            parent,
            label: label.to_string(),
            kind: kind.to_string(),
            chains: 1,
            depth,
            x: 0,
            person,
            hadith: None,
        });
        self.index.insert((parent, key), id);
        self.children.entry(parent).or_default().push(id);
        id
    }

    fn place(&mut self, n: i64, leaf: &mut i64) -> (i64, i64) {
        let kids = self.children.get(&n).cloned().unwrap_or_default();
        if kids.is_empty() {
            let x = PAD + *leaf * W + W / 2;
            *leaf += 1;
            self.nodes[n as usize].x = x;
            return (x, x);
        }
        let (mut first, mut last) = (0, 0);
        for (i, c) in kids.iter().enumerate() {
            let (lo, hi) = self.place(*c, leaf);
            if i == 0 {
                first = lo;
            }
            last = hi;
        }
        self.nodes[n as usize].x = (first + last).div_euclid(2);
        (first, last)
    }
}

/// `build`: the trie of the chains from the top, laid out.
pub fn build(conn: &Connection, hadith_id: i64, lang: &str) -> Tree {
    let empty = Tree {
        method: METHOD_ID.into(),
        narrations: 0,
        nodes: vec![],
        width: 0,
        height: 0,
    };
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
    let Some((key, cname, number)) = here else {
        return empty;
    };
    let mut narrations: Vec<(i64, String, String)> = vec![(
        hadith_id,
        crate::works::book_title(&key, &cname, lang),
        number,
    )];
    for r in takhrij::related(conn, hadith_id, lang) {
        if r.kind == "same" {
            narrations.push((r.hadith_id, r.book_name, r.number));
        }
    }
    let mut b = Builder {
        nodes: vec![],
        children: HashMap::new(),
        index: HashMap::new(),
    };
    let mut names: HashMap<i64, String> = HashMap::new();
    let mut used = 0;
    let kept = crate::turuq::index_ready(conn);
    for (k, (hid, book_name, number)) in narrations.iter().enumerate() {
        let (links, reaches) = chain(conn, *hid, kept);
        if links.is_empty() {
            continue;
        }
        used += 1;
        let (mut at, mut depth) = (-1i64, 0i64);
        if reaches {
            at = b.child(at, "prophet".into(), PROPHET, "prophet", depth, None);
            depth += 1;
        }
        for (pos, (pid, raw)) in links.iter().enumerate() {
            if let Some(pid) = pid {
                let name = names
                    .entry(*pid)
                    .or_insert_with(|| {
                        let s = common_link::short_name(conn, *pid);
                        if s.is_empty() {
                            raw.clone()
                        } else {
                            s
                        }
                    })
                    .clone();
                at = b.child(at, format!("p{pid}"), &name, "narrator", depth, Some(*pid));
            } else {
                at = b.child(at, format!("r{k}:{pos}"), raw, "unread", depth, None);
            }
            depth += 1;
        }
        let leaf = b.child(
            at,
            format!("b{k}"),
            &format!("{book_name} {number}"),
            "book",
            depth,
            None,
        );
        b.nodes[leaf as usize].hadith = Some(*hid);
    }
    let mut leaf = 0i64;
    for root in b.children.get(&-1).cloned().unwrap_or_default() {
        b.place(root, &mut leaf);
    }
    let depth = b.nodes.iter().map(|n| n.depth).max().unwrap_or(-1) + 1;
    Tree {
        method: METHOD_ID.into(),
        narrations: used,
        width: 2 * PAD + leaf.max(1) * W,
        height: 2 * PAD + depth * H,
        nodes: b.nodes,
    }
}

fn esc(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

fn short(label: &str, words: usize) -> String {
    let parts: Vec<&str> = label.split_whitespace().collect();
    let mut out = parts[..parts.len().min(words)].join(" ");
    if parts.len() > words {
        out.push('…');
    }
    out
}

/// The book at a leaf: the first two words of its name and its number.
fn book_label(label: &str) -> String {
    let parts: Vec<&str> = label.split_whitespace().collect();
    if parts.len() < 2 {
        return label.to_string();
    }
    format!(
        "{} {}",
        short(&parts[..parts.len() - 1].join(" "), 2),
        parts[parts.len() - 1]
    )
}

/// `svg`: the tree as an SVG picture.
pub fn svg(tree: &Tree, title: &str) -> String {
    let top = if title.is_empty() { 0 } else { 28 };
    let (w, h) = (tree.width, tree.height + top);
    let mut out = vec![
        format!(
            "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"{w}\" height=\"{h}\" viewBox=\"0 0 {w} {h}\" \
             font-family=\"Amiri, 'Noto Naskh Arabic', serif\">"
        ),
        format!("<rect width=\"{w}\" height=\"{h}\" fill=\"#ffffff\"/>"),
    ];
    if !title.is_empty() {
        out.push(format!(
            "<text x=\"{PAD}\" y=\"20\" font-size=\"14\" fill=\"#12201b\" font-family=\"sans-serif\">{}</text>",
            esc(title)
        ));
    }
    let by_id: HashMap<i64, &Knot> = tree.nodes.iter().map(|n| (n.id, n)).collect();
    for n in &tree.nodes {
        let Some(p) = by_id.get(&n.parent) else {
            continue;
        };
        let y1 = top + PAD + p.depth * H + 44;
        let y2 = top + PAD + n.depth * H;
        let stroke = 1 + n.chains.min(6);
        let mid = (y1 + y2).div_euclid(2);
        out.push(format!(
            "<path d=\"M{} {y1} C{} {mid} {} {mid} {} {y2}\" fill=\"none\" stroke=\"#b8963e\" stroke-width=\"{stroke}\" \
             stroke-opacity=\"0.75\"/>",
            p.x, p.x, n.x, n.x
        ));
    }
    for n in &tree.nodes {
        let (fill, ink, extra) = match n.kind.as_str() {
            "prophet" => ("#946c1c", "#ffffff", ""),
            "narrator" => ("#0d5c50", "#ffffff", ""),
            "unread" => (
                "#ffffff",
                "#53625c",
                " stroke=\"#8a9993\" stroke-dasharray=\"4 3\"",
            ),
            _ => ("#e9eeeb", "#12201b", " stroke=\"#d5ded9\""),
        };
        let (x, y) = (n.x - (W - 14) / 2, top + PAD + n.depth * H);
        out.push(format!(
            "<rect x=\"{x}\" y=\"{y}\" width=\"{}\" height=\"44\" rx=\"10\" fill=\"{fill}\"{extra}/>",
            W - 14
        ));
        let book = n.kind == "book";
        let size = if book { 13 } else { 16 };
        let font = if book {
            " font-family=\"sans-serif\""
        } else {
            " direction=\"rtl\""
        };
        out.push(format!(
            "<text x=\"{}\" y=\"{}\" font-size=\"{size}\" fill=\"{ink}\" text-anchor=\"middle\"{font}>{}</text>",
            n.x,
            y + 27,
            esc(&if book { book_label(&n.label) } else { short(&n.label, 3) })
        ));
        if !book && n.chains > 1 {
            out.push(format!(
                "<text x=\"{}\" y=\"{}\" font-size=\"10\" fill=\"{ink}\" text-anchor=\"end\" \
                 font-family=\"sans-serif\">×{}</text>",
                x + W - 22,
                y + 14,
                n.chains
            ));
        }
    }
    out.push("</svg>".into());
    out.join("\n") + "\n"
}
