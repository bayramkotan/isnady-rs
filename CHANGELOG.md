# Changelog

isnady-rs carries the same version number as the Python isnady (github.com/bayramkotan/isnady): each release of one
is a release of the other. The text of each GitHub Release is taken from its section here.

## [Unreleased]

- As isnady: Kotan Tech's new logo beside Kotan Tech in About (ui/img/kotan-tech.png).
- As isnady, the audit of 2027-01-02: works::clean_title takes OpenITI's marks ("PARATEXT|", "EDITOR|",
  "### || CHECK …") out of the chapters' names, in a book's chapters and in the chapter names of the search; a chapter
  with nothing in it is not listed; search::stray_text leaves out of a hadith a translation that is only its number
  ("H15", "1.") and an Arabic that is a dash, a letter or a chapter's mark, and shows an Arabic text kept under a
  translation's name as the Arabic when the hadith has no other; rijal::KNOWN_YEARS, death rule 6: 'Asim b. Damra and
  Safwan b. Muhriz died in 74, Hiql b. Ziyad in 179, 'Abd al-Rahman b. al-Qasim in 191, not a century later.
- The catalog's data: Sa'id b. Mansur d. 227, Yahya b. Sallam d. 200, al-Sahmi d. 427; al-Daraqutni's al-Ru'ya is
  الرؤية. tables.json and isnad_parser.json written again from isnady (the death rule).

## [0.8.59] — 2027-01-01

- **The counts kept on disk (Bayram, 2027-01-01: "islenmis bilgiye yogunlasalim … Hicbirseyi hesaplamasin
  gerekmiyorsa").** isnady-rs kept its counts in memory only and counted them again at every start. cache::kept_disk
  keeps them in cache-rs/<name>.json in the data folder with the database's stamp, read from there at the next start
  while the database is unchanged: the grades, the books and their languages, the verses the translations mark, the
  written sources, the Sira's events and the family edges (the written sources 12.7 s → 0.09 s at the second start on
  a full database). A database in memory is kept in memory only; clearing the cache deletes the files too.
- Released together with isnady 0.8.59.

## [0.8.58] — 2027-01-01

- **Every book with its work in openislamicrepo, as isnady 0.8.58 (Bayram, 2026-12-27: "tum kitaplari/datalari OIR
  ID ile beraber (hatta linki ile beraber) ver").** isnady-core's new `oir` module reads data/oir.json, the same
  table as the Python isnady's assets/oir.json: each book's permanent OIR ID (oir-000023) and page
  (https://openislamicrepo.com/oir-000023), 427 of the 473 books and works. `iy-rs book` shows each book's ID,
  `iy-rs book KEY` its ID and link, `iy-rs book --json` both; the new `iy-rs oir` lists them (`--missing`,
  `--json`). In the window, a book's right-click menu opens its OIR page or copies its ID and link.
- **The narrator's name card: a long lineage no longer squeezed**, as isnady 0.8.58: the readings and the Arabic share
  the width and each wraps, every part kept whole on its line.

## [0.8.57] — 2026-12-27

- **The libraries GitHub's Dependabot warned about, brought up to date (Bayram, 2026-12-27: "bu nedir? isnady-rs
  icin" ... "duzelt").** zip 0.6.6 → 9.10 (the zip advisories of 2026: a zip whose two headers name different files,
  GHSA-m665-v7pm-7grj, critical, and an AES entry whose check was skipped when the archive ends early, moderate; fixed from 9.0.5 and 9.0.0): every zip
  isnady writes (Word, EPUB, the profile, the vectors) and reads (packs, books, the profile, the vectors) goes through
  the new interface, a name the archive cannot give is passed over or reported; deflate only, through flate2 and
  zlib-rs. rpassword 7.3.1 → 7.5 (the password partly shown when its input is cut short, low). cookie 0.18.2 → 0.18.4
  (private cookie nonces repeated after a fork, moderate; it comes with Tauri). The fourth, glib 0.18 (moderate, an
  iterator of GVariant strings), comes with Tauri's GTK on Linux and is fixed only in glib 0.20, which Tauri 2 does
  not take yet: isnady never makes that iterator; it goes when Tauri moves.
- The least Rust version is 1.89 (zip 9 asks for it), and the code reads as that Rust would write it (clippy:
  repeat_n, is_none_or, is_multiple_of and the like).

## [0.8.56] — 2026-12-26

- **The Roads open at once, as isnady 0.8.56 and isnady-mobile 0.4.38 (Bayram, 2026-12-26: "yollar gibi sikintilari
  da bitirelim").** After the window opens, the chains brought up to date make the roads index once ("Preparing the
  roads…", about 20 s): road_paths (each hadith's counted chains), road_first (its first chain, with the written name
  where the tree shows it) and road_kattani (the first of al-Kattani's entries its Arabic text has, found in every text
  at once with Aho-Corasick). The Roads card, the common link and the isnad tree read them in one small read each; the
  stamp in core_meta (road_index) makes them again when the chains, the texts or the identification of the narrators
  change, and until then everything is read as before. The results are the same either way; the Python isnady makes
  and reads the same tables, byte for byte.

## [0.8.55] — 2026-12-25

- **Learn: a term or an article picked in the list opens again (Bayram, 2026-12-25: "isnady rs de Lean de soldaki
  konulardan hicbirini secemiyorum. bundan dolayi sagdaki yer dolmuyor").** The log window (logview.js) kept its state
  in a global named LV, the name of the interactive plates of 0.8.52 (learnviz.js, window.LV): the later scripts saw
  the log's LV, LV.TERM_PLATE was undefined and every card stopped before it was drawn, so the right side stayed
  empty. The log's state is LOGV now, and the card reads the plates from window.LV. Checked in a browser with every
  term of the list: the card and its plate are drawn, a click on the list opens the term.
- **Actions: a busy or broken Mac no longer turns a release red (Bayram, 2026-12-25: "macos islemcileri gectigimiz
  (mesgul olduklarinda) lutfen actions altinda kirmizi durmasin, sonra kafam karisiyor").** The Mac (Apple silicon and Intel), its tests too, is built after the
  release and added to it: nothing waits for it, and each of its steps may fail with a warning instead of an error.
  The repository variable SKIP_MACOS=1 leaves the Mac out altogether.

## [0.8.54] — 2026-12-25

- **Performance, as isnady 0.8.54, the results the same.** Search: the index-only words in one MATCH, the texts not read
  when the index's answer is the exact one, texts_hadith_of placing the texts found in their books (a common word:
  0.45 GB read → 21 MB); a phrase's pattern made once, not once per text (a phrase of common words: minutes → seconds).
  The Roads pane: the sensitivity counts only the knots above the one changed (strength::reach_with), the books'
  priors kept on disk (cache/rs-strength-priors.json). Narrators: the names' index made once while person_names is
  the same (a narrator search 70 ms → 14 ms), the narrators' list counted once per filter while the database is the
  same; works::ready answered once.

## [0.8.53] — 2026-12-24

- **The Roads pane is fast, as isnady 0.8.53:** the books' priors of the weighing kept while the database is unchanged
  (strength::prior_kept, cache::kept) — a hadith's weighing in milliseconds instead of a few tenths of a second, the
  figures to the digit.
- **The search index comes ready with the packs:** sources::packs::apply takes a pack's normalised texts (`_norm`) into
  the index as they are (search::adopt_norm), so Get updates does not normalise them again. Tested
  (search::tests::adopt_norm_takes_a_packs_texts).

## [0.8.52] — 2026-12-24

- **Learn in fifteen languages with interactive plates, as isnady 0.8.52.** learn.json taken again from isnady's: the 9
  articles, their diagrams, captions, timeline and labels in all fifteen languages of Learn. The figures and the
  pictures of Basitçe in every one of them (ui/img/learn/<theme>/<lang>), the reader's language or English.
- The plates (ui/learnviz.js, ui/learnviz.css, the same files as isnady.net's, words in ui/img/learn/viz/<lang>.json):
  where the chain breaks, how many carry it, the five conditions of sahih, whose words, a road link by link and two
  roads together, the eight ways of receiving, the timeline — at the sections of the articles they explain and under
  the 54 terms they show; a term named in a plate opens in Learn. Persian and Urdu articles read from the right.
  Released together with isnady 0.8.52.

## [0.8.51] — 2026-12-24

- **Learn → Basitçe in every language, as isnady 0.8.51.** learn.json taken again from isnady's: the plain words of
  the 81 terms and the 9 articles in German, French, Spanish, Portuguese, Russian, Indonesian, Malay, Urdu, Bengali,
  Persian, Azerbaijani Turkish and Uzbek besides Turkish, English and Arabic; the pictures still in those three, the
  English ones for the rest. Learn's headings without spaced letters in Arabic, Urdu, Persian and Bengali (app.css).
  Released together with isnady 0.8.51.

## [0.8.50] — 2026-12-23

- **Learn → Basitçe (In simple words), as isnady 0.8.50.** Above "In short" on each of the 81 terms, the term in
  everyday words with its picture (isnady's tools/learn_simple.py, ui/img/learn/<theme>/<lang>/simple/), and a Basitçe
  paragraph under the lead of each article; `learn_term` and `learn_article` carry `simple`. Turkish, English and
  Arabic; the other languages show the English for now. The headings in Turkish and Azerbaijani with the dotted
  capital (BASİTÇE). Released together with isnady 0.8.50.

## [0.8.49] — 2026-12-23

- **The isnad tree without the wait, as isnady 0.8.49.** Each link's "met in n chains" searched the 3.8 million
  links once per link (12 s on a cold disk); every pair of narrators is now counted once in one ordered read
  (`isnad::pair_counts`, kept while the database is unchanged), started beside the window a few seconds after it
  opens; until then a link counts its own two narrators as before. Released together with isnady 0.8.49.

## [0.8.48] — 2026-12-23

- **The Books page as the phone has it, as isnady 0.8.48.** The hadith collections alone on their shelf, Sahih
  al-Bukhari first; the Qur'an on a shelf of its own; the written sources, the rijal, the sira and the tabaqat on
  "Rijal & Sira"; under every book its translations, the reader's language first ("Translations: TR EN BN …").
  `books::languages_of`, the `langs` of `books_shelf`; ui/books.js. Released together with isnady 0.8.48.

## [0.8.47] — 2026-12-23

- **Numbers written as the interface language writes them, as isnady 0.8.47.** The window's counts carry the
  thousands and decimal marks of the interface language (395.923 in Turkish, 395,923 in English): `num()` and the
  `{n:,}` of the translated texts (ui/app.js), every `toLocaleString` of the window.
- **The books in the order a reader looks for them, as isnady 0.8.47.** In each road the canon, the well-known
  collections, then the rest by name, and the books with a translation in the interface language before those
  without (`books::KNOWN_SUNNI`, `KNOWN_SHIA`, `read_keys`). al-Nasa'i's al-Sunan al-Kubra is no longer ranked with
  his Sunan (only a second edition stands beside its book). Released together with isnady 0.8.47.

## [0.8.46] — 2026-12-23

- **One way of counting the books, as isnady 0.8.46 (NUM1).** The Books page's hadith shelf counts its 166 hadith
  collections, as the home page (it said 192, with the seven books of sira and shama'il that are among the 282 works,
  the written sources, the rijal and the tabaqat); the seven are on the works' own Sira shelf, so the works' shelves
  add up to 282 and all the shelves to 448. Released together with isnady 0.8.46.

## [0.8.45] — 2026-12-23

- **A window that no longer waits behind one connection (PERF4, 2026-12-23: "sürekli takılıyor … yeni kitaplar
  mahvetti").** Every command of the window read the database through one connection behind one lock: a slow read —
  a narrator of 37,000 hadith, a first count — made every other command wait, the page being scrolled and the one
  being opened included. The window keeps a few connections now, and each command takes one of its own.
- **What grew with the books, made small again (as isnady 0.8.45).** The list of the books was counted again —
  every hadith of 448 books, half a second — each time anything asked for it (the books' order, the search, the
  lists): it is kept while the database is unchanged. The database's stamp, which tells whether a kept value is still
  right, counted 3.8 million links each time a value was read (0.1 s): it is read again only when something was
  written, and a value counted on one connection is the window's on every other. The books' reading order is a small
  table of the connection, not a CASE of 448 branches tried for every row (a narrator's hadith 0.78 s → 0.15 s). A
  prophet's hadith in Genealogies are read at once with their texts, not one more query per hadith (1.9 s → 0.36 s,
  then kept). A narrator's teachers, students and hadith are kept. The overview of Chains is one table, the Sunni and
  the Shia books apart, sortable by any column, with a field to find a book, as in the Python window. Released
  together with isnady 0.8.45.

## [0.8.44] — 2026-12-22

- **A window that does not freeze while the library answers (2026-12-22: "çok kasıyor, hem Python hem Rust" — while
  scrolling, on opening a page and while searching, since the 448 books).** Tauri runs a command that is not marked
  async on the window's own thread: every search, every book, chapter, narrator, chain and statistics page held the
  window — no scrolling, no typing, no drawing — until the database had answered (a search of the whole library
  takes a second or more). The 56 commands that read the database (`with_db`) now run beside the window
  (`#[tauri::command(async)]`); the window keeps scrolling and typing while they work. Released together with isnady
  0.8.44.

## [0.8.43] — 2026-12-22

- **Isa's mother, the Prophet's daughters (2026-12-21: "seçerelerde İsa a.s.'ın babası Meryem diye görünüyor").**
  The women of the written trees are marked as women (`assets/genealogy/trees.json` "female": Maryam, Zaynab, Ruqayya,
  Umm Kulthum, Fatima; `genealogy::Node::female`): Genealogies says "Daughter of Muhammad ﷺ" for the daughters of
  the Prophet ﷺ, where it said "Son of", and Isa stays "Son of Maryam". In fifteen languages.
- **The library at a glance, as the Python isnady 0.8.43.** The start page has a card for the library: 395,923
  hadith, 166 hadith books, 17,930 narrators large, and under them, small, the 282 works with their 382,416 reports,
  counted apart and said why, and the totals, 448 books and 778,339 texts; "What are the works?" opens Learn → Kinds
  of books. The interface catalogs from the Python isnady. The README has the table The library in numbers.

## [0.8.42] — 2026-12-21

- **The shelves, as the Python isnady 0.8.42 (2026-12-21: "tamam o zaman yeni sürümü yap. Lütfen tüm her şeyi
  güncelle").** isnady-rs reads the works beyond the hadith collections from isnady-data's `catalog.json` (`works`:
  the sciences of hadith, 'aqida, fiqh, tafsir, the sciences of the Qur'an, history and lives, zuhd, language and
  letters), each with its genre, tags and whose word each report is, and keeps for every book its shelf, genre, tags
  and road in `collection_groups` (`sources::catalog::set_groups`, `sync_groups` after every update); a work in
  several files is read whole (`isnady_book`). **Books** has a **Shelf** list and the roads Sunni, Shia, Zaydi and
  Ibadi; a shelf of works stands genre by genre, a row names its genre and shows its tags. **Data sources** has
  every shelf, the roads it has and its works genre by genre. **Search** has *All reports / Hadith / Athar* beside
  Books, the book picker lists the Zaydi and Ibadi hadith and every shelf of works (folded), with *Other works*;
  `iy search --shelf fiqh --words-of hadith`; the exported results say which. `iy learn booktypes` and the Learn
  article *Kinds of books* with its two blocks counted here; `iy catalog list` with every shelf and road. The
  grades and the Statistics count the Sunni and Shia hadith collections alone. The library's numbers of today:
  166 hadith collections, 395,923 hadith, and 282 works with 382,416 reports (the status line says so). A ready
  database in parts is joined as it comes, each part checked (`sources::store`), and a sha256 is read a megabyte
  at a time (a 3 GB file was read whole into memory). Parity: the same output as the Python isnady for the new
  cases (`tools/parity.py`).

## [0.8.41] — 2026-12-20

- **isnady ID on every hadith (2026-12-20: "kitaplara isnady ID vermemiz lazım. Yani DOI gibi bir şey" — "Ama bütün
  uygulamalarda olacak").** As the Python isnady 0.8.41: each hadith card shows its isnady ID beside the book's name
  (`MUS.1196.2`), a click opens it at isnady.net/h/<ID>; an ID typed into the search box opens that hadith, in the
  window and with `iy search` (`isnady_core::ids`, `search::search`; `SearchResult::isnady_id`). The books installed
  before the IDs get them from isnady-data's `pack-ids.zip` once per date, at the start and after an import
  (`sources::packs::ids`).
- **The library's numbers of 2026-12-20: 240,739 hadith with their Arabic text (Sunni 190,554, Shia 50,185)**
  (`data/library.json`; 240,726 since 2026-12-10). README: "isnady ID — one name for every hadith".
- **Released together with isnady 0.8.41.**

## [0.8.40] — 2026-12-20

- **The ornaments of an old hadith book, kept quiet (2026-12-20: "desktopda da güzellikler yapmamız mümkün değil
  mi?").** As the Python isnady 0.8.40 and isnady-mobile 0.4.23: a hadith's number in a gilt eight-pointed star
  medallion before its book (`medalHtml`), the Arabic on a leaf of paper under a gilt rosette (`.leaf`), the graders'
  verdict as a seal (`.vpill`: a dashed ring inside its edge, a small star for its dot), rounder hadith cards (18 px).
  Every colour is the theme's.
- **Released together with isnady 0.8.40.**

## [0.8.39] — 2026-12-20

- **The roads' takhrij comes ready from isnady-data (2026-12-20: "tabii desktop için de yap").** The narrations of the
  same hadith across the books were found only by `iy ai build`; they now come as isnady-data's pack-takhrij.zip
  (8.3 MB, 724,254 pairs for the 43 books, matched once where the data is published). After every import or removal
  (`sources::imports::finish`) and once at the window's start, `sources::packs::takhrij` puts in the pairs whose two
  hadith are here, by book and number, in a few seconds. A takhrij built here is kept; the pack's is marked
  (core_meta takhrij_pack) and put in again as books come and go; `takhrij::build` clears the mark.
- **`iy catalog languages add` takes any number of languages** (`iy catalog languages add ben fra ind rus tam urd`); it
  stopped at two.
- **Released together with isnady 0.8.39**, the same change in the Python isnady.

## [0.8.38] — 2026-12-19

- **Get updates brings every language a book has, as in the Python isnady.** sources::catalog::updates offered a
  book's languages only when the repository had added them since the import and the reader already read them
  elsewhere; it now offers every language the repository has for the book and the reader has not, all of them with the
  texts' languages on every language, else the ones chosen (view.content_languages).

## [0.8.37] — 2026-12-19

- **Learn: the 81 terms in all fifteen interface languages, as in the Python isnady.** data/learn.json (written by
  tools/gen_tables.py from the Python isnady) carries every term's name, short and long text and every category's name
  also in German, French, Spanish, Portuguese, Russian, Indonesian, Malay, Urdu, Bengali, Persian, Azerbaijani Turkish
  and Uzbek; the names in those languages sit under a term's `name`, so learn::name reads Indonesian from there and
  not the term's key `id`. The page follows the interface language (English where the glossary has not got it): the
  three language buttons and learn_set_language are gone, as is the remembered learn.language. Persian and Urdu read
  from the right as Arabic does; the card names the term in English and Turkish beside the one shown; search looks in
  every language's names; `iy-rs term --lang` takes the fifteen. The glossary test checks fifteen languages,
  Indonesian, Russian, German and Persian.
- **macOS Apple silicon builds on macos-26:** the macos-15 runner of 0.8.36 was not acquired, and macos-14, tried
  first, is retired (GitHub ended it on 2 November 2026).

## [0.8.36] — 2026-12-18

- **The release of 0.8.35 stopped at its tests: learn::tests::the_glossary still counted seven articles; with How
  isnady weighs a hadith there are eight.** The test counts eight and checks the new figure blocks (block of a
  figure is empty, figure_title in Turkish); tools/parity.py compares `learn weighing --lang tr` too. Everything of
  0.8.35 comes with this release.

## [0.8.35] — 2026-12-18

- **How isnady weighs a hadith: the algorithms in pictures, as the Python isnady 0.8.35.** A new article of Learn →
  History and method with fifteen figures: the identification of a narrator step by step, how often two narrators
  meet, the reliability of Ibn Hajar's twelve ranks, one road and roads that hold each other up, the narrators of a
  book for the men no verdict covers, the range and who decides it, four hadith from Strong to Very weak with their
  trees, and gharib, 'aziz and mashhur counted. The window draws the SVG files of isnady's
  tools/build_learn_figures.py (ui/img/learn, light and dark, ar/tr/en) in place, with its fonts (learn.js
  lnFigures); `iy-rs learn weighing` prints the text and each figure's title, the same as the Python iy (learn.rs
  figure_title). data/learn.json written again by gen_tables.

## [0.8.34] — 2026-12-18

- **A hadith's card with its Chain, Years and Roads, as the Python isnady 0.8.34 and the phone.** Each card of Search
  has four panes, Text, Chain, Years and Roads, each drawn when first opened from the isnad page's own data
  (chains.js hadithPane, yearPoints, yearsSvg; search.js card): the thread with the word of each road, who gave it to
  whom and how often the two meet in the chains of the books (main.rs chain_page: each link's pair count, also on the
  Isnad Chains page); the chain on the years; the strength of its roads in full, the number of its roads and where
  its chains meet.
- **A bar that fills.** Settings → Reset deletes the books in a thread of its own with a bar ("12 of 50"): the window
  no longer stops answering (main.rs reset_data, reset_status; prefs.js resetWait). Adding books fills the bar of Data
  Sources and of the foot of the window (sources_page.rs: the job's step and steps; sources.js srcFill).
  isnady-core: progress.rs, the ticks of the packs, of raw imports, of the search index and of reset_books — heard
  only where a window watches, so what iy-rs prints is unchanged.
- **Favourites on the start page** (main.rs favourites; search.js favouritesHtml) and **"+ Add books" under Books**
  while the library has books this computer has not (main.rs missing_books; frame.js updateAddBooks).
- **The strength card of the isnad page drawn again.** stats.js has a function stTable of its own, loaded after
  chains.js, and it took the place of the strength card's table of ranks: the card of 0.8.33 stopped there. Its table
  is now chains.js stRankTable.
- The words from the Python isnady (gen_tables).

## [0.8.33] — 2026-12-18

- **The strength of a hadith's roads (2026-12-18: "bu hadisin doğruluğunu bu grafik üzerinden en bilimsel nasıl
  hesaplayabiliriz? … diğer dalları da hesaba katarsak nasıl hesaplanır?").** How likely the words reached the books
  from the Prophet ﷺ through at least one road of its isnad tree — a model of the chains, not a verdict:
  - each narrator's reliability (the chance he passed this narration on as he heard it) with its range, from his
    critic's first verdict through a written table (Ibn Hajar's twelve ranks, the four Imami categories), calibrated
    so that a connected chain of thiqat stays at the level of a sahih chain, a saduq near that of a hasan one and a
    da'if takes it below;
  - a narrator without a verdict of his own, or not identified, stands as the identified narrators of his book
    (empirical Bayes: their mean, the 10th percentile of their low ends, the 90th of their high ends), and the result
    says on how many such narrators it rests;
  - on the tree R = r · (1 − Π(1 − R below)), exact; the errors of different narrators taken as independent, as every
    count of roads takes them; a road on which fewer than two narrators are read is cut short and its dropped men
    count as one unknown man (rank 9), as the classical rule takes them;
  - the range from all narrators at the low and at the high end of theirs (the exact bounds, no sampling: the same
    figure every time and in every program); the trunk that no number of roads makes stronger; each road with its
    weakest narrator; the decisive narrators (sensitivity);
  - the words: 90% Strong, 75% Good, 50% Weak, below Very weak; uncertain when the range is 40 points or wider.
  (isnady-core/src/strength.rs; isnad_tree.rs: each knot's narrator (person) and each book's hadith.)
- **On the desktop in full** (the isnad page of the window: chains.js strengthCard, main.rs strength_json, app.css): the estimate with its range on the scale of the four words, the isnad tree
  coloured by each narrator's reliability (one without a verdict grey and dashed, a road cut short red and dashed),
  the roads, the trunk, a tornado of the decisive narrators, the book's narrators that stand for the unknown, and How
  it is computed with the table of ranks. isnady mobile shows the same figures in a few plain words. 21 words in the
  15 languages.
- **iy-rs strength BOOK NUMBER [--json], the same words and the same JSON as iy, to the byte**: the same figures from the command line.

## [0.8.32] — 2026-12-18

- **The download messages in the books' order again.** Since 0.8.31 the packs come six at a time, and the line
  "Downloading …" came from the download threads: in any order, and in isnady-rs not at all for a pack already done.
  Whether a pack must come is now decided before the downloads start, and its line is said in the books' order as
  when they came one by one; the downloads themselves stay six at a time (sources/packs.rs import_books, fresh). The parity run of 0.8.31 stopped on it, so 0.8.31 of isnady-rs never reached crates.io; 0.8.32 carries its changes.

## [0.8.31] — 2026-12-17

- **The packs come six at a time (2026-12-17: "yine çok çok çok uzun sürüyor! telefonda çok hızlı indirirken bu
  ne").** Get updates and Import all waited for some 110 packs one after the other, each its own connection, with the
  database idle meanwhile; they now come six at a time while the books are added in their order. A first start of
  the 63 books here: the packs 37 s → 9 s, the whole 81 s → 52 s; on a slower line the gain is larger (sources/packs.rs import_books).
- **The search index says how far it is.** "Indexing 340,747 texts for search" stood still for most of a minute;
  it now counts its parts (1 of 171 …). It is built with a large cache, without a disk flush at every part and with
  its segments merged once at the end: the same index, the same results (search.rs build_index).

## [0.8.30] — 2026-12-17

- **Get updates from the prepared packs (2026-12-17: "çok çok yavaş bu … telefonda buna oranla oldukça hızlı").** On a
  first start every book of the repository is new, and Get updates read them all from their raw files, then read the
  chains of 240,739 hadith on this computer. A new book, or a language added to one, now comes from its pack like
  Import all and the phone (chains read and narrators identified by isnady-data): seconds, not minutes. A changed book
  and a book without a pack are still read from their files (sources/catalog.rs update).
- **The Get updates question scrolls (2026-12-17: "kaydırma çubuğu olsa en fazla 5-6 tane görünse").** The list of
  books shows six rows and a scroll bar, with the count beside the question; Yes and No stay on screen however many
  books there are (ui/books.js askYesNo, ui/sources.js, ui/app.css .ask-list).
- **The Default button of the languages tells the order it gives.** Its tip said Arabic first and the others from A to Z;
  since 0.8.29 it is Arabic, Turkish, English, then the others from A to Z, and the tip says so (ui/prefs.js, data/i18n).

## [0.8.29] — 2026-12-17

- **As the Python isnady — Arabic, Turkish, English (2026-12-17).** The interface languages and a hadith's texts in
  that order unless another was chosen (books::language_order; data/window.json written again).
- **As the Python isnady — isnady-data's three places in Data sources (2026-12-17).** The Repository list opens with
  Kotan Tech GitHub (default), GitHub (bayramkotan) and isnady.net; database.json and packs.json are read at the
  place chosen, a file it lacks from the next (sources::repos OWN, own_base; sources::mirrors).

## [0.8.28] — 2026-12-17

- **As the Python isnady 0.8.28 — the data from Kotan Tech's GitHub first (2026-12-17).** Every file of isnady-data is
  read from kotan-tech/isnady-data first, then bayramkotan/isnady-data, isnady.net last; a copy that does not answer
  hands over to the next (sources::mirrors, download, save_to). database.json and packs.json are read at Kotan Tech's
  (store::INFO_URL, packs::INFO_URL), the packs from Kotan Tech's release.
- **The Prophet ﷺ at the top of the chain, and who gave it to whom (2026-12-16).** Isnad Chains draws the chain from
  him down to the book, ⇅ turns it round and is kept (view.chain_order); under the word of each road a sentence by
  that word, "Hz. Ömer b. el-Hattâb (r.a.) söyledi, Alkame b. Vakkâs el-Leysî işitti" (ui/chains.js). The Python
  isnady's Windows launcher fix (pythonww.exe) has no counterpart here: isnady-rs is one program.
- **The README brought up to date, as the Python isnady's (tools/sync_readme.py):** 43 books, 240,726 hadith
  (Sunni 190,554, Shia 50,172), the phone app in closed testing on Google Play, the new screenshots and a note for
  Windows. crates.io shows it from the next release.

## [0.8.27] — 2026-12-15

- **As the Python isnady 0.8.27 — a release no longer stops at one failed upload.** The macOS Intel build of 0.8.26
  ended with "Failed to CreateArtifact: Unable to make request: ENOTFOUND", GitHub's address not found for a moment,
  and the GitHub Release waited for it. The upload of each build is tried once more after 30 seconds
  (.github/workflows/release.yml). The Python isnady's read aloud stutter (its Piper voice) has no counterpart here:
  isnady-rs reads with the web view's own speech.

## [0.8.26] — 2026-12-15

- **As the Python isnady 0.8.26 — Statistics with the library's numbers.** The figures of All books (ui/stats.js)
  are the library's, 240,726 hadith in 43 books, Sunni 190,554 in 23, Shia 50,172 in 20 (data/library.json), each
  with how many of its books are on this computer; the books not here are counted below them with Data Sources…,
  and a whole road's own figure tells the same.

## [0.8.25] — 2026-12-15

- **As the Python isnady 0.8.25 — the same numbers everywhere, the library's.** One rule for a hadith, the Python
  isnady's: one of its book's own text, with a text in the book's Arabic edition (any text for a book with no Arabic
  edition); library.rs keeps it as SQL for the books' list, the grades and the statistics (stats method
  isnady-corpus-5, grade-counts-3). The library's numbers, data/library.json from the Python isnady's
  assets/library.json (tools/gen_tables.py), are in the status line whatever is installed — 43 books, 240,726 hadith,
  17,930 narrators — with how many of the books are on this computer; the grades on the home tell the library's
  hadith of the road beside those graded here.
- **The reader's voice: a woman's or a man's,** as the Python isnady (voice.gender: woman, man or each language's
  own). The computer's voices do not say whose they are: isnady-rs knows them by their names (Windows and its
  online voices, macOS, Android, the common Linux ones) and takes one of that kind for the language when there is one.
- **No yanked crate in Cargo.lock:** `iy update` (cargo install --locked isnady) warned that pin-project-lite 0.2.17
  and serde, serde_derive, serde_core 1.0.229 were yanked on crates.io; they are 0.2.19 and 1.0.230 now, and none of
  the 487 locked crates is yanked.

## [0.8.24] — 2026-12-15

- **As the Python isnady 0.8.24 — the interface in 15 languages in full, and voices for them.** The catalogs of the
  12 new languages (Deutsch, Français, Español, Português, Русский, Bahasa Indonesia, Bahasa Melayu, اردو, فارسی,
  বাংলা, Azərbaycan türkcəsi, Oʻzbekcha) come from the Python isnady through tools/gen_tables.py into
  crates/isnady-core/data/i18n and i18n.rs reads them; Urdu and Persian right to left. Preferences → Read aloud
  (prefs.js) and ui/voice.js list every interface language with voices after those of the books, each read in its
  own language (SPEAK_LANG, SPEAK_SAMPLE). The importer's "skipped N diacritics-free copies" is two texts, one copy
  and several (fawazahmed0.rs).

## [0.8.23] — 2026-12-14

- **As the Python isnady 0.8.23 — a speaker for the chain and one for each text, the Arabic first.** The card
  (search.js) has 🔊 Chain beside the star and a speaker over each text, the folded ones too; the card's speaker reads
  the Arabic first, lights the speaker of the text being heard and brings it into view (voice.js speakCard,
  speakChainParts, speakFollow). Each chain of a card carries its raw Arabic and its words in the card's languages
  (main.rs strip_json: raw, said, by isnad::chain_in_words). Preferences → Read aloud → On a hadith card (prefs.js),
  and config.rs validates voice.card.arabic, .chain, .chain_first, .speakers, .follow (VOICE_CHOICES) with a test.

## [0.8.22] — 2026-12-14

- **As the Python isnady 0.8.22 — pitch, volume and abbreviations read in full.** Preferences → Read aloud
  (prefs.js) adds each language's pitch (−6 to +6 semitones) and volume, the abbreviations read in full (on by
  default: *b.* is read bin, *bt.* binti …) and your own words, one a line; ui/voice.js reads with them through the
  web view's speechSynthesis, its abbreviations the same as the Python isnady's core/voices.py. The new settings
  (voice.<Language>.expression, .pitch, .volume, voice.sentence_pause, voice.expand, voice.words) are validated in
  config.rs as config.py validates them, with a test; the expression and the pause after each sentence are for the
  Python isnady's AI voices. The catalogs and settings written again from the Python isnady by gen_tables.

## [0.8.21] — 2026-12-13

- **As the Python isnady 0.8.21 — a speaker on each card and Preferences → Read aloud.** The word Listen is now a
  speaker (an SVG in the theme's colour, its waves moving while it reads; ui/voice.js, app.css). Preferences → Read
  aloud (prefs.js) sets each language of the library to the computer's voice or to not read, its speed, and the
  silence between the Arabic and each translation, with Try; the settings are the Python isnady's
  (voice.<Language>, voice.<Language>.rate, voice.pause, validated in config.rs as config.py validates them). The
  signs of blessing are said in words. isnady-rs reads with the web view's speechSynthesis for now: a language set to
  the Python isnady's AI voice (Piper) reads here with the computer's voice. The catalogs and settings written again
  from the Python isnady by gen_tables.

## [0.8.20] — 2026-12-13

- **As the Python isnady 0.8.20 — the two marks at the foot of the side bar, and Listen.** Under the version the
  isnady icon with isnady.net and the Kotan Tech mark with kotan.tech (index.html, frame.js), each opening its site.
  Listen on every hadith card (ui/voice.js) reads the Arabic and each translation shown in its own language with the
  web view's speechSynthesis (the system voices); Stop, or another card's Listen, stops it, and a computer with no
  voice for the languages says so.

## [0.8.19] — 2026-12-13

- **As the Python isnady 0.8.19 — the desktop icon with rounded corners, and About with the two marks.** The window's
  and the shortcut's icons are the şemse in a rounded square with a clear margin; Help → About isnady begins with the
  isnady icon and isnady.net, and the Kotan Tech mark and kotan.tech (ui/img).
- **Search and Share work again (since 0.8.14).** ui/sharesheet.js declared `const SH`, a name ui/sahifa.js already
  declares; the second declaration stopped sharesheet.js from loading, so a search with Turkish texts stopped at
  "ReferenceError: Can't find variable: SH_BARE" and Share did not open. Its state is now `SHR`.

## [0.8.18] — 2026-12-13

- **As the Python isnady 0.8.18 — one icon everywhere, and the total card says it counts hadith.** The window's icons
  (crates/isnady-gui/icons) and the shortcut's icons (crates/isnady-core/data/icons) are the icon of isnady on the
  phone and on Google Play — the gilt sixteen-pointed şemse on green with إسنادي — and the side bar reads إسنادي. The
  All books card of Statistics labels its figures "Hadith · All books", "Hadith · Sunni books", "Hadith · Shia books".

## [0.8.17] — 2026-12-13

- **As the Python isnady 0.8.17 — Statistics, All books: the whole first.** With All books chosen every section
  (ui/stats.js) begins with a card of three figures: the hadith of all the books, of the Sunni books and of the Shia
  books, each with its number of books; the two roads follow under their own headings, measured apart as before.

## [0.8.16] — 2026-12-13

- **As the Python isnady 0.8.16 — the README brought up to date.** isnady's README, and so this one and crates.io's:
  the counts every page shows (43 books, 240,920 hadith), sharing a hadith as a picture, isnady on the phone and on
  isnady.net, the new screenshots. Nothing of the program changed.

## [0.8.15] — 2026-12-13

- **As the Python isnady 0.8.15 — the same hadith everywhere.** `grades::counts` and the Statistics' corpus count only
  the hadith that have a text, as the sidebar does; the 123 numbers with no text in any language are left out. The kept
  counts and statistics are counted again (grade-counts-2, isnady-corpus-4).

## [0.8.14] — 2026-12-13

- **As the Python isnady 0.8.14 — share a hadith as a picture.** A card's Share and its right-click Share as a
  picture… open the share dialog (ui/sharesheet.js): the hadith, its chain or an invitation to isnady drawn by
  ui/share.js — the same file as isnady-mobile's — in six sizes (square, portrait 4:5, story 9:16, wide 16:9, link
  1.91:1, pin 2:3) over thirteen landscapes and patterns; the hadith whole, without its chain (the card's new
  `isnad_raw`) or only the words marked; Save the picture…, Copy the picture, Copy the text. The chain's narrators by
  their names in Latin letters (`latin_tr`, `latin_en` of each identified narrator). Help → Share isnady… draws the
  invitation. Newsreader and Public Sans bundled (SIL OFL).
- **"Tekrar:" with its numbers.** ui/repeats.js (isnady-mobile's): under a hadith of al-Bukhari, "Repeated in the
  book:" and its numbers, each opening that hadith in its book; the bare "Tekrar:" at the end of the Turkish text is
  left out.
- **No empty cards in a book.** A number with no text in any language is left out of the chapter; `book_cards` loads
  every language when the ticked ones have no text for a hadith.
- The catalogs written again from the Python isnady by gen_tables.

## [0.8.13] — 2026-12-12

- **As the Python isnady 0.8.13 — Learn: why there is no Islam without the Prophet and his hadith, how the hadith were
  kept by memory and by writing side by side, the kinds of hadith in diagrams.** `learn::diagram` and
  `learn::diagram_lines` (the same text as the Python iy, word for word); `iy-rs learn <id>` prints the diagrams; the
  window draws them (trees, flows with their failing grades, lanes of a timeline, chains with their gaps), right to
  left in Arabic and stacked on a narrow window.
- **As the Python isnady 0.8.12 — books as prepared packs.** `sources::packs`: a hadith book comes as the pack cut from
  the ready database, its chains split and its narrators identified; an empty database or one of the same packs takes
  the rows with their ids, any other gets them matched by key under its own ids (the chains only for hadith that have
  none, the narrators looked for here when this computer would find them otherwise). Import all, a single book and
  Add a language use the packs; reading a raw book forgets the packs' ids. Settings → Data sources → How the books
  come (prepared packs, the default, or raw books; `iy-rs config set sources.fetch raw`).
- **Kotan Tech as the author:** LICENSE, the crates' author, the installers' publisher and the About line.
- The tables and catalogs written again from the Python isnady by gen_tables.

## [0.8.11] — 2026-12-11

- **As the Python isnady 0.8.11 — the grade at the head of every hadith, a grade chosen is the grade the graders give
  it, how many hadith of each grade (GR-HEAD).** `grades::verdict`, `verdict_label`, `tradition_of`, `counts`;
  `SearchQuery::every_grader` is true by default; `iy-rs search --differ` / `iy-rs export --differ` take the hadith the
  graders differ on too, and `iy-rs search` prints a "grade:" line under each hadith. The window: each card begins with
  its grade pills (the Statistics colours), "Also the hadith the graders differ on" in the Grade list, and the Search
  page's start shows the hadith of each grade, the Sunni and the Shia books apart (`grade_counts`).
- **crates.io only from bayramkotan/isnady-rs.** The release workflow and `publish.yml` publish only there; the Kotan
  Tech mirror builds the applications and makes its own GitHub Release, and publishes nothing.

## [0.8.10] — 2026-12-05

- **As the Python isnady 0.8.10 — al-Hakim's "he told it to us", two roads meeting at "بن X", al-Kafi's "عنه" on the
  same road (isnady-isnad-22).** "فحدثناه", "أخبرناه", "أخبرنيه", "أنبأناه" are words of hearing (the tables written by
  gen_tables); "كما حدثناه" at the head of a chain (`_AS_HE_TOLD_RE` in `reader::parse_all`); "بن X" at the head of a
  name is "ابن X" where two roads meet (`reader::name_key`); al-Kafi's "عنه" named only where the next man is the
  second man of the chain before (`mashyakha::from_him_same_road`, `SAME_ROAD_BOOKS`). The books where these are
  written are read again on the first start (`partial_upgrades`).
- Parity: the new cases (al-Mustadrak 28, 2854, 4991, 7722; Ibn Khuzayma 2637; al-Kafi 2:1986, 2:1991, 2:2002) give
  the same output in both programs.

## [0.8.9] — 2026-12-04

- **As the Python isnady 0.8.9 — five great collections, their words of hearing, two books side by side, the isnad
  tree.** al-Bayhaqi's al-Sunan al-Kubra, the two Musannafs (Ibn Abi Shayba, 'Abd al-Razzaq), Ibn Khuzayma's Sahih and
  al-Tabarani's al-Mu'jam al-Kabir are in isnady-data and read here as there. isnady-isnad-21: "نا", "أنا", "أنبأ" are
  words of hearing in al-Mustadrak and these five only (`reader::parse_all_of`, the table `abbreviating_books`);
  al-Mustadrak read again. The men at the head of their copies (Ibn Abi Shayba as "أبو بكر", Ibn Khuzayma's grandson
  "أبو طاهر") from `compiler_teachers`. `iy-rs compare A B` and Statistics → Two books (`isnady-core/src/compare.rs`);
  `iy-rs isnad-tree BOOK NUMBER [-o FILE]` and Isnad Chains → Save the isnad tree (SVG)… (`isnad_tree.rs`), the same
  SVG as the Python isnady's to the byte. Their compilers on the Scholars page; "بن عباس" reads Ibn Abbas.

- **As the Python isnady — seyyid lineages proven by the archives' documents (SEY1).** `isnady-core/src/seyyid.rs`
  reads, checks and downloads lineages of the format isnady-seyyid-1 as `core/seyyid.py` does: a link is proven only
  by a document that can be found again (its archive and its fond, dosya and gömlek, or its register and page, or its
  picture), else it is a claim. `genealogy::seyyid` draws them under the Prophet ﷺ, Fatima, al-Hasan and al-Husayn;
  Genealogies → Seyyid lineages (a proven link green, a claim gold and dashed, the documents of each link in the side
  panel, the download from isnady.net); `iy-rs seyyid` list, show, check, update. Parity: five new cases on a
  made-up lineage kept in `tools/fixtures/` (no real person, no real document).
- **Closed for now**, as the Python isnady (Bayram, 2026-12-03): `seyyid::OPEN = false` — no Genealogies view,
  `iy-rs seyyid` hidden from the help and saying they are not open yet; the code stays, ready to be opened.

## [0.8.8] — 2026-12-02

- **As the Python isnady — gharib, aziz, mashhur, and mutawatir where a scholar said it (Bayram, 2026-12-02: "büyük
  problemlerin hepsini çöz").** `isnady-core/src/turuq.rs` counts a hadith's roads as the Python `core/turuq.py` does
  (isnady-turuq-1): its chains and those of its other narrations (the takhrij), read from the top; the fewest narrators
  at a place gives gharib, aziz or mashhur (Ibn Hajar); mutawatir only where al-Kattani's Nazm al-mutanathir names it
  (`data/mutanathir.json`, written by gen_tables from the Python isnady). `iy-rs turuq BOOK [NUMBER]`; the Isnad Chains
  page has the card "The number of its roads".
- **al-Hakim's al-Mustadrak** is in isnady-data and in the shipped catalog (8,855 hadith, al-Hakim's own word on a
  hadith as its grade); isnady-rs imports it as any book of isnady's format.
- **isnady-isnad-20** (from the Python isnady through gen_tables): "قال عبد الله وسمعته أنا من ابن أبي شيبة" read as an
  aside, a name ends before "بلغه"; an older database reads only the Musnad and the Mishkat again.
- Parity: the new cases (gharib, aziz, mashhur and mutawatir by hadith and by book, al-Mustadrak's chains) give the
  same output in both programs.

## [0.8.7] — 2026-12-01

- **As the Python isnady — "عنه" at the head of al-Tusi's chains (Bayram, 2026-12-01: "sana bırakıyorum").** al-Tusi copies a man's book
  hadith after hadith: "الحسين بن سعيد عن …", then "عنه عن …" / "وعنه عن …" — from him, the man the hadith before began
  with. That link is now drawn with his name, and his Mashyakha road after it (isnady-isnad-19; in the same chapter
  only, never from a group such as "عدة من أصحابنا", not in al-Kafi, where after "عدة من أصحابنا عن أحمد بن محمد" the
  word does not say which man). al-Tahdhib, al-Istibsar and al-Tusi's Kitab al-Ghayba: 5,109 such links named; on the
  full isnady-data with the guesses off, the Shia links identified go from 59.2 to 61.8 percent (al-Tahdhib 55,093 of
  85,535, al-Istibsar 25,028 of 37,411). An older database reads only al-Tusi's three books again.
- **As the Python isnady — Companions known by their kunya in al-Isaba and Usd al-Ghaba.** A Companion the Taqrib names by his kunya ("أبو
  هريرة الدوسي", "أبو حميد الساعدي") is tied to the entry that begins with that kunya, when the book has one such entry
  only and the Taqrib one such Companion only, the Taqrib's nisba in the entry's first words when it gives one
  (`tools/build_companions.py`): al-Isaba 190 → 211 Companions, Usd al-Ghaba 202 → 233. Abu Dharr, with two entries in
  al-Isaba, is not tied there.
- **As the Python isnady — Chapter headings of al-Tahdhib and al-Istibsar without the text the corpus left on them.** The OpenITI files put
  al-Mufid's words, al-Tusi's own, Qur'an verses, ziyarat and even chains on the heading line of a chapter ("باب زكاة
  الخيل علي بن الحسن بن فضال عن …"); isnady-data's two books are read again (`tools/build_data_repo.py`): the marks of
  the page and the manuscript no longer hide "قال الشيخ" ("قال ms0017 الشيخ"), a number before the chapter's name no
  longer hides the words after it, and "قال الله تعالى", "يدل على ذلك", "اختلف أصحابنا", "فإذا أردت" or a man with his
  father followed by "عن" begin the text. 15 headings of al-Tahdhib and 13 of al-Istibsar are their chapter's name
  again; their words are the chapter's first item (al-Tahdhib 13,927 → 13,932 items, al-Istibsar 5,506 → 5,514, no
  number moved, no word lost). A heading whose OCR lost the chain's beginning ("جعفر ع قال:") stays as it is.

## [0.8.6] — 2026-11-29

- **As the Python isnady — al-Isaba and Usd al-Ghaba (the TODO).** A Companion's life card shows, beside al-Dhahabi's Siyar, his
  entries in Ibn Hajar's *al-Isaba fi Tamyiz al-Sahaba* (12,303 entries) and Ibn al-Athir's *Usd al-Ghaba* (7,715), in
  their authors' own words, downloaded once on request (`iy life NAME --source`): 190 and 202 Companions of the Taqrib,
  tied by `tools/build_companions.py` (assets/sources/isaba.json, usd.json) — his name and his father's as the Taqrib
  gives them, the entry's nasab the same as far as both go, one entry and one Companion only, the nisba too when the two
  give no more than the man and his father; a man known by his kunya alone is left out. isnady-data keeps both works
  (`tabaqat/sunni/`), readable in Books like the Siyar.
- **The common link over a whole book.** `iy common-link BOOK`, without a number: of the book's hadith with another
  narration of the same text, how many have two chains or more read and identified at their top, how many of those a
  common link (madar), and the narrators most often the common link (al-Faqih: 124 of 266, al-Hasan b. Mahbub first).
- **Names in Latin letters.** "الشيخ" is "al-Shaykh" (eş-Şeyh), "ابن" inside a name "b." ("الحسين ابن سعيد" al-Husayn
  b. Sa'id) and at its head "Ibn" (İbn Ebî Umeyr), and the words of al-Tusi's roads are in the word list (Qulawayh,
  'Abdun, al-Tal'ukbari …): no more "al-Shikh", "Abn Sa'id".
- **al-Ghada'iri at the head of al-Tusi's roads.** "الحسين بن عبيد الله" there is al-Husayn b. 'Ubayd Allah
  al-Ghada'iri: of the men of that name al-Tusi says of him alone, in his Rijal, "سمعنا منه وأجاز لنا بجميع رواياته"
  (traditions.COMPILER_TEACHERS); Ibn Abi Jid has no entry in the rijal works and stays unidentified. The narrators are
  identified again (isnady-narrators-24): on the full isnady-data with the guesses off, al-Tahdhib 58.2 percent of its
  links identified (44,626), al-Istibsar 63.4 (22,090); in all 482,254 of 888,959 links.

- **As the Python isnady — al-Tusi's roads from his Mashyakha (Bayram, 2026-11-29: "Tusi nin Mesyehasini nereden bulacagiz??????").** al-Tusi
  begins most hadith of *al-Tahdhib* and *al-Istibsar* with the man he took them from ("محمد بن يعقوب عن …", "الحسين
  بن سعيد عن …") and gives his own road to each of them at the end of the book. isnady-data's two books are their
  hadith alone, so his Mashyakha is read from the printed edition (al-Tahdhib with the Sharh al-Mashyakha of Hasan
  al-Musawi al-Kharsan, al-Istibsar volume 4 pages 305-343, as lib.eshia.ir gives them): his own words alone, kept in
  `assets/sources/mashyakha.json` (`tools/build_mashyakha.py`). His road is drawn at the head of the chain as
  al-Saduq's in al-Faqih: "رويته عن" at its first link; the book's text is not changed.
- **How his Mashyakha is read.** "فقد أخبرني به فلان عن …" is a road as "فقد رويته عن …"; "بهذه الأسانيد عن محمد بن
  يعقوب عن علي بن إبراهيم" is his road to al-Kulayni and then the men he names; "… عن فلان عنه" ends at the man
  himself; when his first road stops short of the man ("… عن أبيه محمد بن الحسن بن الوليد") his next road that names
  him is taken ("وأخبرني به أيضا أبو الحسين بن أبي جيد … عن الحسين بن سعيد"); "ومن جملة ما ذكرته عن فلان ما رويته …"
  (a road to some of his hadith, not saying which) is left out; a road given for one man from another ("محمد بن
  إسماعيل عن الفضل بن شاذان") is drawn only on a chain that names both. "محمد ابن يعقوب" is "محمد بن يعقوب": with
  that, seven more of al-Saduq's roads in al-Faqih are read.
- **al-Mufid and Ibn Abdun as al-Tusi names them in his roads** ("الشيخ المفيد أبو عبد الله محمد بن محمد بن النعمان",
  "الشيخ أبو عبد الله محمد بن النعمان", "أحمد بن عبدون المعروف بابن الحاشر") are his own teachers at the head of the
  road (traditions.COMPILER_TEACHERS). The chains of the three books are read again (isnady-isnad-18) and the
  narrators identified again (isnady-narrators-23). On the full isnady-data with the guesses off: al-Tahdhib 57.6
  percent of its links identified (44,139; 30,097 before), al-Istibsar 62.6 (21,803; 13,072 before); in all 481,480 of
  888,959 links (459,778 before).

- **As the Python isnady — isnady-data keeps al-Tusi's Mashyakha (Bayram, 2026-11-29: "isnady-data yi düzenli tut!").** His text is now
  beside each of his two books, `hadith/shia/tahdhib_al_ahkam_al_shaykh_al_tusi/mashyakha.json` and
  `hadith/shia/al_istibsar_al_shaykh_al_tusi/mashyakha.json` (`isnady-mashyakha/1`: the book, the title, the edition,
  its pages and al-Tusi's words), and isnady's copy is made from there (`tools/build_mashyakha.py PAGES ISNADY_DATA`,
  or `--from-data ISNADY_DATA`); the text is the same, so are the roads. The catalog says so in the two books'
  descriptions and carries their new fingerprints (Get updates offers the two books once). The catalog shipped with
  isnady is isnady-data's again: it had not had al-Faqih, al-Tahdhib, al-Istibsar, al-Kashshi's reports and al-Tusi's
  Rijal and Fihrist.
- **The READMEs.** isnady-data's README is written again by `build_data_repo.py` as it stands (the Four Books, the Shia
  rijal works and their credits were only in the hand-edited copy), with the Mashyakha, its format and its credit;
  isnady's README names the compiler's own road among the two roads, the example `iy chain istibsar 1:1004`, the
  credits of OpenITI and lib.eshia.ir, and a roadmap without what is done (the Four Books, the Shia rijal works side by
  side). The parity tests run before every release, not on every push, as the READMEs now say.

## [0.8.5] — 2026-11-29

- **As the Python isnady — al-Saduq's father and al-Tusi's shaykh identified (Bayram, 2026-11-29: "baba sabit … kesin olduğuna inanıyorsan
  sana bırakıyorum").** In *al-Faqih* the "أبي" that heads al-Saduq's roads from his Mashyakha is his father, 'Ali b.
  al-Husayn b. Musa b. Babawayh (al-Najashi 684), as in al-Saduq's other books since 0.7.6: al-Saduq names himself
  at the head of the Mashyakha. In *al-Tahdhib* and *al-Istibsar* "أخبرني الشيخ أيده الله" ("رحمه الله"; "الشيخ أبو
  عبد الله") at the head of al-Tusi's chains is al-Mufid (al-Najashi 1067), his teacher, on whose *al-Muqni'a* the
  Tahdhib is built. Both are the compilers' own teachers at the head of their chains (traditions.COMPILER_TEACHERS),
  not a guess; al-Kulayni's teachers after "محمد بن يعقوب", which could be several, are left as they are. The
  narrators are identified again (isnady-narrators-22).

## [0.8.4] — 2026-11-29

- **As the Python isnady — Home on the Isnad Chains page (Bayram, 2026-11-29: "isnad chain de neden bir home butonu eklemedin?").** A
  "⌂ Home" button beside the book list goes back from a chain shown to the overview of every book's chains.
- **The same name in the other Shia rijal works, side by side (SR4).** A Shia narrator's page shows, under what his
  own critic says, the entries of al-Najashi, al-Tusi's Rijal and Fihrist and al-Kashshi that bear his name — the man
  and his father, and his grandfather when both entries give him — each with its own words; `iy narrator NAME
  --limit 1` prints them too. isnady's match by name, not the works' words: no narrator of a chain is identified by
  it; an entry another man of the same work (of a different name) also bears is left out.
- **al-Kashshi's reports read as chains.** isnady-data gains *Ikhtiyar Ma'rifat al-Rijal (its reports)* (key
  `kashshi`): the 1,162 numbered reports of al-Kashshi's book of men, from the same OpenITI file as the rijal work,
  each under the man it is about. Its chains are read the Shia way and their narrators identified like any Shia
  book's; al-Kashshi is among the Hadith Scholars, the compiler of the book.
- **A narrator's entry in al-Dhahabi's Siyar (BIO2b).** The life card of a narrator of the Taqrib shows his entry in
  the *Siyar A'lam al-Nubala'*, in al-Dhahabi's own words on request, for 800 narrators tied by the rule already
  used for the huffaz: the name and the father (and grandfather) as the entry gives them, the years of death within
  three years (ten with the grandfather), one candidate only (tools/build_siyar.py; nothing else guessed).
- **The common link (ST7-L).** For a hadith whose other narrations the takhrij has found (`iy ai build`), the Isnad
  Chains page and `iy common-link BOOK NUMBER` show where their chains meet: the common link (madar) — the narrator
  every chain passes through and below whom they part —, the single strand above him and the partial common links
  (two chains or more, two students or more). Counted from the chains as read and identified; no judgment drawn.

## [0.8.3] — 2026-11-28

- **As the Python isnady — al-Saduq's roads from his Mashyakha (Bayram, 2026-11-28: "Meşyeha").** In *al-Faqih* al-Saduq names only the
  man he took a hadith from ("وروى حريز عن أبي عبد الله"); at the end of the book, in his Mashyakha, he gives his own
  road to each of them ("وما كان فيه عن حريز بن عبد الله فقد رويته عن أبي … عن حريز"). The chain of such a hadith is
  now drawn whole from his words: his road (the first he gives; "بهذا الإسناد" as far as the man), then the hadith's own
  links, the man named in both once. The book's text is not changed; the first link of the road says "رويته عن" (his
  own road), and the chain begins with al-Saduq. The man is taken to be the one of the Mashyakha only when one man of
  it bears his name (all the words of the shorter name in the longer, in order, the first word the same: "عمار
  الساباطي" is "عمار بن موسى الساباطي"); "حماد" alone, who could be two men, is left as it is. 317 roads read; on
  isnady-data 2,249 of al-Faqih's 3,892 chains drawn whole, 66.6% of its links identified (57.6% before). No way of
  identifying a narrator was added. Chains read again: al-Faqih's only (isnady-isnad-17). al-Tusi's Mashyakha of
  *al-Tahdhib* and *al-Istibsar* is not in the OpenITI copies.
- **As the Python isnady — each book once (Bayram, 2026-11-28: "Sahih Buhari'nin sadece bir tane kopyası olması lazım").** A second edition
  of a book isnady-data already has (Sahih al-Bukhari of the LK corpus, of Open Hadith Data, of sunnah.com …: key
  `bukhari-lk`, `bukhari-ohd`) is off until switched on in Settings → Books (`books.enabled`): it is left out of
  searches, book lists, the chains overview, statistics and the count at the foot of the window, and stays in the
  database. Two books of one name keep their compiler in English: "al-Amali — al-Saduq" and "al-Amali — al-Mufid",
  "Kitab al-Ghayba — al-Nu'mani" and "Kitab al-Ghayba — al-Tusi".

## [0.8.2] — 2026-11-24

- **As the Python isnady 0.8.2 — the rest of the Four Books (Bayram, 2026-11-24: "Kütüb-i Erbaa kalanı").** al-Saduq's *Man La Yahduruhu
  al-Faqih* (4 volumes) and al-Tusi's *Tahdhib al-Ahkam* (10 volumes) and *al-Istibsar* (4 volumes) in isnady-data
  and its catalog, beside al-Kafi. thaqalayn.net does not have them, so they are read from the OpenITI corpus
  (Shia001149, Shia001161, Shia001157), in Arabic: 5,872, 13,808 and 5,484 hadith, in 711, 341 and 908 chapters.
  `tools/build_data_repo.py --openiti-hadith DIR` makes them.
- **Nothing of the text is changed.** Only the corpus's page and manuscript marks and the edition's footnote numbers
  ("(3)": the footnotes are not in the file) are taken out, and a paragraph the corpus begins after a page mark joins
  the sentence it goes on. Each hadith keeps the edition's number: al-Faqih through the book (1 … 5920), al-Tahdhib
  by volume ("3:1046"), al-Istibsar by volume in the order of the edition (its file keeps only the numbers within a
  chapter); a number misread in the file ("88" for 188) is the next one. The words of al-Saduq, al-Mufid and al-Tusi
  stay where they stand: after a hadith with it, before a chapter's first hadith as an item of their own, numbered
  after the hadith before them ("12.1") — al-Saduq's Mashyakha is the last item of al-Faqih.
- **Their chains (isnady-isnad-16).** al-Saduq names only the man he took a hadith from: "وروى حريز عن أبي عبد الله
  (ع)" is now the chain Hariz → Imam al-Sadiq (it was one name, "وروى حريز"); "وسأل محمد بن مسلم أبا جعفر (ع)" is
  Muhammad b. Muslim → Imam al-Baqir; "وفي رواية السكوني" names al-Sakuni; "وروي عن …" and "وروي أن …" name no
  one. al-Tusi's "فأما ما رواه محمد بن يعقوب عن …", "والذي يدل على ذلك ما رواه …" and "ما أخبرني به الشيخ أيده
  الله عن …" begin the chain at the man named. The same words in the other Shia books are read the same way
  (al-Kafi's "ورواه محمد بن يحيى", al-Tusi's Ghayba "وروى سعد بن عبد الله").
- **On the full isnady-data, guesses off:** al-Faqih 57.6% of its links identified (21.9% before these chains were
  read), al-Tahdhib 50.9%, al-Istibsar 54.1% (al-Kafi 61.9%); with the guesses 68.6%, 72.9% and 75.9%. In all,
  448,383 of 847,403 links. In the books already here 63 more links are identified and 5 lost (a father read through
  the old, wrong first link). No way of identifying was added: who "الشيخ" is at the head of al-Tusi's chains
  (al-Mufid), al-Kulayni's teachers after "محمد بن يعقوب", and the roads of the two Mashyakhas wait for that decision.
- **The two programs write the same rows** on the full isnady-data with the three books, the guesses off and on;
  thirteen new parity cases (al-Faqih and al-Istibsar are imported in the parity run).

## [0.8.1] — 2026-11-23

- **As the Python isnady 0.8.1 — al-Kashshi's book of men, the third pillar of Imami rijal (Bayram, 2026-11-23: "Keşşî ricâli").** al-Tusi's
  selection from al-Kashshi, *Ikhtiyar Ma'rifat al-Rijal* (OpenITI, Shia002932), in isnady-data and in the catalog
  beside al-Najashi and al-Tusi (format `kashshi`): 431 sections, each with the reports about the men its heading
  names, numbered through the book (1 … 1151), readable in Books; 498 men, each with the reports as al-Kashshi's
  words on his page. al-Kashshi gives reports, not a grade: no rank is read from them.
- **The men are read from the heading as it is written, nothing added:** the heading without "في" / "ما روى في", up
  to a word that begins to describe ("وهو", "صاحب", "أيضا" …) or a comma; several men joined by "و" one by one ("وهب"
  is a name, and after "بن", "أبي" or "عبد" a word in و belongs to the name: "عامر بن واثلة"); each up to a word that
  names a kinsman instead ("ابنه", "أخيه", "ابني" …). A heading about a group (the Zaydiyya, the Waqifa, "بنو ذودان",
  "تسمية الفقهاء") names no one; an empty heading after the end of a part continues the man before it.
- **The Shia chains read with it, last:** a name is looked up in al-Najashi, then al-Tusi's Fihrist, then his Rijal,
  then al-Kashshi; and only a heading that gives a man with his father ("زرارة بن أعين", "أبى الجارود زياد بن
  المنذر") names a chain's man — a bare heading ("عمار", "حذيفة", "ابن فضال") says whom that section is about, never
  who a name of a chain is, and al-Kashshi's men are never looked up by their father alone. On the full isnady-data
  630 more links are identified (Abu Hamza al-Thumali, Abu al-Jarud, Abu Khadija, Abu al-Sabbah al-Kinani, 'Abd
  al-Rahman b. Abi 'Abd Allah …), none lost and none changed but one father read from his son's nasab (Umar b.
  Yazid Bayya' al-Sabiri): 401,549 of 757,548 links with the guesses off.
- The two programs read al-Kashshi the same and write the same rows on the full isnady-data, with the guesses off and on; eight new parity cases.

## [0.8.0] — 2026-11-15

- **Tools → Narrator Identification: how isnady identifies the narrators, every way of it with its parameters
  (Bayram, 2026-11-15: "râviyi nasıl tanımlıyoruz, ona ait settingsler … hangi teknikler ve parametreleri neler ve
  bunları nasıl değiştirebiliyoruz").** Seventeen ways in two groups that never mix. The rijal work's own words: the
  name as the work writes it, the book's mark, the order of the tabaqat, the Companion at the end, the compiler's own
  teacher (lowest tabaqa 9), a freedman by his patron, "عن أبيه" from the son's nasab, the order of the Shia rijal
  works, and what the tabaqat and the years of death rule out (4 tabaqat after, 6 before, 80 years). isnady's guesses,
  used only with Narrator Guesses on: the bare names by the narrators around them, the names isnady knows them by, a
  name found inside the entries, teacher and student seen in other chains (3 rounds, 2 chains, 3 times the next), one
  known neighbour (6 chains, 5 times), a son and his father together (1 chain, 3 namesakes), a father weighed from his
  son's nasab (6 tabaqat), the famous one of a name; and the confidences (trust 0.7, guess 0.7, neighbours 0.6,
  famous 0.5). The dialog shows what each way reads and how many links it decided at the last identification (Sunni
  and Shia apart); each way can be turned off, each parameter changed, everything put back to the defaults; Save
  identifies every chain's narrators again. The same on the command line: `iy narrator-rules`,
  `iy narrator-rules set famous=off neighbours.rounds=4 …`, `iy narrator-rules reset [KEY …]`.
- The values are kept in the database (only what differs from the defaults), so isnady-rs and the Python isnady
  read the same ones; with the defaults every narrator is identified as in 0.7.9 (757,548 links with the guesses
  off, 758,849 with them on, on the full isnady-data — the same rows), and with the ways changed the two programs
  still write the same rows (matcher isnady-narrators-21).

## [0.7.9] — 2026-11-14

- **Updates no longer lose a book that is not here (Bayram, 2026-11-14: al-Tusi's two rijal works were never offered).**
  isnady and isnady-rs kept a list of every book the repository listed as "seen" — at the first start, at Import All and at Update,
  imported or not — and a book seen but not here was never offered again, even when its import had failed. Now every
  book the repository has and this computer does not is offered until it is imported; only a book the reader removed
  himself is not offered again (until he imports it once more). The old list is dropped from `imported.json`.
- **A rijal work's summary is said once.** Importing Ibn Hajar's Taqrib, al-Najashi, al-Tusi or an OpenITI work
  printed its summary twice, the second time as "warning:"; it is not a warning, and is now said once.
- **The ready database carries isnady-data's own books only (Bayram, 2026-11-14: "neden ....-LK Corpus var?").**
  "Sahih al-Bukhari — LK corpus" and its five sisters are the LK Hadith Corpus (Leeds and King Saud universities), another
  edition of the six books, kept in its own optional repository (Settings → Data sources). They had been imported on
  the computer the ready database of 2026-11-14 was made on, and went into it beside isnady-data's own six books.
  `tools/publish_database.py` now leaves out every source isnady-data's catalog does not list, as it left out your own
  files; the two editions are never merged or changed. To remove it from your own data: `iy remove lk-hadith-corpus`.

## [0.7.8] — 2026-11-14

- **The rijal works' words, and isnady's guesses (the feature of 0.7.8, made in both programs at once; Bayram,
  2026-11-14: "bu ravileri tanimlamayi nasil yapiyorsun??? … Nasil kafana gore tanimlarsin" → "Bu ravi tanima ile
  ilgili fonksiyonlari/metodlari araclar altina koysan" → "sen de 0.7.8 de bunu uygula").** isnady showed what its
  own rules decided about a narrator as if the rijal works had said it. Now:
  - **By default a name is linked only by the rijal works' own words**: his name as Ibn Hajar, al-Najashi or al-Tusi
    gives it, the book's mark, the order of generations, the Companion at the end, his patron named in his entry, his
    father's name as his son's entry gives it, the compiler's own teacher (al-Kulayni's, al-Saduq's father, Malik at
    the head of the Muwatta'), al-Najashi's entry before al-Tusi's (Bayram chose these four, 2026-11-14: "hepsi").
  - **isnady's own inference is off unless turned on** — Tools → Narrator Guesses (isnady's Own Inference), `iy guess
    on|off`, `iy guess` says which: the teacher and student seen together in other chains, the famous narrator of a
    bare name, the lists of who narrates from whom (*tamyiz al-muhmal*), the names isnady knows men by, a name found
    inside an entry, a father weighed from his son's nasab, a son taken with his father. Every narrator found this way
    is marked in the chain "≟ isnady's guess", its reason in the tip (`iy chain`: "[isnady's guess: …]"); turned off,
    the guesses are gone. The books' texts and the rijal entries are never changed.
  - **On the whole of isnady-data**: by the rijal works' words alone 52.4% of the Sunni links and 56.1% of the Shia
    links name their narrator (al-Bukhari 56.8%, Muslim 65.5%, al-Kafi 61.3%); with the guesses on, 83.8% and 67.7%
    as in 0.7.7, 215,409 links marked as guesses. Matcher isnady-narrators-20: every database identifies its narrators
    again once, by the rijal works' words alone until the guesses are turned on. The same as the Python isnady
    0.7.8: on the full isnady-data every table is the same with the guesses off and on (757,548 and 758,849 links
    with the same narrator, confidence and candidates); Tools → Narrator Guesses in the window, `iy-rs guess` in the
    command line; the parity checks all pass.

## [0.7.7] — 2026-11-14

- **Fathers and bare names (narrator identity again, the feature of 0.7.7, made in both programs at once; Bayram,
  2026-11-14: "Once buyuk bir problem coz sonra bunu yeni versiyonda (0.7.7) da uygulayalim" → "Râvi kimliği 2").**
  Measured on the whole of isnady-data before the work: 8,800 Sunni links "عن أبيه / حدثنا أبي / عن جده" named
  nobody, half of them because the son before them was left between namesakes; Ghundar alone ("محمد بن جعفر") was
  open in 3,600 links, al-Qattan and the Ansari ("يحيى بن سعيد", "يحيى") in 4,500. Now:
  - **The father read from the son's nasab, weighed**: an entry bearing the father's ism, or his kunya anywhere in it
    ("وهب بن عبد الله السوائي … أبو جحيفة"), counts what else of the son's nasab it carries — the grandfather and the
    ancestors above him one by one (the letters without their dots, so a copyist's "الخصيب" is "الحصيب"; another
    grandfather rules him out), the kunya, the ism beside the kunya, the name the son's entry gives his father ("اسم
    أبيه معاذ"), a tribe (a city counts half), the same patron ("مولى عمر"), the son named in it ("والد عطاء", "أبو
    المعتمر"). The heaviest is taken when he weighs two and more than any other, or alone carries something of his own;
    up to six tabaqat before his son (Mu'tamir 9, Sulayman al-Taymi 4). Of two Shia entries as heavy, al-Najashi's.
  - **A son between namesakes, with his father**: "سالم عن أبيه", "يعقوب، حدثنا أبي", "ابن نمير، حدثنا أبي" — of the
    son's candidates only those whose entry gives a father can be followed by "عن أبيه"; the pair the chains have seen
    (the student with the son, the father with his teacher), or the only one among a few, is taken, both links.
  - **The bare names by their neighbours** (*tamyiz al-muhmal*): Ghundar and Muhammad b. Ja'far b. Abi Kathir, Yahya
    b. Sa'id al-Qattan, the Ansari and Yahya b. Abi Kathir, the four Isma'ils (Ibn 'Ulayya, Ibn Abi Khalid, Ibn Ja'far,
    Ibn Abi Uways), the two Jabirs, the two Jarirs, 'Ata' b. Abi Rabah, the three Hajjajs, Zuhayr b. Mu'awiya, more
    of al-Humaydi's and Abu Nu'aym's Sufyans — each by the teachers and students that are his alone. A bare name known
    on one side only now also stays known when the other side is identified and agrees.
  - **Names the Taqrib writes otherwise**: "غندر", "أحمد بن يونس" (Ahmad b. 'Abd Allah b. Yunus), and "عبد بغير إضافة
    بن حميد" (Ibn Hajar's "without a second word" left out like his other spelling notes).
  - **Result:** narrators identified 79.4% → 83.8% of the Sunni links (al-Bukhari 84.8% → 89.7%, Muslim 86.2% →
    91.0%, Abu Dawud 83.1% → 86.6%, Ahmad's Musnad 70.8% → 76.1%), 66.8% → 67.7% of the Shia links; the chains are
    read as before. Matcher isnady-narrators-19: every database identifies its narrators again once, at the first
    start. The same as the Python isnady 0.7.7: on the full isnady-data every
    table is the same, 758,849 links with the same narrator, confidence and candidates; the parity checks all pass.
- **CI leaves a release commit to the Release workflow**: a release pushes its commit to main and then its tag, so
  the same commit was checked twice (Bayram, 2026-11-14: "isnady action da hicbirsey yokken, isnady-rs de 2 tane
  farkli workflow var"). CI begins with a gate: when the title of the pushed commit is a version (vX.Y.Z:) every other
  job is skipped, and the Release workflow of its tag tests, compares and builds it.

## [0.7.6] — 2026-11-14

- **More narrators known (narrator identity, the feature of 0.7.6, made in both programs at once; Bayram,
  2026-11-13: "Buyuk bir problem coz ki hem rust hem de python da yeni versiyonu (0.7.6) yapalim" → "Evet, râvi
  kimliği").** Measured on the whole of isnady-data (133,756 hadith): the chains were already read (97.8% fully), but
  a quarter of the Sunni links and nearly half of the Shia links named nobody. Now:
  - **al-Tusi's *Fihrist* and *Rijal* (OpenITI)**, the other pillars of Imami rijal, beside al-Najashi: formats
    `tusi_fihrist` (910 authors) and `tusi_rijal` (6,429 companions of the Prophet and of each Imam), in isnady-data
    under `rijal/shia/`, read on the Shia scale like al-Najashi. A name of a Shia chain is looked up in al-Najashi first,
    then in the Fihrist, then in the Rijal: a man found in an earlier book is that book's entry, the later books only
    add the men it lacks (al-Hasan b. Mahbub, al-Husayn b. Sa'id, al-Nadr b. Suwayd …); the same man written the same
    way under two Imams in the Rijal is one narrator. The rijal reader also takes the entries it had missed: a page
    mark before the dash ("### $ 580 ms018 - …", three more in al-Najashi: 1,269), the Fihrist's bracketed numbers, and
    the editions' footnote numbers inside a name.
  - **Ibn Hajar's spelling notes left out of the names looked up**: "سماك بكسر أوله وتخفيف الميم بن حرب" is "سماك بن
    حرب" — 1,952 entries of the Taqrib carried such words between the ism and "بن" and were nobody's name in the
    chains (Simak b. Harb, Haywa b. Shurayh al-Tujibi, 'Abd al-Rahman b. Jawshan …). The entries keep them.
  - **A name without "بن" found inside the entries' names** when no entry begins with it: a kunya ("أبي الصباح
    الكناني", "أبو أحمد الزبيري"), a lone nisba ("القعنبي", "الوشاء"), an ism with its nisba ("عمرو الناقد", "خالد
    الحذاء", "ثابت البناني"); the accusative's alif ("سمعت أنسا", "جابرا"); al-Saduq's "حدثنا أبي" (and "أبي ره",
    رحمه الله) at the head of his chains is his father 'Ali b. al-Husayn b. Babawayh.
  - **Result:** narrators identified 76.7% → 79.4% of the Sunni links, 53.8% → 66.8% of the Shia links (al-Kafi
    65% → 75%), measured on the full isnady-data; the chains are read as before. A narrator's life names the rijal work
    his entry is from; the Narrators page and the cards say the Shia narrators come from al-Najashi and al-Tusi.
    Matcher isnady-narrators-18: every database identifies its narrators again once, at the first start.
  The same as the Python isnady, table by table on the full isnady-data: persons, names, verdicts, works, every
  chain and every link with its narrator, confidence and candidates (both imported al-Najashi, the Fihrist and the
  Rijal into the same database and identified its 758,582 links). The parity workflow imports al-Tusi's two books
  too.

## [0.7.5] — 2026-11-12

- **The ready database in one download (DB-READY, the feature of 0.7.5, made in both programs at once).**
  `iy-rs database download [--check]` as `iy database download`: isnady-data's database.json read
  (`ISNADY_DATABASE_INFO` for another), the zip downloaded into the data folder as it comes (`sources::save_to`),
  its size and sha256 checked, staged and put in place, the old database kept; the same words and exit codes for a
  good file, a wrong sha256, a wrong size, a newer schema and a missing database.json (`tools/parity_ready.py`,
  11 of 11, in the Parity workflow). A ready database is read in SQLite's immutable mode, leaving no `-wal`/`-shm`
  beside the staged copy. **The first start (FR1) in the window**, which isnady-rs did not have: no book yet →
  Import the books? with Import all and, when isnady-data has one, Download the ready database, both in the background
  at the foot of the window; Data sources → Data folder → Download the ready database…; Use a ready database… now in
  the system's own file dialog; the paragraphs of a question kept apart, as in a QMessageBox.
- **Portable applications and installers (A6).** The Release workflow makes, besides `iy-rs` for each system, the
  window bundled by tauri-cli: Windows `isnady-rs-V-windows-x86_64-setup.exe` (NSIS, for the user, English, Turkish
  and Arabic), `…-windows-x86_64.msi` and the portable `…-windows-x86_64-portable.exe`; Linux the portable
  `isnady-rs-V-linux-x86_64.AppImage` and `isnady-rs-V-linux-amd64.deb`; macOS `isnady-rs-V-macos-arm64.dmg` /
  `…-macos-x86_64.dmg` and the `.app` zipped (`tools/release_files.py` names them); every file in `SHA256SUMS.txt`.
  A folder named `isnady-data` beside a portable copy keeps everything there, found as the Python isnady finds it
  (`paths::app_location`: beside the AppImage, beside the .app, beside the .exe). `isnady-gui` is published to
  crates.io after `isnady-core` and `isnady` (`cargo install isnady-gui`).
- **The workflows remade.** CI: style and clippy (`-D warnings`), the tests on Linux, Windows and macOS, the crates
  packaged as crates.io takes them (`isnady-core` and `isnady` built from their packages), the window bundled on the
  three systems as a release bundles it, and the parity with the Python isnady's main; a newer push cancels the run
  before it, every job with a time limit, the builds cached (rust-cache). Release: the tag checked, the parity with the
  Python isnady of the same tag (no longer its main), every build on four systems, then the Release (created or its
  files replaced) and crates.io, nothing published unless every build succeeded; "Run workflow" builds a tag again.
  crates.io: the three crates in order, each waited for in the index, a version already there left as it is.

- **The parity check's PDFs on GitHub.** The runner had no libEGL, so the Python isnady could not load Qt to write
  its PDFs and 3 of 114 exports failed there (not on our machines). The parity workflow now installs the libraries Qt
  needs (libegl1, libgl1, libxkbcommon0, libfontconfig1, libdbus-1-3) and first checks that Qt starts.

- **The last differences made the same (Bayram, 2026-11-11: "sen önce eşitle bunları!").** The meaning index: both
  programs learn the concepts by the same randomized subspace iteration from the same start (LSA3; the Python isnady
  no longer uses ARPACK), so `iy-rs ai build` and `iy ai build` write the same lsa.npz, array for array, and
  `tools/parity_ai.py` now demands that. Doctor and update: each program's report takes in the other's (`iy-rs
  doctor` shows what `iy doctor` says, `iy-rs update` updates both), in the command line and in Help → Check
  Installation and Check for Updates. PDF: a hadith export laid out as the Python page lays it out (the Arabic on
  its own, right to left; the translations after their label). The window chooses its files in the system's own
  dialog (tauri-plugin-dialog), as the Python window does: Export, Import (Choose…, several at once), the
  Statistics, the profiles. `sahifa::export` (isnady-data's books of the written sources) is here too, the same as
  the Python isnady's.

- **PDF, pictures, Excel and the classical works (A5, the rest).** isnady's own PDF writer (`pdf.rs`): Amiri
  embedded (SIL OFL, in `data/fonts`), the Arabic shaped by rustybuzz and set in the bidirectional order, lines
  broken by width, tables with their columns fitted, the text searchable and copyable, pictures placed as JPEG. With
  it `iy-rs export … --format pdf` writes every kind the Python isnady writes as PDF (hadith, a book or chapter,
  search results, bookmarks, narrators), and in the window File → Export… and Books' ⤓ PDF. Statistics: every
  finding's ⤓ as PDF, a picture (PNG) and a vector picture (SVG), its figures as Excel; the section or every section
  as PDF, the section as one picture, every table as Excel (a sheet each) — each finding drawn as the page draws it.
  `iy-rs life … --source` and `iy-rs scholar --huffaz … --source` download the classical work once (from isnady-data,
  else the OpenITI corpus) into the same `sources/<work>.db` as the Python isnady's (the same rows), and the
  window's lives download it on a click. `tools/parity_export.py`: 114 cases (the PDFs written by both).

- **Doctor, update and the profiles in the window (A5, the first part).** `iy-rs doctor [--fix --yes --offline]` and
  `iy-rs update [--check --yes]`: every copy cargo installed (from crates.io, a clone or git, as `.crates2.json`
  records them) and every iy-rs and isnady-rs on PATH with the one that starts, the newest on crates.io and what is
  new in it (isnady-rs's CHANGELOG), and each copy brought up to date where it is; nothing runs without a yes. On
  Windows the running program steps aside so cargo can write the new one. In the window: Help → Check for Updates…
  and Check Installation… with Update (the commands' output shown), and File → Profiles → New, Rename, Delete,
  Export and Import, as the Python window has them.

- **Search by meaning, `ai` and `tahric` (A4).** `iy-rs search --mode meaning`, `iy-rs ai build|status` and
  `iy-rs tahric BOOK NUMBER`, as the Python isnady's; core/semantic.py and core/takhrij.py are in Rust (semantic.rs,
  takhrij.rs). The index is the Python isnady's own files (ai/lsa.npz, lsa.vocab, lsa.json), numpy's format read and
  written here: built by either program, read by both. On the Python isnady's index iy-rs finds the same hadith with
  the same scores in the same order; built by iy-rs, the takhrij pairs are the same rows (258,216 on the whole of
  isnady-data), the vocabulary, idf and TF-IDF rows the same, and the concepts the same subspace up to a small angle
  (scipy's ARPACK is not in Rust; a randomized subspace iteration finds it), so the same hadith come first. In the
  window: Match → By meaning (AI) with the closeness on each card, Build the meaning index now, Tools → Build AI
  Indexes (Meaning, Takhrij) in the background, the other narrations of each hadith on its card.
  `tools/parity_ai.py` checks all of it and runs in the Parity workflow (which now installs `isnady[ai]`).
- 4 more parity cases (245 in all).

- **Export and import (A3; Bayram: "Diğer tüm problemleri (eşitlemeleri) hallet").** `iy-rs export` and `iy-rs
  import-data`, with every argument of the Python isnady's: hadith by number, a book or a chapter (several books,
  all, sunni, shia; each in its own file with `--separate`), search results with the grades, books and chapter
  chosen, bookmarks, narrators, the isnad network, settings, a profile, a backup and the statistics, as JSON, JSON
  Lines, CSV, TSV, Excel, Markdown, HTML, text, EPUB, Word, SQLite, isnady book, GraphML and GEXF; a book, bookmarks,
  settings, a profile and a backup brought back. core/formats.py and core/transfer.py are in Rust (formats.rs,
  transfer.rs): the Excel, Word and EPUB files are written without a library, as the Python isnady writes them. In
  the window: File → Export… (Ctrl+E) with its preview, progress and Stop (the export goes on when the dialog is
  closed, its progress at the bottom of the window, then Show in folder), File → Import… (Ctrl+Shift+E), Export
  these results on the Search page, Export on a hadith's card and in its menu, ⤓ in Books (the book or the chapter
  being read), Export / import in Bookmarks, ⤴ Export… on a card of Data sources. PDF is the one format still to
  come (with the Statistics' PDF). `tools/parity_export.py` exports 111 cases with both programs and compares the
  files (the text ones byte for byte, the zipped ones entry by entry, the SQLite ones table by table), then imports
  them with both and compares what is said and kept; it runs in the Parity workflow.
- 4 more parity cases (241 in all).

- **Importing, the rest (A2b, A2c; Bayram: "ya lütfen hepsini çöz").** Every format the Python isnady reads is read
  here too: the rijal works (`taqrib`: Ibn Hajar's ranks, tabaqat, years of death with his rule, book marks and
  cross-references; `najashi`: the Shia scale, core/shia_rijal.py), the sira and the tabaqat (`openiti-work`, with
  the entries the written lives quote kept in sources/siyar.db and tadhkira.db), the Qur'an (`iy-rs quran download`,
  `iy-rs quran editions`, the Arabic and the translations in sources/quran.db, isnady-data's first, then
  fawazahmed0/quran-api's), and the other repositories' formats (`fawazahmed0`; `table`: CSV with Python's csv rules,
  or JSON records, in parts or volumes). core/rijal.py is in Rust (rijal.rs): the matcher reads the years of death
  again when the rule changed instead of asking for the Python isnady. In the window: the Qur'an's card and
  Translators… in Data sources, ➕ Translations…, Download {language} and Download the Qur'an in the reader.
  Imported by both programs into empty folders, the whole of isnady-data in Arabic gives the same database row for
  row (49 sources; 371,319 of 524,826 links identified) and the same Qur'an, Siyar and Tadhkira databases; the
  parity workflow imports the rijal, the Tadhkira, the Qur'an and two books of other repositories with both.
- 6 more parity cases (237 in all).

- **Importing (A2a; Bayram: "ok devam et").** isnady-rs imports the books of isnady-data itself, as the Python
  isnady does: the importers of the formats `isnady` (every hadith book, one file per language) and `isnady-sahifa`
  (the written sources) and core/imports.py — then the search index, the chains and the narrators, once.
  `iy-rs catalog import ID | --all`, `catalog update`, `catalog languages add`, `iy-rs import FORMAT LOCATION` with
  every option of `iy import` (the credentials: basic, bearer, an API key; asked, never stored), and in the window
  Preferences → Data sources: Import, Update, Import all, Get updates, Add to every book, in the background. The
  books after the one being written are downloaded meanwhile; an import cut short is said at the next start. A
  database that is not there yet is made, an older one upgraded, at the first open, as `db.connect` does. Imported
  by both programs into empty folders, the database is the same, table for table and row for row, and so is
  imported.json (the full isnady-data in Arabic: 43 sources, 99,263 texts; `tools/parity_db.py --import`, a step of
  the parity workflow). The rijal works, the sira and the tabaqat, the Qur'an and the other repositories' formats
  come next, and say so. New dependency: rpassword (a password asked without showing it).
- 5 more parity cases (231 in all).

- **The search index and the books' trees (RS17c, A0 + A1; Bayram: "tamam da eşitle artık").** isnady-rs builds
  them itself, as the Python isnady does: search.ensure_index and rebuild_index (the normalised texts, the FTS5
  trigram index, the word list, the stamp — the texts normalised on every core) and works.ensure_collection_works
  with the tables of contents of core/chapters.py. `iy-rs search` indexes what is not indexed yet, `iy-rs book`
  and the Books page build the trees of the books imported last; the window indexes, reads the chains and
  identifies the narrators after a new version, in that order. Built again from nothing by both programs on the full
  isnady-data, the index (199,271 texts, 327,227 words) and the trees (48 works, 127,796 nodes) are the same rows.
- **Tools → Rebuild Search Index, Read Chains Again, Identify Narrators Again** work, in the background, saying what
  they do at the foot of the window. The links to the data sources on the Sahifa page and in the languages of Search
  open Preferences → Data sources.
- `tools/parity_db.py` builds the search index and the trees again in both copies and compares them too.

- **The chain reader and the narrator matcher (RS17; Bayram: "önce tam yakala").** isnady-rs reads the chains from
  the Arabic texts and identifies their narrators itself, as the Python isnady does: core/isnad.py (isnady-isnad-15:
  both roads, the tahwil, the second roads, the stories after a chain, the books that cite without chains, "بهذا
  الإسناد" drawn beside the road) and core/narrators.py (isnady-narrators-17: the name, the book's mark, the
  generations, the relatives, the teacher and the student, the client, the bare name, the famous one, the impossible
  pairs) with core/tahwil_meet.py, line for line. Every chain of the full isnady-data read again by both programs is
  the same row in the database — 114,047 chains, 525,733 links, the narrator, the confidence and the candidates of
  each, the 345 roads joined at a tahwil — and the narrators are identified in half the time. The patterns are the
  Python isnady's own, read as Python's `re` reads them (`reader/pyre.rs`: `\w`, `\s`, `$`, positions in
  characters), written to `data/isnad_parser.json` by tools/gen_tables.py. `iy-rs isnads [--rebuild]` and
  `iy-rs chain` read what is not read yet; the window does it once after a new version, in the background, saying
  so at its foot (search_page._CatchUp). The books are read on every core.
- `tools/parity_db.py` (and a step of the parity workflow): the chains and narrators read by both programs must be
  the same rows; 3 more parity cases (226 in all).

- **Data sources, as the Python window has them (RS16a; Bayram: "geri kalanları da hallet").** From
  gui/sources_page.py, in Preferences → Data sources and File → Data Sources…: the repository chosen (isnady-data by
  default, the datasets others publish, those you add by address or folder) with where its catalog came from; its
  books by kind (the Qur'an, hadith, written sources, sira, tabaqat, rijal) and road, each with its tags, what it is,
  its languages and what of it is imported; Remove data, Open in Books; what is new or changed in the repository; one
  language taken out of every book; your own sources; the data folder and a ready database. Preferences → Reset now
  deletes the books and everything too. Importing says it comes with the chain reader (RS17).
- **`iy-rs repo`, `iy-rs catalog list | updates | languages | remove | add | delete`, `iy-rs formats`, `iy-rs database
  [use FILE]`, `iy-rs remove KEY`, `iy-rs reset books | all`** word for word as `iy`, with the same files
  (repos/*.json, user_repositories.json, user_sources.json, imported.json) and the same database afterwards. New in
  the core: `sources/` — the repositories (`core/repositories.py`), the catalog and its status (`core/catalog.py`),
  reading a file or a URL (`data/fetch.py`), the database written to, created and upgraded as `db.connect` does it,
  the ready database (`data/ready.py`), back to zero (`core/reset.py`). The schema, its upgrades, the import formats
  and the catalogs shipped with isnady are written from the Python isnady by `tools/gen_tables.py`
  (`data/sources.json`). New dependencies: ureq (HTTPS, with the system's certificates) and url.
- 16 more parity cases (223 in all).

- **Statistics, as the Python window has it (RS12; Bayram: "tamam devam et. geri kalanları bitir").** From
  gui/statistics_page.py and gui/stats_charts.py: the books chosen above (All books, the Sunni road, the Shia road, one
  book), the nine sections on the left — Overview, Narrators, Chains, Grades and chains, The hadith model, Correlations
  and tests, Books, Graders, Terms explained — each a few findings with the sentence that says what the numbers show,
  its plain words, its chart (tiles, stacked bars, columns, the Lorenz curve, people ranked, interval plots, heat maps,
  calibration), the figures on hover, How to read it and Save as CSV; Recompute; Export (a section or every section as
  a web page, every table as CSV files, the results as JSON; PDF, PNG and Excel say they come later); a narrator or a
  hadith opens where it belongs. The computation runs in a thread of its own, its steps under the head.
- **`iy-rs stats [corpus | narrators | chains | grades | books | model | lab | graders] [--book KEY | @shia | @all]
  [--grader] [--csv DIR] [--recompute] [--limit] [--explain [TERM]]`** word for word as `iy stats`, and plain `iy-rs
  stats` (what the database holds). New in the core: `stats/` — the corpus (`stats_corpus.py`), the graders with their
  Dawid–Skene model (`stats_graders.py`), the ordinal hadith model (`stats_models.py`), the laboratory (`stats_lab.py`),
  the plain words (`stats_words.py`), Python's Mersenne Twister (the same bootstrap samples), its compensated `sum`
  and its own `lgamma`: the same data gives the same figures, to the last digit. The results are kept where the
  Python isnady keeps them (derived/*.json, the same fingerprint, the same file byte for byte): either program reads
  what the other computed. serde_json now reads floats exactly (`float_roundtrip`). New dependency: md5 (the name of
  the results kept for a set of active books, as Python names it).
- 19 more parity cases (207 in all).

- **Written sources, the Qur'an, Preferences and profiles, and the small commands (Bayram: "ok. geri kalanları da
  bitir").** RS9, RS10, RS14 and RS18 at once, each compared with the Python window and with `iy`, word for word.
- **Written sources as the Python window has it (RS9).** From gui/sahifa_page.py: the Sunni road and the Shia road
  apart, the sources of each by layer (came down whole, lives in later books, writing in the chains) with how many
  hadith the imported books hold of each; a source with its road, its layer, what it is, how isnady finds it, Read it as
  a book in Books (or Import it, with Data sources); in the books imported here, book by book; its hadith as Search
  draws them, twenty at a time — Hammam's each with its parallels through his chain. The count runs once per change
  of the database in a thread of its own, a little after the window opens: the window is never held, and the page
  fills in by itself. **`iy-rs sahifa [ID] [--tradition] [--limit] [--lang] [--width]`** word for word as `iy sahifa`.
  New in the core: `sahifa.rs`; gen_tables writes data/sahifa.json.
- **The Qur'an in Books (RS10).** From gui/quran_view.py: the Qur'an first on the shelf, the suras as the contents, a
  sura with its title, verses, Meccan or Medinan and how many hadith name its verses; ‹ Previous sura, Next sura ›; the
  translations downloaded to tick (in the reader's languages first), the languages with no translation yet offered;
  every verse in Arabic and the translations chosen, and under it the hadith that name it — the Sunni books and the
  Shia books each on a line of its own, each opening in its book; a search through the texts shown. The verses a
  hadith names (Search, Books, the right-click menu) and the verses of an event of the Sira now open it, at the verse.
  Downloading the Qur'an and more translations comes with the data sources (RS16; it says so). **`iy-rs quran [SURA |
  S:A | S:A-B | search WORDS | editions | remove KEY] [--hadith] [--edition] [--lang] [--limit] [--width]`** word for
  word as `iy quran`. New in the core: the suras, editions, verses, the search and the translations shown
  (`quran.rs`).
- **Preferences (RS14).** From gui/preferences.py, Edit → Preferences (Ctrl+,): Themes (every theme drawn as a small
  isnady window), Reading text (each script's font, size, line spacing and colour, with a sample), Colours (the light
  and the dark theme each their own), Interface (font, size, theme), Sidebar (dragged or moved with the arrows),
  Books and languages (books switched on and off, the languages of the texts in their order, fold or leave out the
  others), Reset (the settings; the books go with the data sources). Every change is saved at once and the window
  redraws. The user's own colours of the Lapis pair now apply, as in the Python window. **`iy-rs config
  list|get|set|reset`**, **`iy-rs profile list|new|use|rename|delete|export|import`** and **`iy-rs datadir PATH
  [--as-is] [--default]`** as `iy`, on the same files (settings validated as `config.validate` does them).
- **The small ones (RS18).** Tools → Clear the Cache, Tools → Create Desktop Shortcut… (the window `isnady-rs`, with
  its icon, beside the Python one's), Help → Log… (the log in its own window: the files, followed live, a level, a
  text, larger or smaller, copied, its folder, what is older removed, cleared). The two programs now write one log
  (logs/isnady.log, the same line, the same rotation): every `iy-rs` command and every start of the window. **`iy-rs
  cache info|clear`**, **`iy-rs log`** (`-n`, `--level`, `--grep`, `-f`, `--crash`, `--files`, `--path`,
  `--before`, `--clear`), **`iy-rs reset settings`** and **`iy-rs shortcut`** as `iy`. Like `iy`, `iy-rs` says so
  when the database has no book yet.
- 24 more parity cases (188 in all).

- **Four pages more at once (Bayram: "Devam et. Önce ne kaldı onları listele sonra yukarıdaki gibi birçoğunu çöz").**
  Sira, Genealogies, Bookmarks and Learn, each built again from its Python page and compared with the Python window
  side by side; their commands print what `iy` prints, word for word.
- **Sira as the Python window has it (RS8).** From gui/sira_page.py: the life of the Prophet ﷺ on one line — the three
  periods as bands, every event a dot (stacked in the same year), the one chosen named above the line —, the events by
  period in the list, an event (its period, date, time of year, place, his age; the text; where the reports differ;
  the verses revealed about it; Read it in Ibn Hisham's Sira, when imported; the hadith that say its phrase, opening
  Search with the words in that order), ‹ › to the event before and after, Back and Forward. The verses open the
  Qur'an reader, which comes with RS10 (it says so). **`iy-rs sira [EVENT] [--lang] [--width]`** word for word as
  `iy sira`. New in the core: `sira.rs`; gen_tables writes data/sira.json.
- **Genealogies as the Python window has it (RS11).** From gui/genealogy_page.py: the prophets from Adam to Muhammad ﷺ,
  Quraysh and the Prophet's family, a narrator's family read from the narrators' names, a narrator's line of learning
  (teachers above, students below) — drawn as trees to drag, zoom (the wheel, − +, Whole tree) and click; dashed lines
  where generations are not known, dashed boxes where the reports differ; the box chosen: its names, kind, whose son,
  the children shown, how many generations from the root, the notes, his life (written for isnady), the hadith that
  name a prophet (the Sunni and the Shia books apart, each opening in its book), Open in Narrators, His family, His line
  of learning, ☆ the narrator and ☆ this place in the tree; find in a tree or a narrator, ★ the famous Companions. The
  links that waited for this page now open it: the Narrators page (his family, his line of learning, his place in the
  tree of Quraysh, and its right-click menu), the end of a chain on Isnad Chains and on Search, a member on Companions.
  **`iy-rs tree prophets|quraysh|family|learning [NAME] [--depth] [--width] [--hadith]`** word for word as `iy tree`.
  New in the core: `genealogy.rs` (the written trees, find, the families read from the names — kept while the
  database is unchanged —, the lines of learning, the hadith that name a prophet); gen_tables writes
  data/genealogy.json.
- **Bookmarks as the Python window has it (RS13).** From gui/bookmarks_page.py: the folders as a tree (All bookmarks,
  Not in a folder, folders inside folders, with their counts), a bookmark dragged onto a folder (or many, chosen with
  Ctrl), every kind with its colour and sign, the detail line (a narrator's road, generation, death and verdict; a
  genealogy's tree), the subtitle, its folders and its note; Open, Folders (ticks), Note, Remove; the right-click
  menus of a bookmark and of a folder (new folder inside, rename, move into, delete); a bookmark opens where it
  belongs (a hadith in its book, a narrator, a scholar, a term, a chapter, a place in a genealogy). Export and import
  go with File → Export / Import, which come later (they say so). **`iy-rs bookmark list|folders|add|remove|export|
  import`** as `iy bookmark`, on the same bookmarks.json. New in the core: the whole `bookmarks.Store` (folders,
  paths, filing, merging) and the references of every kind. The ☆ of every kind now says what it adds (it said "this
  hadith" on all of them).
- **Learn as the Python window has it (RS13).** From gui/learn_page.py: the glossary in colour (each category its
  colour and sign: the chips, the list, the band of a term's card, its short definition, its related terms), in
  English, Türkçe or العربية, a search, a category alone; a term (its names, In short, In detail, the source, ☆, the
  related terms, more of its category); History and method: the four articles with their blocks of numbers counted
  live from this database (the corpus, the traces of writing, the mutawatir hadith, the timeline), each counted once
  in a thread of its own. **`iy-rs term`** and **`iy-rs learn`** word for word as `iy term` and `iy learn`. New in the
  core: `learn.rs`; gen_tables writes data/learn.json. The wordings are looked for as plain words between word
  boundaries (the same matches as Python's regular expressions, in about a second instead of minutes).
- **Fixed: Isnad Chains.** The Companions page (RS7) named some of its classes as Isnad Chains names its own
  (`cp-row`, `cp-title` …): the rows of Isnad Chains took the Companions' height and line. The Companions' are now
  `cmp-…`.
- 32 more parity cases (164 in all).

- **Three pages at once (Bayram: "bir sonraki evreye geç ama biraz çok yap. tek tek gitmeyelim").** Books, Hadith
  Scholars and Companions and the Household, each built again from its Python page and compared with the Python window
  side by side.
- **Books as the Python window has it (RS-WIN3c).** From gui/books_page.py: the shelf (Sunni, Shia, all; by kind), a
  book's contents as a tree, a chapter read in its own order — the hadith as Search draws them (every text, nothing
  folded), the sira's sections, the lives of the tabaqat, the rijal entries, the cross-references — four at first and
  more as you read; ⏮ ‹ › ⏭ through the chapters and their place typed in; the hadith number field (hadith_nav) going
  to a hadith of the book; where you left each book (the same state.json); 🔖 Markers (put one where you are reading,
  rename, remove, remove all, go to one, where you left each book, forget it); Search in this chapter; the right-click
  menus of a book and of a chapter. A hadith, a person or a chapter opened from Search, Isnad Chains or Narrators opens
  here at its place, and each is a place in Back and Forward. ⏳ (each says so): the Qur'an reader, the PDF, the
  waiting and import rows of a book not imported. **Fixed (Python too):** the Books tree never set the Arabic font on
  an Arabic chapter title (a doubled backslash in books_page.py).
- **Hadith Scholars as the Python window has it (RS5).** From gui/scholars_page.py: All / Sunni / Shia / Huffaz; the
  scholars by role (compilers, graders, critics) with their names in the interface language, the Arabic and the dates;
  a scholar: the name card with ☆, his tradition's measure, his works, Open his books, Open him as a narrator, his life
  (written for isnady, or read from his rijal entry), what a compiler, a grader and a critic is; his collection (hadith,
  chains read, split, reaching the Prophet or a Ma'sum, identified; his teachers and the Companions — on road B whom his
  chains reach — as bars that open the narrator); his grades (the groups, Sunni or Imami, his most frequent wordings,
  the agreement with every other grader of his tradition with Cohen's kappa and the warning when it is too high,
  strictness by order only); his verdicts on narrators (Ibn Hajar's twelve ranks, or the Imami terms and the creeds).
  The Huffaz: al-Dhahabi's Tadhkirat al-Huffaz, 1,176 masters in 21 generations — the list by generation with a name
  to look for and a generation to choose, the book at a glance (each generation's count and years, by century), a
  hafiz (his number, generation, death and whose year it is, al-Mizzi's signs, his Taqrib entry with its verdict and
  chain links, his entry in the Tadhkira to read). The right-click menus, Back and Forward; a scholar found by Search
  opens here.
- **`iy-rs scholar [NAME] [--tradition] [--huffaz] [--tabaqa N]`**, word for word as `iy scholar` (`--source`, the
  Tadhkira's text, stays with the Python isnady). New in the core: `scholars::{present, grader_names, compiler_stats,
  grader_stats, critic_stats, written_life}`, `huffaz.rs` (index, people, reading, generations, by_century, find),
  `cache.rs` (a count kept while the database is unchanged, as core/cache.py), `grades::isnad_only`, `i18n::dates`;
  gen_tables writes data/huffaz.json.
- **Companions and the Household as the Python window has it (RS7).** From gui/companions_page.py: Sunni / Shia; the
  ten promised Paradise, the people of the cloak, the Mothers of the Believers, the Fourteen Infallibles on the Shia
  road; a group: what the sources say of it, its members two to a row (his death, his chain links and hadith — on the
  Shia road the chains that end at him and those that end at an Imam not named —, the first lines of his life, Life
  and narrations, In the family tree), the hadith that name it as Search draws them.
- **`iy-rs group [ID] [--tradition] [--lang] [--width]`**, word for word as `iy group`. New in the core: `sahaba.rs`;
  gen_tables writes data/sahaba.json (the groups, the boxes of the tree of Quraysh they need).
- 26 more parity cases (132 in all). The texts' `{x:.1f}` and `{s:+.2f}` are now filled in the window as Python fills
  them.

- **The Isnad Chains page as the Python window has it (RS-WIN3b).** Built again from gui/isnad_page.py,
  chain_widgets.py (ChainNode), hadith_nav.py and chapter_picker.py and compared with the Python window side by side,
  hadith by hadith (one chain, four chains joined by tahwil, a tahwil meeting, a chain from the hadith before, a text
  going on from the one before, a book without chains, al-Kafi with al-Kulayni's group and a raised chain, Turkish).
  The book list with the Sunni and Shia collections apart under their headings, 📖 From the contents… (the chapters as
  a tree, opened at the hadith shown; the hadith of a chapter with the start of their text and how far each chain was
  read; a word looked for among them; a double click or Show chain), Random hadith; the number field with the book's
  last number beside it, the numbers that begin with what is typed, the arrow keys and the mouse wheel stepping through
  the book, Show chain, ⏮ ‹ › ⏭ and "hadith 93 of 7,583 in this book" (hadith_nav, also for Books in RS-WIN3c); a
  number the book does not have, said with how the book writes its numbers, its range and Show … instead. The
  overview: per book the chains read, split into narrators, reaching the Prophet (a Ma'sum on road B), narrators per
  chain, identified in the Taqrib or al-Najashi, and why the rest were kept whole; a book opens its first chain. A
  hadith: what the page says first, the count of its chains, each chain as a timeline — the compiler's book (opening the
  hadith in Books), each link with its term and what the critics took it to mean, the name as written and its reading,
  the narrator in the rijal work with his verdict, rank, tabaqa and death (opening him on Narrators) or why he is not
  identified (a name several narrators bear opens them on Search), the tahwil meetings, al-Kulayni's groups, whom it
  reaches (the Genealogies: not here yet) — then the Arabic with the chain in lighter ink and the chain in words in
  Turkish and English. Opened from Search, Narrators or Books, the hadith is a place in Back and Forward; a name looked
  for opens Search on Narrators, as in the Python window.
- **`iy-rs isnads`**: the report of every book as `iy isnads` prints it, word for word (reading the chains again,
  `--rebuild`, stays with the Python isnady). New in the core: `isnad::{hadith_id, numbers_starting, position,
  describe, arabic_text, split_text, book_stats, known_by_book, identified_by_book, term_why}`; gen_tables also writes
  what each transmission term meant to the critics and the reasons a chain was kept whole. 4 more parity cases (106 in
  all).
- **Fixed:** Search showed no hadith after RS-WIN3a (a function of the Narrators page had the name of the one that
  draws a hadith's card). The Python window's Isnad Chains page opened with no book chosen and its buttons off
  (`fill_book_combo` took the line between the Sunni and the Shia books); it now opens at the first book, and isnady-rs
  does the same.

- **The Narrators page as the Python window has it (RS-WIN3a).** Built again from gui/narrators_page.py, name_card.py
  and life_card.py and compared with the Python window side by side. Left: All / Sunni / Shia, the overview of each
  road (how many narrators from which works, how many names of its chains are identified), the search as you type with
  the famous ones by any spelling first, ★ Famous Companions (Famous narrators on road B) group by group, the filters
  under their titles — generation, Ibn Hajar's rank or the Imami assessment, the six books by Ibn Hajar's marks —
  coloured when chosen, Clear filters, the list 200 at a time and the next ones at its end, its right-click menu (Open,
  his family, his line of learning, his entry in the rijal work, the bookmark, Copy). Right: the name card (the name he
  is known by and its Arabic, his full name, how he is known, the parts of his name and what they mean, ☆), the
  Genealogies links, his life — written for isnady, or read from the rijal work and the chains — with its facts, its
  teachers and students looked for among the narrators, the classical entry in its author's words when the work is
  downloaded, the sources; what the critics say (the entry as the critic wrote it, every verdict with its rank and the
  glossary on the hover, tabaqa, death, how each road judges, Open his entry in the book, Ibn Hajar's marks opening
  their books), teachers and students in the imported chains with the compilers, and the hadith he is in, each opening
  its chain. A narrator opened from Search or a chain is shown in his own tradition. A drop-down shows ten items at a
  time, as Qt does.
- **`iy-rs life NAME`** (`--lang`, `--tradition`, `--limit`, `--source`), word for word as `iy life`. New in the core:
  `lives.rs` (the written lives, carried in data/lives.json by gen_tables; the lives read from the data; the classical
  entries; al-Dhahabi's huffaz), `narrators::browse_by` (the page's filters), `overview`, `name_view`,
  `py::fill_with`. 10 more parity cases (102 in all).

- **Search → Narrators and Scholars, as the Python window has them (RS-WIN2b, S3).** The drop-down's Narrators finds
  the narrators of both traditions, or of one (Tradition), by any spelling of any part of the name — Arabic, English,
  Turkish — the closest first, as `narrators.find` orders them: a famous Companion by any spelling ("Ebubekir"), a
  scholar known by the name typed ("Bukhari"), the name he is known by, the query in his name, then only in the words
  about him; close spellings after the exact ones; the same consonants read otherwise ("Bayram" and al-Barmaki) under
  "Weaker matches". Each as his card: the name he is known by and its Arabic, his full name, Sunni or Shia (with the
  work), Ibn Hajar's rank or al-Najashi's category in its colour with the Arabic on the hover, tabaqa, death, how
  often in the chains, the words matched; a click opens him on the Narrators page in his tradition; right-click: Open
  in Narrators, Copy. Scholars finds the scholars of hadith by a name or a work in any spelling, close spellings too:
  his card gives his names, dates, works and the roles the imported data gives him (compiler, grader, critic);
  right-click: Open in Hadith Scholars, the bookmark star, Copy. The count, the close and the weaker ones and the time
  beside them; 25 more at a time, the matches after the first 400 read when asked for. The web view's own menu (Back,
  Reload, Inspect Element) no longer appears where the Python window has no menu.
- **`iy-rs search --in narrators [--tradition sunni|shia]` and `iy-rs search --in scholars`**, word for word as
  `iy search --in …` prints them. New in the core: `name_parts.rs` (the parts of a name and the one he is known by),
  `scholars.rs` (the register from the Python isnady, roles, search, named, as_narrator), `narrators::browse`, `find`,
  `find_more`, `difflib.rs` (Python's SequenceMatcher ratio, letter for letter); the scholars' register and the name
  parts' places in data/tables.json, the people cards' tables in data/window.json. 16 more parity cases (92 in all).

- **The Search page as the Python window has it (RS-WIN2; Bayram: "iy ile iy-rs birbirinin aynısı olacak! Temalardan
  ayarlardan ... arayüzden ... hepsi aynı olacak").** The page is built again from gui/search_page.py, widgets.py and
  chain_widgets.py, piece by piece, and compared with the Python window side by side: ⌂ back to the start (Alt+Home);
  what is searched (Hadith, Narrators, Scholars — the last two say they come next); the words with their clear
  button; Match (all words, any word, exact phrase, by meaning); Whole words only; the books, ticked by tradition
  (Sunni, Shia, other) with All, Sunni, Shia, None; the grades in the Sunni and the Imami scales with "every grader
  agrees" and "count al-Bukhari's and Muslim's hadith as sahih"; the languages, and those the data repository has
  more of; a chapter chosen; the count and time with the grades' and the chapter's share; Export these results. The
  welcome: the verse, the examples, the recent searches and Clear. Nothing found says why (other spellings, the
  grades, the chapter). Each hadith as its card: the book in the interface's language, ☆ (the same bookmarks.json as
  Python), Export, In its book, View chain; Also narrated in (takhrij) and Verses it names; the chain right to left,
  the compiler at its head, each narrator with his verdict, tabaqa and death on the hover and the words in Turkish and
  English under him, whom it reaches; the grades (with the glossary's words), "In the Sahihayn: sahih"; the texts in
  the content languages with the matches gilded, the others folded; the right-click menus of a card, a text and a
  name. 25 more at a time; the cards come a few at a time so the window never stops.
- **The look of every theme from the Python isnady.** data/window.json now carries every token of every theme
  (colours, typefaces, roundness, room), the reader's typefaces of each script, the rank colours, the compilers,
  whom a chain reaches in Arabic and the catalog's language names; the window draws corners and room as
  theme.stylesheet scales them, sizes in points as Qt does, the interface's typeface as Qt takes it, each text's line
  height as a share of its typeface's own, and Qt-like tooltips. The typefaces of the friendlier themes (Nunito,
  Lexend, Baloo 2, Noto Naskh Arabic) are bundled as Python bundles them (SIL OFL).
- **`iy-rs search` filters (GR-FLT, SRCH-SEC1, S4):** `--grade` (sahih, hasan, daif, very-weak, fabricated, ungraded;
  imami-sahih, imami-hasan, muwaththaq, imami-daif, imami-ungraded), `--every-grader`, `--no-sahihayn`, `--chapter
  BOOK:CHAPTER`, `--recent`, `--clear-recent`, `iy-rs search` with no words; `--in` and `--tradition` taken. New in the
  core: `grades.rs`, `bookmarks.rs`, `quran.rs`, `takhrij.rs`, `works::hadith_under`, `books::more_languages`,
  `search::recent_items`/`clear_recent`, `config::get`. 12 more parity cases.

- **The frame of the window, as the Python window has it (RS-WIN1; Bayram, 2026-11-04: "iy-rs de neden iy deki gibi
  menu yok? … iy ile iy-rs birbirinin aynısı olacak! Temalardan ayarlardan ... arayüzden, prosedürlerden … hepsi aynı
  olacak").** The menu bar: File, Edit, View, Tools and Help with every item of the Python window, in its order, with
  its separators, its shortcuts and its letters (Alt+D opens Dosya in Turkish). What isnady-rs already does works
  there: Open Data Folder, Profiles (switching), Quit; Find, Copy, Back, Forward; every section (Ctrl+1 … Ctrl+9),
  Interface Language (English and the translated languages first, the others in their own submenu, each with its
  name in the interface language and how much of it is translated), Content Languages (ticked in place, applied when
  the menu closes), Theme (Follow system = Sky by day, Starry Night by night, and the ten themes), Reading Text Size
  (Ctrl++, Ctrl+−, Ctrl+0), Full Screen (F11); Search Tips, Keyboard Shortcuts, Licences, isnady on GitHub, Report an
  Issue, About isnady. What it does not do yet (Data Sources, Export, Import, Preferences, the Tools, Check for
  Updates, Check Installation, Log, making or renaming profiles) says so and names its place in the Python window.
  The sidebar: Back and Forward (◀ ▶, Alt+Left, Alt+Right, the mouse's own buttons; sections, chains, books,
  chapters and narrators), the sections in the order chosen (view.sidebar) with their signs, the Interface and
  Content buttons with their menus, the footer "N hadith in M books / version X". Every choice is written to the
  same settings.json in the same form as `config.set` writes it (byte for byte), so the Python window opens with
  it. The sections, themes, languages, shortcuts and search tips come from the Python isnady through
  `tools/gen_tables.py` into `data/window.json`, read from its source without Qt; `--check` keeps them its own. New
  in the core: `config::set`, `state_forget`, `all_profiles`, `switch_profile`, `i18n::languages`.

- **The narrators (RS4; Bayram, 2026-11-04: "bir sonraki problemi çöz (Rust için)").** `iy-rs narrator` as `iy
  narrator`, word for word: a name in Arabic or Latin letters (the consonant skeleton, "Zuhri" = الزهري), close
  spellings ("Buhaari", "zuberyyyr", زبيير), the famous ones by any spelling people type ("Ebubekir", "Omer ibn
  Hattap", "Hz. Ali") first, `--famous` group by group, `--tradition`, `--limit`; each with his other names, tabaqa,
  death, every verdict (Ibn Hajar's rank, al-Najashi's category and school), the book marks, and for one narrator his
  teachers, students, the compilers who narrate from him and his hadith. New in the core: `people.rs`. The window's
  **Narrators** page: the famous ones group by group, the search as you type, a narrator with everything above, his
  teachers and students to open, his hadith to open as chains. Parity: 64 cases (14 of them narrators); 284 lookups
  on the test database, the same as Python's.

- **The books (RS3; Bayram, 2026-11-03: "bir sonraki aşamayı yap rust ile").** `iy-rs book` as `iy book`, word for
  word: the shelf (`--tradition`), a book's chapters in reading order, a chapter with its hadith in the languages asked
  for, the sira's and the tabaqat's sections wrapped as Python's textwrap wraps them, and the reader's places and
  markers (`--resume`, `--mark`, `--marks`, `--go`, `--unmark`, `--forget`) in the same state.json. `iy-rs chain BOOK
  --chapter CH` lists a chapter's hadith with how far each chain was read. New in the core: `works.rs` (with the book
  and chapter titles and the tables of contents of Musnad Ahmad and al-Darimi, from the Python isnady through
  `tools/gen_tables.py` into `data/books.json`), `readmarks.rs`, and `py::fill` (Python's textwrap). The window's
  **Books** page: the shelf, a book's contents, a chapter to read with View chain, previous and next, where you left
  each book. Parity: 50 cases (15 of them books); every book of the test database with three chapters each, the
  same as Python's.

- **The window: `isnady-rs` (RS6 begins; Bayram, 2026-11-03: "GUI ne zaman olacak?" → "başla").** A new crate,
  `isnady-gui`, with Tauri 2: the pages are drawn by the system's web view (WebView2 on Windows, WebKitGTK on Linux,
  WebKit on macOS), so Arabic, right to left and with its vowels, renders exactly, in Amiri. The sidebar of the Python
  window in its order; **Search** and **Isnad Chains** work, word for word with the same core as `iy-rs`; the other
  pages say they come one at a time and that the Python window has them meanwhile. The interface follows the settings
  of the Python isnady: its language (English, Turkish, Arabic right to left — the same catalogs, written by
  `tools/gen_tables.py`), its theme (all eleven) and the languages of the texts.
- `tools/gen_tables.py` also writes the interface catalogs (`crates/isnady-core/data/i18n/<code>.json`) and checks
  them; `tools/bump_version.py` bumps `isnady-gui` too. The workflows install WebKitGTK on Linux; a Release carries
  `isnady-rs` beside `iy-rs`.

- **`iy-rs chain` (RS2), word for word as `iy chain`.** `iy-rs chain BOOK` gives the book's numbers; `iy-rs chain BOOK
  NUMBER` shows every chain of the hadith: each link with its term, the narrator Ibn Hajar's Taqrib or al-Najashi
  identifies (tabaqa, year of death, the first verdict, how sure the match is), tahwil meetings, al-Kulayni's groups
  and unnamed narrators, whom the chain reaches, and the chain in words in Turkish and English (`--lang`), with
  `--raw`. It takes about 30 ms. Reading the chains and identifying the narrators stay with the Python isnady: after
  books are imported, one `iy chain` does it, then `iy-rs chain` shows what it stored.
- **The word lists come from the Python isnady.** `tools/gen_tables.py` writes the names list, the Companions' names,
  the Ma'sumun, the terms, the Turkish of the chain's words and the patterns into `crates/isnady-core/data/tables.json`;
  the Parity workflow checks they are still the Python isnady's.
- **Parity: 35 cases**, 17 of them chains, on road A (Ibn Hajar's Taqrib) and road B (al-Najashi, Sifat al-Shi'a);
  the Parity workflow imports those two rijal works and a Shia book too.

## [0.7.4] — 2026-11-03

- **The first isnady-rs (Bayram, 2026-11-03: "isnady-rs ile olur. Ama birebir aynı olması lazım … sürüm numaraları
  birebir aynı olsun").** A Rust workspace: `isnady-core`, the core, and `isnady-cli`, the command line `iy-rs`. It
  reads the data folder, the database (schema 8) and the settings of the Python isnady 0.7.4.
- **Search, word for word as the Python one.** The same normalisation, the same search index (FTS5 trigram) and the
  same order of the books. all, any and phrase, whole words, books, languages, paging and width, wildcards (`?` `*`)
  and near spellings. The recent searches go into the same list as the app. `iy-rs search النيات` takes about 60 ms
  where the Python `iy` takes about 900 ms, most of it starting Python.
- `iy-rs sources`, `iy-rs datadir`, `iy-rs -V`.
- **Parity, checked.** `tools/parity.py` runs 18 cases with both programs and compares what they print. The
  **Parity** workflow runs it on every push and before every release, on books imported by the Python isnady of the
  same tag. PARITY.md lists what is ported and what is not yet.
- Releases: `iy-rs` for Windows, Linux and macOS (Apple silicon and Intel) on GitHub Releases, built by the
  **Release** workflow for every tag `vX.Y.Z`.
- **crates.io:** `cargo install isnady` gives `iy-rs`, as `pip install isnady` gives `iy`. The command-line crate is
  now `isnady` and the core is `isnady-core`. The **crates.io** workflow publishes both after every Release.
- **The README is isnady's own, word for word,** under a short head that says what `iy-rs` does today
  (`tools/sync_readme.py`; `tools/bump_version.py` runs it).
