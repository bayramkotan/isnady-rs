//! Seyyid lineages, each link proven by a document of the archives (SEY1) — the Python isnady's `core/seyyid.py`.
//!
//! A lineage (format isnady-seyyid-1) runs from a descendant up, person by person, to al-Hasan or al-Husayn b. 'Ali,
//! where the Quraysh tree takes it on to the Prophet ﷺ. Each person carries the documents proving his link to his
//! father. A document proves a link only when it can be found again: its archive, and its file (fond, dosya,
//! gömlek: the Ottoman Archive's way) or its register and page, or its picture. A link with no such document is a
//! claim; a lineage reaches the Prophet ﷺ "by documents" only when every link is proven. Lineages are added on
//! isnady.net and published at https://isnady.net/seyyid/export.json (`iy-rs seyyid update`).

use std::path::{Path, PathBuf};

use serde_json::{json, Value};

/// Closed until Bayram opens it (2026-12-03: "seyyid şecereleri şimdilik kapalı kalsın"), as `core.seyyid.OPEN`:
/// no Genealogies view, `iy-rs seyyid` says so.
pub const OPEN: bool = false;

pub const FORMAT: &str = "isnady-seyyid-1";
pub const EXPORT_URL: &str = "https://isnady.net/seyyid/export.json";
pub const KINDS: [&str; 6] = ["nakib", "secere", "huccet", "defter", "berat", "other"];
pub const KIND_NAMES: [(&str, &str); 6] = [
    ("nakib", "a register of the naqib al-ashraf"),
    ("secere", "a genealogy (şecerename)"),
    ("huccet", "a court record (hüccet, sicil)"),
    ("defter", "a register (defter)"),
    ("berat", "a berat"),
    ("other", "another document"),
];

pub fn squash(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn field(p: &Value, k: &str) -> String {
    match &p[k] {
        Value::String(s) => squash(s),
        Value::Null => String::new(),
        v => squash(&v.to_string()),
    }
}

fn is_url(s: &str) -> bool {
    (s.starts_with("http://") || s.starts_with("https://"))
        && s.len() > s.find("//").unwrap_or(0) + 2
        && !s.chars().any(char::is_whitespace)
}

/// Where the document is, as one line: "BOA, C.ADL., 12/345" or "BOA, defter 1450, p. 23, no. 7" (`proof_ref`).
pub fn proof_ref(p: &Value) -> String {
    let mut parts = vec![field(p, "archive")];
    if !(field(p, "fond") + &field(p, "dosya") + &field(p, "gomlek")).is_empty() {
        parts.push(field(p, "fond"));
        parts.push(
            [field(p, "dosya"), field(p, "gomlek")]
                .into_iter()
                .filter(|x| !x.is_empty())
                .collect::<Vec<_>>()
                .join("/"),
        );
    }
    if !field(p, "defter").is_empty() {
        let mut s = format!("defter {}", field(p, "defter"));
        if !field(p, "sayfa").is_empty() {
            s += &format!(", p. {}", field(p, "sayfa"));
        }
        if !field(p, "hukum").is_empty() {
            s += &format!(", no. {}", field(p, "hukum"));
        }
        parts.push(s);
    }
    parts
        .into_iter()
        .filter(|x| !x.is_empty())
        .collect::<Vec<_>>()
        .join(", ")
}

/// A document that can be found again (`proof_ok`).
pub fn proof_ok(p: &Value) -> bool {
    if !p.is_object() || field(p, "archive").is_empty() {
        return false;
    }
    let filed = ["fond", "dosya", "gomlek"]
        .iter()
        .all(|k| !field(p, k).is_empty());
    let registered = !field(p, "defter").is_empty() && !field(p, "sayfa").is_empty();
    filed || registered || is_url(&field(p, "image"))
}

/// What keeps a lineage from being read (`problems`).
pub fn problems(lineage: &Value) -> Vec<String> {
    let mut out = vec![];
    if !lineage.is_object() {
        return vec!["not a lineage (a JSON object)".into()];
    }
    if lineage["format"].as_str() != Some(FORMAT) {
        out.push(format!("format is not {FORMAT}"));
    }
    if !matches!(lineage["line"].as_str(), Some("hasan") | Some("husayn")) {
        out.push("line is neither hasan nor husayn".into());
    }
    let people = match lineage["people"].as_array() {
        Some(v) if !v.is_empty() => v,
        _ => {
            out.push("no people".into());
            return out;
        }
    };
    for (k, p) in people.iter().enumerate() {
        let k = k + 1;
        if !p.is_object() || (field(p, "name").is_empty() && field(p, "name_ar").is_empty()) {
            out.push(format!("person {k} has no name"));
            continue;
        }
        let proofs = match &p["proofs"] {
            Value::Null => continue,
            Value::Array(v) => v,
            _ => {
                out.push(format!("person {k}: proofs is not a list"));
                continue;
            }
        };
        for (j, d) in proofs.iter().enumerate() {
            let j = j + 1;
            if !d.is_object() {
                out.push(format!("person {k}, document {j}: not an object"));
            } else if d["kind"]
                .as_str()
                .is_some_and(|x| !x.is_empty() && !KINDS.contains(&x))
            {
                out.push(format!(
                    "person {k}, document {j}: kind '{}' is not one of {}",
                    d["kind"].as_str().unwrap_or(""),
                    KINDS.join(", ")
                ));
            } else if !field(d, "image").is_empty() && !is_url(&field(d, "image")) {
                out.push(format!(
                    "person {k}, document {j}: the picture is not a web address"
                ));
            }
        }
    }
    out
}

pub struct Summary {
    pub generations: usize,
    pub proven: usize,
    pub claims: usize,
    pub whole: bool,
}

fn proven_link(p: &Value) -> bool {
    p["proofs"]
        .as_array()
        .is_some_and(|v| v.iter().any(proof_ok))
}

pub fn summary(lineage: &Value) -> Summary {
    let people = lineage["people"].as_array().cloned().unwrap_or_default();
    let proven = people.iter().filter(|p| proven_link(p)).count();
    Summary {
        generations: people.len(),
        proven,
        claims: people.len() - proven,
        whole: !people.is_empty() && proven == people.len(),
    }
}

pub fn person_name(p: &Value, lang: &str) -> String {
    let ar = field(p, "name_ar");
    if ["ar", "fa", "ur", "ps", "ug", "prs"].contains(&lang) && !ar.is_empty() {
        return ar;
    }
    let n = field(p, "name");
    if n.is_empty() {
        ar
    } else {
        n
    }
}

pub fn store_path() -> PathBuf {
    crate::paths::data_dir().join("seyyid.json")
}

/// The lineages kept here, the readable ones only (`load`).
pub fn load(path: Option<&Path>) -> Vec<Value> {
    let p = path.map(Path::to_path_buf).unwrap_or_else(store_path);
    let Ok(text) = std::fs::read_to_string(&p) else {
        return vec![];
    };
    let Ok(data) = serde_json::from_str::<Value>(&text) else {
        return vec![];
    };
    let items = if data.is_object() {
        data["lineages"].as_array().cloned().unwrap_or_default()
    } else {
        data.as_array().cloned().unwrap_or_default()
    };
    items
        .into_iter()
        .filter(|x| problems(x).is_empty())
        .collect()
}

pub fn read_export(raw: &[u8]) -> Result<Vec<Value>, String> {
    let data: Value = serde_json::from_slice(raw).map_err(|e| e.to_string())?;
    if data["format"].as_str() != Some(FORMAT) || !data["lineages"].is_array() {
        return Err(format!("not an {FORMAT} export"));
    }
    Ok(data["lineages"]
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter(|x| problems(x).is_empty())
        .collect())
}

/// Download the approved lineages from isnady.net and keep them; how many (`update`).
pub fn update(url: &str) -> Result<usize, String> {
    let mut body = vec![];
    let resp = ureq::get(url).call().map_err(|e| e.to_string())?;
    std::io::Read::read_to_end(&mut resp.into_reader(), &mut body).map_err(|e| e.to_string())?;
    let lineages = read_export(&body)?;
    let path = store_path();
    if let Some(dir) = path.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let tmp = path.with_extension("json.part");
    let text = serde_json::to_string_pretty(
        &json!({"format": FORMAT, "source": url, "lineages": lineages}),
    )
    .map_err(|e| e.to_string())?;
    std::fs::write(&tmp, text).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
    Ok(lineages.len())
}

/// A lineage by its id, or by a word of the descendant's name (`find`).
pub fn find<'a>(lineages: &'a [Value], key: &str) -> Option<&'a Value> {
    if let Some(x) = lineages.iter().find(|x| x["id"].as_str() == Some(key)) {
        return Some(x);
    }
    let low = key.to_lowercase();
    lineages.iter().find(|x| {
        let first = &x["people"][0];
        format!("{} {}", field(first, "name"), field(first, "name_ar"))
            .to_lowercase()
            .contains(&low)
    })
}

fn cap(s: &str) -> String {
    let mut c = s.chars();
    c.next()
        .map(|f| f.to_uppercase().collect::<String>() + c.as_str())
        .unwrap_or_default()
}

/// A lineage from the descendant up to the Prophet ﷺ, each link with its documents or marked a claim (`as_text`).
pub fn as_text(lineage: &Value) -> String {
    let s = summary(lineage);
    let people = lineage["people"].as_array().cloned().unwrap_or_default();
    let line = cap(lineage["line"].as_str().unwrap_or(""));
    let mut out = vec![format!(
        "{} — {} generation(s) to al-{line}, {} proven by a document, {} claim(s){}",
        person_name(&people[0], "en"),
        s.generations,
        s.proven,
        s.claims,
        if s.whole {
            " — every link proven: reaches the Prophet by documents"
        } else {
            ""
        }
    )];
    for (k, p) in people.iter().enumerate() {
        let father = people
            .get(k + 1)
            .map(|f| person_name(f, "en"))
            .unwrap_or_else(|| format!("al-{line} b. 'Ali"));
        let died = field(p, "died");
        let extra: Vec<String> = [
            field(p, "place"),
            if died.is_empty() {
                died
            } else {
                format!("d. {died}")
            },
        ]
        .into_iter()
        .filter(|x| !x.is_empty())
        .collect();
        out.push(format!(
            "  {}{}, son of {father}",
            person_name(p, "en"),
            if extra.is_empty() {
                String::new()
            } else {
                format!(" ({})", extra.join(", "))
            }
        ));
        let good: Vec<&Value> = p["proofs"]
            .as_array()
            .map(|v| v.iter().filter(|d| proof_ok(d)).collect())
            .unwrap_or_default();
        if good.is_empty() {
            out.push("      claim: no document given".into());
        }
        for d in good {
            let mut l = format!("      proof: {}", proof_ref(d));
            if !field(d, "date").is_empty() {
                l += &format!(", {}", field(d, "date"));
            }
            if let Some((_, name)) = KIND_NAMES
                .iter()
                .find(|(k, _)| Some(*k) == d["kind"].as_str())
            {
                l += &format!(" — {name}");
            }
            out.push(l);
            if !field(d, "image").is_empty() {
                out.push(format!("      picture: {}", field(d, "image")));
            }
        }
    }
    out.push(format!(
        "  al-{line} b. 'Ali, son of 'Ali b. Abi Talib and Fatima al-Zahra', daughter of the Prophet Muhammad ﷺ (the Quraysh tree: iy tree quraysh)"
    ));
    out.join("\n")
}
