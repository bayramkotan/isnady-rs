//! iy-rs ai build|status and iy-rs tahric (YZ1, YZ2, A4): the meaning index and the other narrations of a hadith, as
//! the Python isnady's `cli.cmd_ai` and `cmd_tahric`.

use clap::Args;
use std::process::ExitCode;

use isnady_core::py::thousands;
use isnady_core::{common_link, compare, isnad, isnad_tree, narrators, semantic, takhrij};

#[derive(Args)]
pub struct AiArgs {
    #[arg(value_parser = ["build", "status"])]
    action: String,
    /// build: number of concepts (default 200)
    #[arg(long, default_value_t = 200)]
    dims: usize,
}

#[derive(Args)]
pub struct CommonLinkArgs {
    book: String,
    /// without a number, over the whole book
    number: Option<String>,
}

#[derive(Args)]
pub struct IsnadTreeArgs {
    book: String,
    number: String,
    /// write the SVG to this file (without it, to the screen)
    #[arg(short, long)]
    output: Option<String>,
}

#[derive(Args)]
pub struct StrengthArgs {
    book: String,
    number: String,
    /// the figures as JSON
    #[arg(long)]
    json: bool,
}

#[derive(Args)]
pub struct CompareArgs {
    a: String,
    b: String,
    /// how many of the shared narrators to list (15)
    #[arg(long, default_value_t = 15)]
    top: usize,
    /// the figures as JSON
    #[arg(long)]
    json: bool,
}

#[derive(Args)]
pub struct TuruqArgs {
    book: String,
    /// without a number, over the whole book
    number: Option<String>,
}

#[derive(Args)]
pub struct TahricArgs {
    book: String,
    number: String,
}

/// A Python float as print() writes it: 12.3, 5.0.
fn py_float(v: &serde_json::Value) -> String {
    match v.as_f64() {
        Some(f) if f.fract() == 0.0 => format!("{f:.1}"),
        Some(f) => format!("{f}"),
        None => v.to_string(),
    }
}

fn n(v: &serde_json::Value) -> String {
    thousands(v.as_i64().unwrap_or(0))
}

pub fn ai_cmd(a: AiArgs) -> ExitCode {
    let conn = match isnady_core::sources::store::connect_rw(None) {
        Ok(c) => c,
        Err(e) => {
            eprintln!("{e}");
            return ExitCode::from(1);
        }
    };
    if a.action == "build" {
        let say = |m: &str| println!("  {m}");
        let meta = match semantic::build(&conn, a.dims, &say) {
            Ok(m) => m,
            Err(e) => {
                eprintln!("{e}");
                return ExitCode::from(2);
            }
        };
        println!(
            "Meaning index in {} s: {} hadith, {} words, {} concepts.",
            py_float(&meta["seconds"]),
            n(&meta["documents"]),
            n(&meta["terms"]),
            meta["dims"]
        );
        let found = match takhrij::build(&conn, &say) {
            Ok(f) => f,
            Err(e) => {
                eprintln!("{e}");
                return ExitCode::from(2);
            }
        };
        println!(
            "Takhrij in {} s: {} pairs of the same hadith, {} probably the same report.",
            py_float(&found["seconds"]),
            n(&found["same"]),
            n(&found["same_report"])
        );
        isnady_core::cache::clear();
        return ExitCode::SUCCESS;
    }
    let st = semantic::status(&conn);
    if st["built"] != serde_json::json!(true) {
        println!("Meaning index: not built yet. Build it with: iy ai build");
        return ExitCode::SUCCESS;
    }
    println!(
        "Meaning index: {} hadith, {} words, {} concepts, built {} ({}){}",
        n(&st["documents"]),
        n(&st["terms"]),
        st["dims"],
        st["built_at"].as_str().unwrap_or(""),
        st["method"].as_str().unwrap_or(""),
        if st["stale"] == serde_json::json!(true) {
            "; OLDER than the data: iy ai build"
        } else {
            ""
        }
    );
    let (_pairs, same, report) = takhrij::status(&conn);
    println!(
        "Takhrij: {} pairs of the same hadith, {} probably the same report",
        thousands(same),
        thousands(report)
    );
    ExitCode::SUCCESS
}

pub fn tahric_cmd(a: TahricArgs) -> ExitCode {
    let conn = match crate::open() {
        Ok(c) => c,
        Err(code) => return code,
    };
    let Some(hid) = isnad::hadith_id(&conn, &a.book, &a.number) else {
        match isnad::number_range(&conn, &a.book).ok().flatten() {
            Some(rng) => eprintln!(
                "No hadith {} in '{}'. Its numbers run from {} to {}; the nearest is {}.",
                a.number,
                a.book,
                rng.first,
                rng.last,
                isnad::nearest_number(&conn, &a.book, &a.number).unwrap_or_else(|| "None".into())
            ),
            None => eprintln!("No hadith {} in '{}'. See: iy book", a.number, a.book),
        }
        return ExitCode::from(1);
    };
    let found = takhrij::related(&conn, hid, &isnady_core::i18n::ui_language());
    if found.is_empty() {
        println!("No other narration found (or not built yet: iy ai build).");
        return ExitCode::SUCCESS;
    }
    println!("Other narrations of {} {}:", a.book, a.number);
    for r in found {
        let level = if r.kind == "same" {
            "same text"
        } else {
            "probably the same report (same Companion)"
        };
        println!(
            "  {:22} {:>6}   overlap {:.2}   {level}",
            r.book_name, r.number, r.score
        );
    }
    ExitCode::SUCCESS
}

/// iy-rs common-link BOOK NUMBER (ST7-L, `cli.cmd_common_link`): where the chains of a hadith's narrations meet.
/// The chains read and the narrators identified, as far as they are not yet (`ensure_isnads`, `link_narrators`).
fn chains_ready(conn: &crate::rusqlite_conn::Connection) -> Result<(), ExitCode> {
    if !isnad::isnads_ready(conn) || (narrators::loaded(conn) && !narrators::links_ready(conn)) {
        if let Ok(rw) = isnady_core::sources::store::connect_rw(None) {
            if let Err(e) = isnady_core::reader::store::ensure_isnads(&rw, &|_| {}, false) {
                eprintln!("{e}");
                return Err(ExitCode::from(1));
            }
            if narrators::loaded(&rw) {
                if let Err(e) = isnady_core::reader::matcher::link_narrators(&rw, &|_| {}, false) {
                    eprintln!("{e}");
                }
            }
        }
    }
    Ok(())
}

/// iy-rs common-link BOOK (0.8.6): the common link over the whole book (`cli._common_link_book`).
fn common_link_book(conn: &crate::rusqlite_conn::Connection, book: &str) -> ExitCode {
    let known: bool = conn
        .query_row(
            "SELECT 1 FROM collections WHERE key = ?",
            [book],
            |_| Ok(()),
        )
        .is_ok();
    if !known {
        println!("No book '{book}'. See: iy book");
        return ExitCode::from(1);
    }
    if let Err(code) = chains_ready(conn) {
        return code;
    }
    let s = common_link::book_summary(conn, book, 10);
    if s.with_other == 0 {
        println!(
            "{book}: no hadith with another narration of the same text (or not built yet: iy ai build)."
        );
        return ExitCode::SUCCESS;
    }
    let th = |n: usize| isnady_core::py::thousands(n as i64);
    println!(
        "{book}: {} hadith with another narration of the same text; {} of them with two chains or more read and \
         identified at their top",
        th(s.with_other),
        th(s.with_chains)
    );
    if s.with_chains == 0 {
        return ExitCode::SUCCESS;
    }
    println!(
        "  a common link (madar): {} ({:.1}%); none: {}",
        th(s.common_link),
        100.0 * s.common_link as f64 / s.with_chains as f64,
        th(s.with_chains - s.common_link)
    );
    if !s.top.is_empty() {
        println!("  the narrators most often the common link:");
        for t in &s.top {
            println!("    {}: {}", t.name, th(t.hadith));
        }
    }
    ExitCode::SUCCESS
}

pub fn common_link_cmd(a: CommonLinkArgs) -> ExitCode {
    let conn = match crate::open() {
        Ok(c) => c,
        Err(code) => return code,
    };
    let Some(number) = a.number.clone() else {
        return common_link_book(&conn, &a.book);
    };
    let Some(hid) = isnad::hadith_id(&conn, &a.book, &number) else {
        match isnad::number_range(&conn, &a.book).ok().flatten() {
            Some(rng) => eprintln!(
                "No hadith {} in '{}'. Its numbers run from {} to {}; the nearest is {}.",
                number,
                a.book,
                rng.first,
                rng.last,
                isnad::nearest_number(&conn, &a.book, &number).unwrap_or_else(|| "None".into())
            ),
            None => eprintln!("No hadith {} in '{}'. See: iy book", number, a.book),
        }
        return ExitCode::from(1);
    };
    if let Err(code) = chains_ready(&conn) {
        return code;
    }
    let found = common_link::analyse(&conn, hid, &isnady_core::i18n::ui_language());
    if found.narrations.len() < 2 {
        println!("No other narration found (or not built yet: iy ai build).");
        return ExitCode::SUCCESS;
    }
    println!(
        "{} {}: {} narrations of the same text, {} of them with a chain read and identified at its top",
        a.book,
        number,
        found.narrations.len(),
        found.chains
    );
    for n in &found.narrations {
        println!(
            "  {} {}: {} narrators identified from the top",
            n.book_name,
            n.number,
            n.chain.len()
        );
    }
    if let Some(cl) = &found.common_link {
        println!(
            "  common link (madar): {} — through all {} chains, {} students below him",
            cl.name, cl.chains, cl.students
        );
        if !found.strand.is_empty() {
            let s: Vec<&str> = found.strand.iter().map(|s| s.name.as_str()).collect();
            println!("  the single strand above him: {}", s.join(" → "));
        }
    } else if found.chains >= 2 {
        println!(
            "  no common link: no narrator through whom every chain passes and below whom they part"
        );
    }
    if !found.partial.is_empty() {
        let p: Vec<String> = found
            .partial
            .iter()
            .map(|p| format!("{} ({} chains, {} students)", p.name, p.chains, p.students))
            .collect();
        println!("  partial common links: {}", p.join("; "));
    }
    ExitCode::SUCCESS
}

fn kind_words(kind: &str) -> &'static str {
    match kind {
        "gharib" => "gharib (غريب): one narrator alone at some place of the chain",
        "aziz" => "aziz (عزيز): never fewer than two",
        _ => "mashhur (مشهور): more than two at every place",
    }
}

/// iy-rs turuq BOOK [NUMBER] (0.8.8, `cli.cmd_turuq`): gharib, aziz, mashhur by the count of the roads; mutawatir
/// where al-Kattani says.
pub fn turuq_cmd(a: TuruqArgs) -> ExitCode {
    use isnady_core::turuq;
    let conn = match crate::open() {
        Ok(c) => c,
        Err(code) => return code,
    };
    let known = conn
        .query_row("SELECT 1 FROM collections WHERE key = ?", [&a.book], |_| {
            Ok(())
        })
        .is_ok();
    if !known {
        println!("No book '{}'. See: iy book", a.book);
        return ExitCode::from(1);
    }
    if let Err(code) = chains_ready(&conn) {
        return code;
    }
    let th = |n: usize| isnady_core::py::thousands(n as i64);
    let Some(number) = a.number.clone() else {
        let s = turuq::book_summary(&conn, &a.book);
        println!("{}: {} hadith", a.book, th(s.hadith));
        if !s.takhrij {
            println!("  the roads are counted over the takhrij, not built yet: iy ai build");
        } else {
            println!("  counted (a chain read at its top): {}", th(s.counted));
            for (k, v) in [
                ("gharib", s.gharib),
                ("aziz", s.aziz),
                ("mashhur", s.mashhur),
            ] {
                println!("    {}: {}", kind_words(k), th(v));
            }
        }
        println!(
            "  mutawatir by al-Kattani's Nazm al-mutanathir: {}",
            th(s.mutawatir)
        );
        return ExitCode::SUCCESS;
    };
    let Some(hid) = isnad::hadith_id(&conn, &a.book, &number) else {
        match isnad::number_range(&conn, &a.book).ok().flatten() {
            Some(rng) => eprintln!(
                "No hadith {} in '{}'. Its numbers run from {} to {}; the nearest is {}.",
                number,
                a.book,
                rng.first,
                rng.last,
                isnad::nearest_number(&conn, &a.book, &number).unwrap_or_else(|| "None".into())
            ),
            None => eprintln!("No hadith {} in '{}'. See: iy book", number, a.book),
        }
        return ExitCode::from(1);
    };
    let found = turuq::classify(&conn, hid, true);
    println!(
        "{} {}: {} narration(s) of the same text, {} chain(s) read at their top",
        a.book, number, found.narrations, found.chains
    );
    if let Some(m) = &found.mutawatir {
        println!(
            "  mutawatir: al-Kattani, Nazm al-mutanathir no. {} ({}): «{}»",
            m.n, m.chapter, m.words
        );
        println!("    {}", m.said);
    }
    if !found.takhrij {
        println!("  the roads are counted over the takhrij, not built yet: iy ai build");
        return ExitCode::SUCCESS;
    }
    let Some(kind) = found.kind.as_deref() else {
        println!("  no chain read and identified at its top: nothing to count");
        return ExitCode::SUCCESS;
    };
    let counts: Vec<String> = found
        .places
        .iter()
        .map(|p| format!("{}: {}", p.place, p.count))
        .collect();
    println!(
        "  narrators at each place, from the top: {}",
        counts.join(", ")
    );
    println!("  {}", kind_words(kind));
    if let Some(al) = &found.alone {
        println!("  alone at place {}: {}", al.place, al.name);
    }
    println!("  counted over the imported books and the identified narrators only");
    ExitCode::SUCCESS
}

fn no_number(conn: &crate::rusqlite_conn::Connection, book: &str, number: &str) {
    match isnad::number_range(conn, book).ok().flatten() {
        Some(rng) => eprintln!(
            "No hadith {} in '{}'. Its numbers run from {} to {}; the nearest is {}.",
            number,
            book,
            rng.first,
            rng.last,
            isnad::nearest_number(conn, book, number).unwrap_or_else(|| "None".into())
        ),
        None => eprintln!("No hadith {} in '{}'. See: iy book", number, book),
    }
}

/// iy-rs isnad-tree BOOK NUMBER [-o FILE] (0.8.9), as the Python isnady's `cmd_isnad_tree`.
pub fn isnad_tree_cmd(a: IsnadTreeArgs) -> ExitCode {
    let conn = match crate::open() {
        Ok(c) => c,
        Err(code) => return code,
    };
    let Some(hid) = isnad::hadith_id(&conn, &a.book, &a.number) else {
        no_number(&conn, &a.book, &a.number);
        return ExitCode::from(1);
    };
    if let Err(code) = chains_ready(&conn) {
        return code;
    }
    let tree = isnad_tree::build(&conn, hid, &isnady_core::i18n::ui_language());
    if tree.nodes.is_empty() {
        println!("No chain read for this hadith.");
        return ExitCode::from(1);
    }
    let picture = isnad_tree::svg(&tree, &format!("{} {}", a.book, a.number));
    let Some(path) = a.output else {
        print!("{picture}");
        return ExitCode::SUCCESS;
    };
    if let Err(e) = std::fs::write(&path, picture) {
        eprintln!("{path}: {e}");
        return ExitCode::from(1);
    }
    let knots = tree
        .nodes
        .iter()
        .filter(|n| n.kind == "narrator" || n.kind == "unread")
        .count();
    println!(
        "{path}: {} narration(s), {knots} narrator knots (the others of the same text need: iy ai build)",
        tree.narrations
    );
    ExitCode::SUCCESS
}

/// The words iy-rs strength prints, as the Python isnady's `strength_lines`.
pub fn strength_lines(found: &isnady_core::strength::Strength, title: &str) -> Vec<String> {
    let label = |k: i64| -> String {
        found
            .nodes
            .iter()
            .find(|n| n.id == k)
            .map(|n| n.label.clone())
            .unwrap_or_default()
    };
    let percent = |k: i64| -> i64 {
        found
            .nodes
            .iter()
            .find(|n| n.id == k)
            .map(|n| n.percent)
            .unwrap_or(0)
    };
    let mut out = vec![format!(
        "{title} — the strength of its roads ({}: a model of the chains, not a verdict)",
        found.method
    )];
    out.push(format!(
        "{} narration(s); {} narrator(s) without a verdict of their own stand as the narrators of their book",
        found.narrations, found.unknown
    ));
    out.push(format!(
        "Estimate: {}% (range {}%–{}%) — {}{}",
        found.percent,
        found.low,
        found.high,
        found.word,
        if found.uncertain { ", uncertain" } else { "" }
    ));
    if !found.trunk.is_empty() && found.ceiling < 100 {
        out.push(format!(
            "Trunk: {} — no number of roads makes it stronger than {}%",
            found
                .trunk
                .iter()
                .map(|k| label(*k))
                .collect::<Vec<_>>()
                .join(" ← "),
            found.ceiling
        ));
    }
    out.push("Roads:".into());
    for r in &found.roads {
        let mut line = format!("  {}: {}%", r.book, r.percent);
        if let Some(w) = r.weakest {
            line += &format!(" — weakest: {} ({}%)", label(w), percent(w));
        }
        if r.cut {
            line += " — cut short: the narrators dropped count as one unknown man";
        }
        out.push(line);
    }
    if !found.decisive.is_empty() {
        out.push(
            "Decisive narrators (the result with each at the foot and at the top of his range):"
                .into(),
        );
        for d in &found.decisive {
            out.push(format!("  {}: {}%–{}%", label(d.knot), d.low, d.high));
        }
    }
    for (key, p) in &found.priors {
        out.push(format!(
            "Book: {key} — its identified narrators {}% ({}%–{}%), {} links",
            p.r, p.low, p.high, p.links
        ));
    }
    out
}

/// iy-rs strength BOOK NUMBER [--json] (0.8.33), as the Python isnady's `cmd_strength`.
pub fn strength_cmd(a: StrengthArgs) -> ExitCode {
    let conn = match crate::open() {
        Ok(c) => c,
        Err(code) => return code,
    };
    let Some(hid) = isnad::hadith_id(&conn, &a.book, &a.number) else {
        no_number(&conn, &a.book, &a.number);
        return ExitCode::from(1);
    };
    if let Err(code) = chains_ready(&conn) {
        return code;
    }
    let found = isnady_core::strength::analyse(&conn, hid, &isnady_core::i18n::ui_language());
    if !found.reaches {
        println!("No road of this hadith reaches the Prophet ﷺ: the strength is computed for the roads that do.");
        return ExitCode::from(1);
    }
    if a.json {
        // indent of one space a level, as the Python isnady's json.dumps(indent=1)
        let text = serde_json::to_string_pretty(&found).unwrap_or_default();
        let lines: Vec<String> = text
            .lines()
            .map(|l| {
                let lead = l.len() - l.trim_start_matches(' ').len();
                format!("{}{}", " ".repeat(lead / 2), &l[lead..])
            })
            .collect();
        println!("{}", lines.join("\n"));
        return ExitCode::SUCCESS;
    }
    println!(
        "{}",
        strength_lines(&found, &format!("{} {}", a.book, a.number)).join("\n")
    );
    ExitCode::SUCCESS
}

/// iy-rs compare A B [--json] (0.8.9), as the Python isnady's `cmd_compare`.
pub fn compare_cmd(a: CompareArgs) -> ExitCode {
    let conn = match crate::open() {
        Ok(c) => c,
        Err(code) => return code,
    };
    if let Err(code) = chains_ready(&conn) {
        return code;
    }
    let Some(found) = compare::compare(&conn, &a.a, &a.b, a.top, &isnady_core::i18n::ui_language())
    else {
        println!(
            "Not both imported: {}, {} (iy book lists the imported books)",
            a.a, a.b
        );
        return ExitCode::from(1);
    };
    if a.json {
        println!(
            "{}",
            serde_json::to_string_pretty(&found).unwrap_or_default()
        );
        return ExitCode::SUCCESS;
    }
    let (x, y) = (&found.books[0], &found.books[1]);
    let pct = |n: i64, t: i64| format!("{} ({}%)", thousands(n), compare::tenths(t));
    let rows: Vec<(&str, String, String)> = vec![
        ("hadith", thousands(x.hadith), thousands(y.hadith)),
        ("chains read", thousands(x.chains), thousands(y.chains)),
        (
            "narrators a chain, on average",
            compare::hundredths(x.mean_length_hundredths),
            compare::hundredths(y.mean_length_hundredths),
        ),
        (
            "links naming a known narrator",
            pct(x.identified, x.identified_tenths),
            pct(y.identified, y.identified_tenths),
        ),
        (
            "chains reaching the Prophet",
            pct(x.reaches, x.reaches_tenths),
            pct(y.reaches, y.reaches_tenths),
        ),
        ("narrators", thousands(x.narrators), thousands(y.narrators)),
        (
            "hadith with a grade",
            thousands(x.graded),
            thousands(y.graded),
        ),
    ];
    let w0 = rows.iter().map(|r| r.0.chars().count()).max().unwrap_or(0);
    let w1 = rows
        .iter()
        .map(|r| r.1.chars().count())
        .chain(std::iter::once(x.title.chars().count()))
        .max()
        .unwrap_or(0);
    println!("{:w0$}  {:w1$}  {}", "", x.title, y.title);
    for (label, p, q) in &rows {
        println!("{label:w0$}  {p:w1$}  {q}");
    }
    println!(
        "\nnarrators in both: {} (only in the first: {}; only in the second: {})",
        thousands(found.shared),
        thousands(found.only_a),
        thousands(found.only_b)
    );
    for (i, p) in found.top.iter().enumerate() {
        println!(
            "  {:2}. {} — {} / {} links",
            i + 1,
            p.name,
            thousands(p.a),
            thousands(p.b)
        );
    }
    ExitCode::SUCCESS
}
