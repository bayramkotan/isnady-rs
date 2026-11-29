# Parity — what isnady-rs does of the Python isnady

isnady-rs and [isnady](https://github.com/bayramkotan/isnady) are one program written twice. They share the data
folder, the database, the settings, the recent searches and the version number. Each release of isnady is a release
of isnady-rs with the same number. This table says what the Rust one does so far. Whatever it does not do yet, the
Python `iy` does on the same data.

**Version 0.8.6** · ✅ the same as the Python isnady (checked by `tools/parity.py`, word for word) · ⏳ not yet: use `iy`

## Command line

| Command (Python `iy …`) | isnady-rs (`iy-rs …`) | Notes |
|---|---|---|
| `iy -V`, `iy version` | ✅ | prints `isnady 0.8.6 (Rust)` |
| `iy datadir` (show) | ✅ | `ISNADY_DATA_DIR`, a portable `isnady-data` folder, `location.json`, the platform default. Same order as Python. |
| `iy datadir PATH` (move) | ✅ | `--as-is`, `--default`; the data copied there (the old folder kept) and location.json written as Python writes it |
| `iy config list, get, set, reset` | ✅ | every setting with its default; validated as `config.validate` validates it; settings.json written as Python writes it |
| `iy profile list, new, use, rename, delete, export, import` | ✅ | profiles.json and the profile's folder; `.isnady-profile.zip` read and written |
| `iy sources` | ✅ | |
| `iy search WORDS` | ✅ | all · any · phrase · `--whole-words` · `--book` · `--language` · `--limit` · `--offset` · `--width` · `--all-texts` · wildcards (`?` `*`) · near spellings · the recent searches list |
| `iy search --grade …`, `--every-grader`, `--no-sahihayn` | ✅ | the Sunni and the Imami scales, the two Sahihs as sahih, "N found by the words in all" |
| `iy search --chapter BOOK:CHAPTER` | ✅ | by number or the start of the title, the chapters under it too |
| `iy search --recent`, `--clear-recent`, `iy search` with no words | ✅ | |
| `iy search --in narrators`, `--tradition`; `iy search --in scholars` | ✅ | both traditions or one, the closest first: the famous ones by any spelling, a scholar known by the name typed, the name he is known by, close spellings, the same consonants read otherwise (with difflib's measure, letter for letter); `--offset`/`--limit` past the first 400. The scholars by a name or a work, in any spelling |
| the search index (`search.ensure_index`, `rebuild_index`) | ✅ | `iy-rs search` and the window index what is not indexed yet, as `iy search` does: the normalised texts, the FTS5 trigram index, the word list, the stamp; the same rows (tools/parity_db.py: 199,271 texts, 327,227 words), in less time (the texts normalised on every core) |
| `iy search --mode meaning` | ✅ | the Python isnady's index read as it is (`ai/lsa.npz`, `lsa.vocab`, `lsa.json`): the same hadith, scores and order, word for word (`tools/parity_ai.py`) |
| `iy chain BOOK`, `iy chain BOOK NUMBER` | ✅ | `--raw`, `--lang`. Every link with its term, the narrator Ibn Hajar's Taqrib or al-Najashi identifies (tabaqa, year of death, the first verdict), tahwil meetings, groups and unnamed narrators of road B, whom the chain reaches, and the chain in words in Turkish and English. About 30 ms where `iy` takes seconds. |
| `iy chain BOOK --chapter CH` | ✅ | the hadith of a chapter with how far each chain was read |
| `iy isnads` | ✅ | the report of every book as `iy isnads` prints it: chains read, split into narrators, reaching the Prophet (on road B a Ma'sum), links, why the rest were kept whole, then how many narrators of the chains are identified |
| reading the chains, identifying the narrators (`iy isnads --rebuild`) | ✅ | the chain reader (isnady-isnad-15) and the narrator matcher (isnady-narrators-17, with the roads of a tahwil joined where the narrators attest it): every chain of every book read again gives the same rows in the database, link for link and narrator for narrator (tools/parity_db.py: 114,047 chains, 525,733 links on the full isnady-data); `iy-rs chain`, `iy-rs isnads` and the window read what is not read yet, once |
| `iy narrator NAME`, `iy narrator --famous` | ✅ | `--limit`, `--tradition`: Arabic or Latin letters (the consonant skeleton), close spellings, the famous ones by any spelling people type ("Ebubekir", "Omer ibn Hattap", "Hz. Ali"); every verdict, tabaqa, death, the book marks, teachers, students, the compilers and the hadith |
| `iy life NAME` (`--lang`, `--tradition`, `--limit`, `--source`) | ✅ | the lives written for isnady (the same text, carried in data/lives.json) and every other narrator's life read from the data; `--source` prints the classical entry, the work downloaded once (from isnady-data, else the OpenITI corpus) into the same `sources/<work>.db` as the Python isnady's — the same rows |
| `iy scholar [NAME]`, `--tradition`, `--huffaz`, `--tabaqa` | ✅ | the scholars in the data by role; one scholar with his books, grades and verdicts measured (agreement, Cohen's kappa, strictness by order; the Imami terms on road B); al-Dhahabi's huffaz by generation, by name, one hafiz with his Taqrib entry. `--source` (the Tadhkira's text, downloaded once as above) |
| `iy group [ID]` | ✅ | `--tradition`, `--lang`, `--width`: the ten, the people of the cloak, the Mothers of the Believers, the Fourteen Infallibles, with what the imported books hold of each member |
| `iy tree prophets, quraysh, family, learning [NAME]` | ✅ | `--depth`, `--width`, `--hadith`: the written trees, a box found with its line and notes, the hadith that name a prophet (the two roads apart), a narrator's family read from the names, his line of learning |
| `iy book`, `iy book KEY`, `iy book KEY CHAPTER` | ✅ | the shelf (`--tradition`), a book's chapters in reading order, a chapter (`--language`, `--limit`, `--width`; the sira and the tabaqat wrapped as Python's textwrap does), the reader's places and markers (`--resume`, `--mark`, `--marks`, `--go`, `--unmark`, `--forget`, in the same state.json). The tree of every hadith collection built, or built again when its hadith or chapters changed (works.ensure_collection_works, with the tables of contents isnady keeps for the books whose data carry none), as `iy book` and the Books page build it: the same rows (tools/parity_db.py: 48 works, 127,796 nodes). |
| `iy sira [EVENT]` | ✅ | `--lang`, `--width`: the timeline by period; an event with its date, place, age, verses, Ibn Hisham's chapter and the hadith that say its phrase |
| `iy sahifa [ID]` | ✅ | `--tradition`, `--limit`, `--lang`, `--width`: the sources of each road with how many hadith, a source with its hadith (Hammam's with their parallels) |
| `iy quran …` | ✅ | the suras, a sura or verses with the translations shown (`--edition`) and the hadith that name each (`--hadith`), `search`, `editions` (downloaded), `remove`. `download` and the editions to download (A2) |
| `iy stats …` | ✅ | plain (what the database holds), `corpus`, `narrators`, `chains`, `grades`, `books`, `model`, `lab`, `graders`, `--book` (a book, `@shia`, `@all`), `--grader`, `--csv`, `--recompute`, `--limit`, `--explain`; the same figures to the last digit, the same saved results (derived/*.json) |
| `iy repo list, use, show, add, remove`, `iy formats`, `iy database [use FILE]`, `iy remove KEY` | ✅ | the repositories in Python's order, the catalog read from the network and kept a day in repos/ (the same file), user_repositories.json; a ready database checked and put in place at the next start, the old one kept as isnady.<date>.bak.db |
| `iy database download [--check]` (DB-READY, 0.7.5) | ✅ | isnady-data's database.json read (`ISNADY_DATABASE_INFO` for another), the zip downloaded into the data folder as it comes, its size and sha256 checked, staged and put in place; the same words, the same exit codes and the same databases left behind for a good file, a wrong sha256, a wrong size, a newer schema, a missing database.json (`tools/parity_ready.py`, 11 of 11) |
| `iy import tusi_fihrist`, `tusi_rijal`; narrator identity (0.7.6) | ✅ | al-Tusi's Fihrist and Rijal read as the Python isnady reads them (the same 910 and 6,429 entries, the same verdicts); the Shia names looked up in al-Najashi, then the Fihrist, then the Rijal; Ibn Hajar's spelling notes left out of the names; a kunya, a nisba, an ism with its nisba found inside the names; al-Saduq's father — on the full isnady-data every table the same, 758,582 links with the same narrator, confidence and candidates |
| narrator identity (0.7.7): the father from the son's nasab, the son with his father, the bare names by their neighbours | ✅ | the same weighing of the father's entry, the same pairs of son and father, the same *tamyiz al-muhmal* (read from data/isnad_parser.json) — on the full isnady-data every table the same, 758,849 links with the same narrator, confidence and candidates |
| `iy guess [on\|off]`, Tools → Narrator Guesses (isnady's Own Inference); the narrators by the rijal works' words alone by default (0.7.8) | ✅ | the same words, the same dialog; with the guesses off and on every table the same on the full isnady-data; each guessed narrator marked "≟ isnady's guess" in the chain, its reason in the tip |
| `iy narrator-rules [set … \| reset …]`, Tools → Narrator Identification: every way of identifying, its parameters and what it decided (0.8.0) | ✅ | the same words, the same dialog; the values kept in the database and read by both; with the defaults and with the ways changed every table the same on the full isnady-data |
| al-Kashshi's *Ikhtiyar* (`iy import kashshi`, the catalog), its men and the Shia chains read with it (0.8.1) | ✅ | the same sections, men, reports and links on the full isnady-data, guesses off and on |
| The rest of the Four Books — al-Saduq's *al-Faqih*, al-Tusi's *al-Tahdhib* and *al-Istibsar* (isnady-data, from OpenITI) — and their chains: "وروى حريز عن …", "فأما ما رواه …", "ما أخبرني به الشيخ …", "وسأل محمد بن مسلم أبا جعفر" (0.8.2, isnady-isnad-16) | ✅ | the same hadith, chains and links on the full isnady-data |
| al-Saduq's roads from his Mashyakha at the end of *al-Faqih*, drawn at the head of the chains that name the man he took the hadith from: his first road, "بهذا الإسناد" as far as the man (0.8.3, isnady-isnad-17) | ✅ | the same roads, links and narrators on the full isnady-data |
| SR4: the same name in the other Shia rijal works, side by side on the narrator's page (0.8.4) | ✅ | the same entries, `iy narrator NAME --limit 1` |
| al-Kashshi's reports read as a Shia book (`kashshi`, 0.8.4) | ✅ | the same chains and narrators |
| BIO2b: a narrator's entry in al-Dhahabi's Siyar, by the rule of the huffaz (0.8.4) | ✅ | the same 800 narrators, `iy life NAME` |
| ST7-L: the common link of a hadith's narrations (0.8.4) | ✅ | `iy common-link BOOK NUMBER`, the Isnad Chains page |
| The compilers' own teachers at the head of their chains: al-Saduq's father in al-Faqih, al-Mufid in al-Tahdhib and al-Istibsar (0.8.5) | ✅ | the same narrators on the full isnady-data |
| al-Tusi's roads from his Mashyakha at the head of the chains of al-Tahdhib and al-Istibsar (isnady-isnad-18, 0.8.6; the text in isnady-data beside each book) | ✅ | the same chains and narrators on the full isnady-data, `iy chain istibsar 1:1004` |
| A Companion's entries in al-Isaba and Usd al-Ghaba on his life card (0.8.6) | ✅ | the same 190 and 202 Companions, `iy life NAME` |
| `iy common-link BOOK`: the common link over a whole book (0.8.6) | ✅ | the same counts and narrators |
| Names in Latin letters: "الشيخ", "ابن" inside a name, the words of al-Tusi's roads (0.8.6) | ✅ | the same English and Turkish chains |
| `iy catalog list, updates, languages, remove, add, delete` | ✅ | each book by kind and road with what of it is imported; what is new or changed in the repository (the same imported.json); a language taken out of every book; user_sources.json written as Python writes it |
| `iy catalog import [ID \| --all]`, `update`, `languages add`, `iy import FORMAT LOCATION`, `iy quran download`, `iy quran editions` | ✅ every format: `isnady`, `isnady-sahifa`, `taqrib`, `najashi`, `openiti-work` (with the entries the written lives quote, sources/siyar.db and tadhkira.db), `isnady-quran` (sources/quran.db), `fawazahmed0`, `table` (CSV or JSON, in parts) | with `--language`, `--repo`, the credentials (asked, never stored), the repository's moved book and the origin when its copy cannot be read, the books downloaded ahead, the note of an import cut short; then the search index, the chains and the narrators once (the years of death read again when the rule changed, `rijal.fix_death_years`). Imported by both into empty folders, every table is the same row for row, the databases beside it too, and imported.json (`tools/parity_db.py --import`): the whole of isnady-data in Arabic (49 sources, 371,319 of 524,826 links identified), books of fawazahmed0, hadith-json, Thaqalayn, LK and Open-Hadith-Data |
| `iy bookmark list, folders, add, remove, export, import` | ✅ | `--folder`, `--title`, `--note`; the same bookmarks.json |
| `iy term [NAME]`, `iy learn [ARTICLE]` | ✅ | `--search`, `--lang`, `--width`; the articles' numbers counted live |
| `iy cache info, clear`, `iy log …`, `iy shortcut` | ✅ | the same cache folder, the same log file (one log for both), the shortcut of the window `isnady-rs` |
| `iy reset settings, books, all` | ✅ | the books out of the database with the search index made again, then the settings, the bookmarks and the downloaded catalogs |
| `iy export WHAT … --format F --output FILE`, `iy export --list`, `iy import-data WHAT FILE…` | ✅ | every kind and format of the Python isnady, the files compared by `tools/parity_export.py` (114 cases: byte for byte, zip entry by entry, SQLite table by table). `--format pdf`: isnady's own PDF writer (`pdf.rs`: Amiri embedded, the Arabic shaped by rustybuzz, the bidirectional order, searchable text), laid out as the Python page (`document_html`, `table_html`) lays it out; the Python isnady has Qt draw the same page, so the two are compared by being written |
| `iy ai build`, `iy ai status`, `iy tahric BOOK NUMBER` | ✅ | takhrij and the meaning index built the same, array for array (`ai/lsa.npz`, `lsa.vocab`, `lsa.json` apart from the time): both programs learn the concepts by the same subspace iteration from the same start (LSA3); each reads the other's index (`tools/parity_ai.py`) |
| `iy doctor [--fix --yes --offline]`, `iy update [--check --yes]` | ✅ | each program's report takes in the other's: `iy-rs doctor` prints cargo's copies and what `iy doctor` says of pip's, `iy doctor` the reverse; `--fix` and `update` bring both up to date, `update --check` shows both (cargo's copies: `.crates2.json`, PATH, crates.io) |

## The window

| | isnady-rs |
|---|---|
| The window itself: `isnady-rs` (Tauri 2) | ✅ the sidebar of the Python window in its order, its themes (system, light, dark, paper, slate, emerald, midnight, contrast, garden, sky, starry), the interface in English, Turkish and Arabic (right to left) from the same catalogs, Amiri for the Arabic. The pages are drawn by the system's web view, so Arabic renders exactly. |
| The menu bar and the sidebar | ✅ File, Edit, View, Tools, Help with every item, separator, shortcut and letter of the Python window; Back and Forward; the sections in the order chosen with their signs; the Interface and Content buttons; the footer. Working: Data Sources, Open Data Folder, Profiles (switching), Quit, Find, Copy, Back, Forward, the sections, Interface Language, Content Languages, Theme, Reading Text Size, Full Screen, Export, Import (the files chosen in the system's own dialog, as in the Python window), Tools → Build AI Indexes, Help → Check for Updates and Check Installation (with Update), File → Profiles (new, rename, delete, export, import), Search Tips, Keyboard Shortcuts, Licences, the links, About. |
| Search | ✅ as the Python page draws it: ⌂, what is searched (Hadith, Narrators of both traditions or one, Scholars), the words, Match, Whole words only, the books (Sunni, Shia, other; ticked), the grades (Sunni and Imami scales, every grader agrees, the two Sahihs), the languages (and those the data repository has more of), the chapter chosen, the count and time, the welcome with its examples and the recent searches, nothing found (and why), 25 more at a time. Each hadith as its card: ☆ bookmark (the same bookmarks.json), In its book, View chain, Also narrated in, Verses it names, the chain right to left with every narrator, his verdict and the words in Turkish and English under each name, the grades, the texts in the content languages (the others folded), the right-click menus. Each narrator and scholar found as his card (the name he is known by and its Arabic, his full name, tradition, rank with its Arabic, tabaqa, death, how often in the chains, close spelling or weaker match with the words matched, Open in Narrators; a scholar's roles and works), the weaker matches under their own heading, more as asked for. Export these results and Export on a card open File → Export with the words and the choices of the page. By meaning: the closeness on each card, the index older than the data said, Build the meaning index now when it is not built. |
| Isnad Chains | ✅ as the Python page draws it: the book list (Sunni and Shia apart under their headings), 📖 From the contents… (the chapters as a tree, the hadith of a chapter with the start of their text and how far each chain was read, a word looked for among them), Random hadith; the number with the book's last number, the numbers that begin with what is typed, the arrow keys and the mouse wheel, Show chain, ⏮ ‹ › ⏭ and the hadith's place in the book; a number the book does not have (how it writes its numbers, its range, the nearest); the overview (per book: chains read, split, reaching the Prophet or a Ma'sum, narrators per chain, identified, and why the rest were kept whole; a book opens its first chain); a hadith: what the page says first about it, each chain as a timeline from the compiler's book (opening it in Books) to whom it reaches, node by node (the term and its meaning, the name as written and its reading, the narrator in the rijal work with his verdict, rank, tabaqa and death — opening him on Narrators — or why he is not identified, a name to look for on Search), tahwil meetings, al-Kulayni's groups, raised and cut chains, the Arabic with the chain in lighter ink, the chain in words in Turkish and English. The Prophet ﷺ or an Imam at its end opens the Genealogies |
| Books | ✅ as the Python page draws it: the shelf (Sunni, Shia, all; by kind), a book's contents as a tree, a chapter read in its own order (the hadith as Search draws them, the sira's sections, the lives of the tabaqat, the rijal entries, cross-references; more as you read), ⏮ ‹ › ⏭ through the chapters, the hadith number, where you left each book, 🔖 Markers, Search in this chapter, the right-click menus; a hadith, a person or a chapter opened at its place from the other pages. |
| Hadith Scholars | ✅ as the Python page draws it: All / Sunni / Shia / Huffaz, the scholars by role; a scholar's name card, life, books, his collection, grades and agreement, verdicts, as bars; al-Dhahabi's huffaz by generation, the book at a glance, a hafiz with his Taqrib entry and his entry in the Tadhkira |
| Companions and the Household | ✅ as the Python page draws it: Sunni / Shia, the groups, a group's members two to a row (In the family tree opens the Genealogies) and the hadith that name it |
| Sira | ✅ as the Python page draws it: the timeline, the events by period, an event with its chips, text, verses, Ibn Hisham's chapter and the hadith of its phrase, ‹ ›. a verse opens the Qur'an reader |
| Genealogies | ✅ as the Python page draws it: the prophets, Quraysh, a narrator's family, his line of learning — dragged, zoomed, clicked; the box's names, line, notes, life, the hadith that name a prophet, ☆; find, ★ the famous Companions |
| Written sources | ✅ as the Python page draws it: the two roads, the sources by layer with their counts, a source with its text and its hadith (Hammam's with their parallels), counted in the background |
| The Qur'an (in Books) | ✅ as the Python reader draws it: the suras, a sura with its verses, translations and the hadith that name each verse, the search; the verses a hadith or an event names open it. downloading the translations (Data sources → the Qur'an's card) |
| Edit → Preferences | ✅ Themes, Reading text, Colours, Interface, Sidebar, Books and languages, Data sources, Reset (the settings, the books, everything) |
| Tools → Clear the Cache, Create Desktop Shortcut; Help → Log | ✅ |
| Tools → Rebuild Search Index, Read Chains Again, Identify Narrators Again | ✅ in the background, the window staying usable, saying what it does at its foot (search_page.rebuild_index, rebuild_chains, identify_narrators); a search shown is run again on the new index |
| Bookmarks | ✅ as the Python page draws it: the folders, the bookmarks with their kind, detail, folders and notes, dragging onto a folder, every menu, Open where it belongs. Export / import open File → Export, Import on the bookmarks. |
| Learn | ✅ as the Python page draws it: the glossary in colour in three languages, the chips, the list, a term's card; History and method with its live numbers |
| Narrators | ✅ as the Python page draws it: All / Sunni / Shia, the overview of each road, the search as you type (the famous ones by any spelling first), ★ the famous ones group by group, the filters (generation, Ibn Hajar's rank or the Imami assessment, the six books by Ibn Hajar's marks) with Clear filters, the list 200 at a time and the next ones at its end, its right-click menu; a narrator: the name card (the name he is known by, the parts of his name, ☆), his life (written, or read from the data; the classical entry when downloaded), what the critics say (the entry as written, every verdict with the glossary on the hover, tabaqa, death, Open his entry in the book, Ibn Hajar's marks opening their books), teachers and students, the compilers, the hadith (each opens its chain). |
| Statistics | ✅ as the Python page draws it: the books, the nine sections with every finding, its plain words, chart, figures on hover, How to read it and Save as CSV; Recompute; Export as a web page, CSV files, JSON. PDF, a picture (PNG, SVG) and Excel too: a finding, a section or all of them, each drawn as the page draws it |
| Data sources | ✅ as the Python page draws it (Preferences → Data sources, File → Data Sources…): the repository chosen with where its catalog came from, Refresh, a folder or an address added, Remove from list, Use the default; the books by kind and road, each card with its tags, what it is, its languages, what of it is imported, Remove data, Open in Books; Get updates (what changed); the languages for every book (Remove from every book); your own sources (Add a source…, Delete from list); the data folder (Open, Change…, Use default, Download the ready database…, Use a ready database… in the system's own file dialog). Import, Update, Import all (in the languages ticked on each card), Get updates, Add to every book, in the background with what it does said under the repository, the credentials asked; the Qur'an's card (its languages ticked) and **Translators…** (the translations of 98 languages, isnady-data's first); in the Qur'an reader ➕ Translations…, Download {language}, Download the Qur'an |
| The first start (FR1) | ✅ as the Python window asks it: no book yet → Import the books? with the hadith books, the rijal works and the languages of Import all, and, when isnady-data has a ready database this isnady can open, Download the ready database (its date, books, hadith, narrators and size); Import all and the download run in the background, said at the foot of the window; after the download, Quit isnady now? (DB-READY, 0.7.5) |

## The core

| Module (Python) | isnady-rs | |
|---|---|---|
| `isnady.data.paths` | ✅ `paths.rs` | |
| `isnady.core.normalize` | ✅ `normalize.rs` | same rules, `NORMALIZER_VERSION` 1: the search index the Python isnady builds is read as it is |
| `isnady.core.search` | ✅ `search.rs` | the grades and chapters filters too (`grades.rs`, `works::hadith_under`) |
| `isnady.core.grades` | ✅ `grades.rs` | |
| `isnady.core.bookmarks` | ✅ `bookmarks.rs` | the whole store: folders, paths, filing, merging, the references of every kind |
| `isnady.core.sira` | ✅ `sira.rs` | the events from the Python isnady (`data/sira.json`) |
| `isnady.core.genealogy` | ✅ `genealogy.rs` | the written trees and the words for the prophets from the Python isnady (`data/genealogy.json`) |
| `isnady.core.learn`, `learn_history` | ✅ `learn.rs` | the terms and articles from the Python isnady (`data/learn.json`) |
| `isnady.core.quran` | ✅ `quran.rs` | the marks, the suras, editions, verses, search, the translations shown; downloading (`fetch`, `catalog`) |
| `isnady.core.sahifa` | ✅ `sahifa.rs` | the sources from the Python isnady (`data/sahifa.json`); `write_work` in `sources/importers/sahifa_book.rs`. `export` (isnady-data's books of the written sources) the same |
| `isnady.core.formats`, `isnady.core.transfer` | ✅ `formats.rs`, `transfer.rs` | tables (JSON, JSON Lines, CSV, TSV, XLSX, Markdown, HTML, text, SQLite), documents (HTML, Markdown, text, EPUB, DOCX, PDF), graphs (GraphML, GEXF, JSON, CSV), the isnady book, the profile and the backup; every import. |
| `isnady.data.importers` (all seven), `isnady.core.imports`, `isnady.data.fetch` (credentials, downloads ahead), `isnady.data.db.connect` (made or upgraded at the first open), `isnady.core.rijal` (ranks, tabaqat, years of death), `isnady.core.shia_rijal`, `isnady.core.source_entries` (store), `isnady.core.quran` (fetch, catalog) | ✅ `sources/importers/`, `sources/imports.rs`, `sources/mod.rs`, `db.rs`, `rijal.rs`, `quran.rs` | |
| `isnady.core.log`, `cache` (info, clear), `reset.settings`, `shortcut` | ✅ `log.rs`, `cache.rs`, `config.rs`, `shortcut.rs` | the counts are kept in memory (not in cache/*.json) |
| `isnady.core.takhrij`, `isnady.core.semantic` | ✅ `takhrij.rs`, `semantic.rs` | build, status, related; tokens, the index (numpy's .npz read and written), search, `top_right_vectors` (LSA3) |
| `isnady.core.books` (order, active books) | ✅ `books.rs` | |
| `isnady.config` (settings, state), `isnady.core.profiles` | ✅ `config.rs` | every setting, validated; profiles made, renamed, deleted, exported and imported (data/settings.json) |
| `isnady.data.paths.relocate` | ✅ `paths.rs` | |
| `isnady.data.db` | ✅ reading schema 8 (`db.rs`) | creating and upgrading stay with the Python isnady |
| `isnady.core.isnad` (the stored chains, reading aids, the chain in words), `tahwil_meet.meeting` | ✅ `isnad.rs` | the parser itself: ✅ `reader/` (`sunni.rs`, `shia.rs`, `store.rs`; Python's `re` read as Python reads it: `reader/pyre.rs`) |
| `isnady.core.names` (names in Latin letters), `names_lexicon` | ✅ `names.rs` | the word list itself is read from the Python isnady (`data/tables.json`) |
| `isnady.core.narrators.describe`, `known_aliases`, `links_ready`; `rijal.display_name`; `name_parts` (the name he is known by) | ✅ `narrators.rs` | the matcher and `tahwil_meet.join`: ✅ `reader/matcher.rs` |
| `isnady.core.traditions`, `companions` (what a chain needs of them) | ✅ `isnad.rs` | |
| `isnady.core.works`, `titles`, `chapters` (the reader's tree, book and chapter titles in the interface language, the tables of contents of Musnad Ahmad and al-Darimi) | ✅ `works.rs` | building the trees (A1) |
| `isnady.core.readmarks` | ✅ `readmarks.rs` | |
| `isnady.core.narrators` (search_persons, describe, relations, hadiths_of), `famous` | ✅ `people.rs` | the famous ones' spellings come folded from the Python isnady (`data/tables.json`) |
| `isnady.core.narrators` (browse, find, find_more, _closeness, _part_closeness) | ✅ `narrators.rs` | `difflib.SequenceMatcher.ratio` ported letter for letter (`difflib.rs`) |
| `isnady.core.name_parts` (parse, present) | ✅ `name_parts.rs` | |
| `isnady.core.lives` (written, view, read, life, find), `source_entries` (reading an entry, downloading a work), `huffaz.of_key` | ✅ `lives.rs` | the lives come from the Python isnady (`data/lives.json`) |
| `isnady.core.narrators.overview`, `browse`'s filters | ✅ `narrators.rs` | |
| `isnady.core.scholars` (the register, roles, search, named, as_narrator, short_name, name_view, present, compiler_stats, grader_stats, critic_stats) | ✅ `scholars.rs` | the register is read from the Python isnady (`data/tables.json`); kept while the database is unchanged (`cache.rs`, as core/cache.py in memory) |
| `isnady.core.huffaz` | ✅ `huffaz.rs` | the index from the Python isnady (`data/huffaz.json`) |
| `isnady.core.sahaba` | ✅ `sahaba.rs` | the groups from the Python isnady (`data/sahaba.json`) |
| `isnady.core.stats_corpus`, `stats_graders`, `stats_models`, `stats_lab`, `stats_words`, `stats_jobs` | ✅ `stats/` | Python's random, sum and lgamma as CPython has them; the results in derived/*.json, read by either program |
| anything not named above | — | each found difference is fixed on both sides (A0–A5 closed the list) |

## How parity is kept

- **The same number.** `tools/bump_version.py X.Y.Z` here and `tools/bump_version.py X.Y.Z` in isnady, in the same
  release. The tag `vX.Y.Z` is pushed to both repositories.
- **The same answer.** `tools/parity.py` runs every case with both programs on the same data and compares what they
  print. Only the time a search took is left out. The **Parity** job of the one Release run does it before every
  release (and CI on a pull request). It imports a few books with the Python isnady of the same tag, then compares. A release is not built when
  they differ.
- **One rule, two places.** A rule changed in one isnady is changed in the other in the same release. Where Python
  left a choice open, both now make it the same way (0.7.4: spellings of equal frequency are ordered by the word,
  in both).
- **The same word lists.** The names list, the Companions' names, the Ma'sumun, the transmission terms, the
  Turkish of the chain's words and the patterns that cut a name are not copied by hand: `tools/gen_tables.py` writes
  them from the Python isnady into `crates/isnady-core/data/tables.json`, and the Parity workflow checks with
  `--check` that they are still the Python isnady's.
- **The same README.** isnady-rs's README is isnady's README, word for word, under a head of its own
  (`tools/sync_readme.py`).
- **The same places.** The Python isnady is on PyPI and npm, its portable applications in its GitHub Releases.
  isnady-rs is on crates.io (`isnady-core`, `isnady` → `iy-rs`, `isnady-gui` → the window) and in its GitHub Releases:
  the window's installers and portable copies for Windows (-setup.exe, .msi, portable .exe), Linux (AppImage, .deb)
  and macOS (.dmg, the .app zipped; Apple silicon and Intel), `iy-rs` for each, `SHA256SUMS.txt`. Both are published
  by their workflows for every tag, only when every build succeeded; CI bundles the window on the three systems for a
  pull request or when run by hand, and the Release run builds every bundle before it publishes anything.
- **The same ready database.** `tools/parity_ready.py` makes a ready database and wrong ones beside it, and both
  programs download them into empty folders: the same words, exit codes and databases.
