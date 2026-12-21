"""Parity: the Rust iy-rs and the Python iy give the same answer — word for word.

Runs every case below with both programs on the same data folder and compares what they print; only the time a
search took ("in 61 ms") and the number `iy chain BOOK` picks at random are left out of the comparison. Run it before every release (the release blocks do):

    python tools/parity.py                              # the Python iy on PATH, target/release/iy-rs
    python tools/parity.py --python "python -m isnady" --rust target/release/iy-rs.exe
    python tools/parity.py --data-dir /tmp/isnady-test  # another data folder (ISNADY_DATA_DIR)

Exit code 0 when every case is the same, 1 otherwise (the differences are printed, the first lines of each).
"""

import argparse
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile

# al-Kashshi as OpenITI keeps it (isnady-data copies the same text)
KASHSHI_URL = ("https://raw.githubusercontent.com/OpenITI/0475AH/master/data/0460ShaykhTusi/"
               "0460ShaykhTusi.IkhtiyarMacrifatRijal/0460ShaykhTusi.IkhtiyarMacrifatRijal.Shia002932VolsBK1-ara1.mARkdown")

CASES = [
    ["version"],
    ["datadir"],
    ["sources"],
    ["search", "النيات"],
    ["search", "إنما الأعمال بالنيات", "--mode", "phrase"],
    ["search", "الصلاة", "--limit", "5", "--offset", "3"],
    ["search", "الصلاة", "--book", "bukhari", "--limit", "3"],
    ["search", "صلاة", "زكاة", "--mode", "any", "--limit", "4"],
    ["search", "قال", "النبي", "--whole-words", "--limit", "3"],
    ["search", "niyet", "--language", "Turkish", "--limit", "3"],
    ["search", "intentions", "--limit", "3", "--all-texts"],
    ["search", "komşu", "--limit", "3"],
    ["search", "مسل*", "--limit", "3"],
    ["search", "ي?من", "--limit", "3"],
    ["search", "الصلاه", "--limit", "2", "--width", "80"],
    ["search", "النياتت", "--limit", "2"],                      # not found as typed: its near spellings
    ["search", "«قَالَ: لا يُؤْمِنُ»", "--mode", "phrase", "--limit", "2"],
    ["search", "zzzqqq"],
    # the search by grade and in a chapter (RS-WIN2, GR-FLT, SRCH-SEC1); the recent searches (S4)
    ["search", "الصلاة", "--grade", "sahih", "--limit", "3"],
    ["search", "صلاة", "--grade", "daif", "--grade", "hasan", "--every-grader", "--limit", "3"],
    ["search", "الصلاة", "--grade", "sahih", "--no-sahihayn", "--limit", "2"],
    ["search", "الصلاة", "--grade", "sahih", "--book", "bukhari", "--limit", "2"],
    ["search", "الله", "--grade", "imami-sahih", "--grade", "muwaththaq", "--limit", "2"],
    ["search", "niyet", "--grade", "ungraded", "--limit", "2"],
    ["search", "النيات", "--grade", "fabricated"],
    ["search", "الصلاة", "--chapter", "riyad:3", "--limit", "3"],
    ["search", "قال", "--chapter", "bukhari:1", "--grade", "sahih", "--limit", "2"],
    ["search", "الصلاة", "--chapter", "riyad:nosuch"],
    # the shelves and whose word (2026-12-21): the hadith collections alone, the Prophet's words, the athar
    ["search", "الصلاة", "--shelf", "hadith", "--limit", "2"],
    ["search", "الصلاة", "--words-of", "hadith", "--limit", "2"],
    ["search", "الصلاة", "--words-of", "athar", "--limit", "2"],
    ["search", "الصلاة", "--shelf", "zuhd", "--shelf", "fiqh"],
    ["search", "--recent"],
    ["search"],
    # the narrators and the scholars by name (S3, RS-WIN2b): both traditions, the closest first; close spellings,
    # the same consonants read otherwise, the famous ones by any spelling, the scholars by a name or a work
    ["search", "--in", "narrators", "Abu Hurayra"],
    ["search", "--in", "narrators", "الزهري"],
    ["search", "--in", "narrators", "Ibn Umar", "--limit", "5"],
    ["search", "--in", "narrators", "Âişe"],
    ["search", "--in", "narrators", "Bayram"],
    ["search", "--in", "narrators", "zuberyyyr"],
    ["search", "--in", "narrators", "Ebubekir", "--limit", "3"],
    ["search", "--in", "narrators", "Bukhari", "--limit", "3"],
    ["search", "--in", "narrators", "Zurara", "--tradition", "shia", "--limit", "4"],
    ["search", "--in", "narrators", "Muhammad", "--limit", "3", "--offset", "398"],
    ["search", "--in", "narrators", "qqqzzz"],
    ["search", "--in", "scholars", "Buhârî"],
    ["search", "--in", "scholars", "ابن حجر"],
    ["search", "--in", "scholars", "Sünen"],
    ["search", "--in", "scholars", "Albnai"],
    ["search", "--in", "scholars", "qqqq"],
    # the lives (BIO2, RS-WIN3a): written for isnady, or read from the data; in English, Turkish, Arabic
    ["life", "Abu Hurayra"],
    ["life", "Ebu Hureyre", "--lang", "tr"],
    ["life", "muhammad"],
    ["life", "أبو بكر", "--lang", "ar"],
    ["life", "Bayram"],
    ["life", "Bayram", "--lang", "tr"],
    ["life", "Abu Bakr", "--limit", "3"],
    ["life", "Zurara", "--tradition", "shia", "--lang", "tr"],
    ["life", "Aisha", "--limit", "2"],
    ["life", "qqqzzz"],
    # the chains (RS2): read by the Python isnady, shown by both; road A with Ibn Hajar's Taqrib, road B with al-Najashi
    # the report of every book (RS-WIN3b: the overview of the Isnad Chains page)
    ["isnads"],
    ["chain", "bukhari", "1260"],
    ["chain", "muslim", "133"],
    ["chain", "kafi", "1:4"],
    ["chain", "nawawi"],
    ["chain", "nawawi", "1"],
    ["chain", "nawawi", "2", "--raw"],
    ["chain", "nawawi", "10", "--lang", "tr"],
    ["chain", "nawawi", "15", "--lang", "en,tr,ar"],
    ["chain", "riyad", "1"],
    ["chain", "riyad", "12"],
    ["chain", "riyad", "100"],
    ["chain", "riyad", "500", "--raw"],
    ["chain", "shamail", "1"],
    ["chain", "shamail", "7"],
    ["chain", "shamail", "40", "--lang", "en"],
    ["chain", "sifat-shia", "1"],
    ["chain", "sifat-shia", "5", "--raw"],
    ["chain", "sifat-shia", "20"],
    ["chain", "nawawi", "999"],                        # a number the book does not have
    ["chain", "nosuch", "1"],
    # the books (RS3): the shelf, a book's chapters, a chapter; the hadith of a chapter to choose a chain from
    ["book"],
    ["book", "--tradition", "all"],
    ["book", "--tradition", "shia"],
    ["book", "riyad"],
    ["book", "riyad", "3"],
    ["book", "riyad", "12", "--limit", "3", "--width", "60"],
    ["book", "shamail", "2", "--language", "English"],
    ["book", "nawawi", "1"],
    ["book", "sifat-shia", "1", "--limit", "5"],
    ["book", "taqrib", "2", "--limit", "4"],
    ["book", "riyad", "999"],
    ["book", "nosuch"],
    ["chain", "riyad", "--chapter", "1"],
    ["chain", "shamail", "--chapter", "3"],
    ["chain", "riyad", "--chapter", "nosuch"],
    # the narrators (RS4): by Arabic or Latin letters, close spellings, the famous ones by any spelling
    ["narrator", "--famous"],
    ["narrator", "--famous", "--tradition", "shia"],
    ["narrator", "--famous", "--tradition", "all"],
    ["narrator", "الزهري"],
    ["narrator", "ابو هريرة", "--limit", "1"],
    ["narrator", "Ebu Bekir"],
    ["narrator", "Omer ibn Hattap"],
    ["narrator", "Zuhri", "--limit", "3"],
    ["narrator", "Buhaari"],
    ["narrator", "Aysha", "--limit", "1"],
    ["narrator", "Ibn Abbas", "--limit", "1"],
    ["narrator", "زرارة", "--tradition", "shia"],
    ["narrator", "zzzqqq"],
    ["narrator"],
    # the hadith scholars (RS5): the list, one scholar with what the data measures of him; al-Dhahabi's huffaz
    ["scholar"],
    ["scholar", "--tradition", "all"],
    ["scholar", "--tradition", "shia"],
    ["scholar", "bukhari"],
    ["scholar", "albani"],
    ["scholar", "kulayni"],
    ["scholar", "majlisi"],
    ["scholar", "najashi"],
    ["scholar", "ibn", "hajar"],
    ["scholar", "behbudi"],
    ["scholar", "nobody"],
    ["scholar", "--huffaz"],
    ["scholar", "--huffaz", "--tabaqa", "3"],
    ["scholar", "--huffaz", "zuhri"],
    ["scholar", "--huffaz", "abu", "hurayra"],
    ["scholar", "--huffaz", "الشافعي"],
    ["scholar", "--huffaz", "yahya", "--tabaqa", "7"],
    ["scholar", "--huffaz", "nothingx"],
    # the Companions and the Household (RS7): the groups of each road, one group with its members
    ["group"],
    ["group", "--tradition", "shia"],
    ["group", "ten"],
    ["group", "kisa", "--width", "60"],
    ["group", "mothers", "--lang", "tr"],
    ["group", "masumin"],
    ["group", "masumin", "--lang", "ar"],
    ["group", "nope"],
    # the Sira as a timeline (RS8)
    ["sira"],
    ["sira", "--lang", "tr"],
    ["sira", "badr"],
    ["sira", "elephant"],
    ["sira", "hijra", "--lang", "tr"],
    ["sira", "revelation", "--lang", "ar"],
    ["sira", "uhud", "--width", "60"],
    ["sira", "nope"],
    # the genealogies (RS11)
    ["tree", "prophets"],
    ["tree", "quraysh"],
    ["tree", "prophets", "Musa"],
    ["tree", "prophets", "Musa", "--hadith"],
    ["tree", "prophets", "isa", "--hadith"],
    ["tree", "quraysh", "هاشم"],
    ["tree", "prophets", "xyz"],
    ["tree", "family"],
    ["tree", "family", "Ibn Umar"],
    ["tree", "family", "عبد الله بن عمر"],
    ["tree", "learning", "Zuhri"],
    ["tree", "learning", "مالك بن أنس", "--depth", "1", "--width", "3"],
    # the glossary and History and method (RS13)
    ["term"],
    ["term", "sahih"],
    ["term", "mursal", "--lang", "tr"],
    ["term", "tadlis", "--lang", "ar"],
    ["term", "--search", "kunya"],
    ["term", "xyzq"],
    ["learn"],
    ["learn", "tadwin"],
    ["learn", "writing", "--lang", "tr"],
    ["learn", "method", "--lang", "ar"],
    ["learn", "numbers"],
    ["learn", "weighing", "--lang", "tr"],
    ["learn", "booktypes", "--lang", "tr"],
    ["learn", "nope"],
    # RS9 written sources, RS10 the Qur'an, RS14 settings, RS18 the cache and the log
    ["sahifa"],
    ["sahifa", "--tradition", "shia", "--lang", "tr"],
    ["sahifa", "hammam", "--limit", "15"],
    ["sahifa", "sadiqa", "--lang", "tr"],
    ["sahifa", "jamia"],
    ["sahifa", "chains-shia", "--limit", "5", "--lang", "ar"],
    ["sahifa", "chains-sunni"],
    ["sahifa", "nope"],
    ["quran"],
    ["quran", "--lang", "tr"],
    ["quran", "2:255"],
    ["quran", "33:28-34", "--hadith"],
    ["quran", "24:30-31", "--hadith", "--lang", "tr"],
    ["quran", "editions"],
    ["quran", "search", "mercy", "--limit", "5"],
    ["quran", "search", "الرحمن", "الرحيم"],
    ["quran", "115"],
    ["config", "list"],
    ["config", "get", "text.arabic.size"],
    ["config", "get", "nope"],
    ["config", "set", "view.theme", "blue"],
    ["profile", "list"],
    ["cache"],
    ["log", "--path"],
    # the statistics (RS12): the corpus, the graders, the hadith model, the laboratory, both roads apart
    ["stats"],
    ["stats", "corpus"],
    ["stats", "narrators", "--limit", "3"],
    ["stats", "chains", "--book", "kafi"],
    ["stats", "grades", "--book", "@shia"],
    ["stats", "books"],
    ["stats", "corpus", "--book", "@all", "--limit", "2"],
    ["stats", "graders"],
    ["stats", "graders", "--book", "kafi"],
    ["stats", "graders", "--book", "abudawud", "--limit", "3"],
    ["stats", "model", "--book", "tirmidhi", "--limit", "2"],
    ["stats", "model", "--book", "@shia"],
    ["stats", "model", "--grader", "albani", "--limit", "1"],
    ["stats", "lab", "--book", "abudawud", "--limit", "4"],
    ["stats", "lab", "--book", "@shia", "--limit", "3"],
    ["stats", "lab", "--limit", "3"],
    ["stats", "--explain"],
    ["stats", "--explain", "kappa"],
    ["stats", "--explain", "nosuch"],
    # the data sources (RS16): the formats, the repositories, the catalog with what is imported, what changed
    ["formats"],
    ["repo", "list"],
    ["repo", "show", "fawazahmed0", "--refresh"],
    ["repo", "show", "nosuch"],
    ["repo", "remove", "isnady"],
    ["catalog", "list"],
    ["catalog", "list", "--repo", "thaqalayn"],
    ["catalog", "list", "--repo", "nosuch"],
    ["catalog", "updates"],
    ["catalog", "languages"],
    ["catalog", "languages", "add"],
    ["catalog", "remove", "nosuch"],
    ["catalog", "delete", "nosuch"],
    ["catalog", "add", "T", "nosuchformat", "x.json"],
    ["catalog", "import", "nosuch"],
    ["catalog", "update"],
    ["import", "nosuchformat", "x.json"],
    ["import", "isnady", "/nonexistent/book.json"],
    ["import", "isnady-sahifa", "/nonexistent/sahifa.json"],
    ["import", "taqrib", "/nonexistent/taqrib.md"],
    ["import", "najashi", "/nonexistent/najashi.md"],
    ["import", "openiti-work", "/nonexistent/work.md"],
    ["import", "fawazahmed0", "/nonexistent/editions.json"],
    ["import", "table", "/nonexistent/x.csv"],
    ["quran", "remove", "nosuch-edition"],
    ["database"],
    # export and import-data (EX1, A3): what there is; the files themselves are compared by tools/parity_export.py
    # the meaning index and takhrij before they are built (YZ1, A4); built, by tools/parity_ai.py
    ["ai", "status"],
    ["search", "--mode", "meaning", "niyet"],
    ["tahric", "riyad", "1"],
    ["tahric", "riyad", "999999"],
    ["export", "--list"],
    ["export"],
    ["export", "book", "nosuchbook"],
    ["import-data", "bookmarks", "/nonexistent/bookmarks.json"],
    ["remove", "nosuch"],
    # the chain reader and the narrator matcher (RS17): every chain read again, every narrator identified again —
    # the report, and (tools/parity_db.py) the same rows in the database
    ["isnads"],
    ["isnads", "--rebuild"],
    ["chain", "bukhari", "1"],
    # isnady's own inference (0.7.8): off by default, turned on (each guessed narrator marked in the chain), off again
    ["guess"],
    ["guess", "on"],
    ["chain", "nawawi", "1"],
    ["chain", "kafi", "1:4"],
    ["guess"],
    ["guess", "off"],
    ["chain", "nawawi", "1"],
    # every way of identifying, its parameters and what it decided (0.8.0): shown, changed, wrong, back to the defaults
    ["narrator-rules"],
    ["narrator-rules", "set", "teacher.min_tabaqa=8", "famous=off", "neighbours.lead=2.5", "impossible.death_years=60"],
    ["chain", "nawawi", "1"],
    ["narrator-rules", "set", "nosuch=off"],
    ["narrator-rules", "set", "name=off"],
    ["narrator-rules", "set", "teacher.min_tabaqa=x"],
    ["narrator-rules", "reset", "teacher"],
    ["narrator-rules", "reset"],
    ["narrator-rules"],
    # al-Kashshi's book of men (0.8.1): read the same, its men the same, the Shia chains read with it the same
    ["import", "kashshi", "/nonexistent/kashshi.md"],
    ["import", "kashshi", KASHSHI_URL],
    ["book", "kashshi", "1", "--limit", "5"],
    ["narrator", "زرارة بن أعين", "--tradition", "shia"],
    ["narrator", "أبي الجارود", "--tradition", "shia"],
    ["chain", "sifat-shia", "1"],
    ["chain", "sifat-shia", "20"],
    ["narrator-rules"],
    # the rest of the Four Books (0.8.2): al-Saduq's al-Faqih and al-Tusi's al-Istibsar (parity.yml imports them),
    # their numbers, the compiler's words between the hadith and the chains of isnady-isnad-16
    ["book", "faqih", "1", "--limit", "5"],
    ["book", "istibsar", "1", "--limit", "3"],
    ["chain", "faqih"],
    ["chain", "faqih", "1"],
    ["chain", "faqih", "4"],
    ["chain", "faqih", "6"],
    ["chain", "faqih", "146"],
    ["chain", "faqih", "0.1"],
    ["chain", "istibsar", "1:1"],
    ["chain", "istibsar", "1:2"],
    ["chain", "istibsar", "1:4"],
    ["chain", "istibsar", "1:8"],
    ["narrator", "حريز", "--tradition", "shia"],
    # al-Saduq's roads from his Mashyakha drawn at the head of al-Faqih's chains (0.8.3, isnady-isnad-17): his first
    # road, "بهذا الإسناد" as far as the man, the man named in both once
    ["chain", "faqih", "8"],
    ["chain", "faqih", "24"],
    ["chain", "faqih", "137"],
    ["chain", "faqih", "140"],
    # SR4 (0.8.4): the same name in the other Shia rijal works, their words side by side
    ["narrator", "زرارة بن أعين", "--tradition", "shia", "--limit", "1"],
    ["narrator", "محمد بن مسلم", "--tradition", "shia", "--limit", "1"],
    # BIO2b (0.8.4): a narrator's entry in al-Dhahabi's Siyar beside his read life; al-Kashshi's reports read as chains
    ["life", "سلم بن قتيبة"],
    ["life", "نافع بن عمر الجمحي"],
    ["chain", "kashshi", "208"],
    ["chain", "kashshi", "1"],
    # ST7-L (0.8.4): where the chains of a hadith's narrations meet (with the takhrij built; without it, the same line)
    ["common-link", "faqih", "140"],
    ["common-link", "kashshi", "208"],
    ["common-link", "istibsar", "1:302"],
    # 0.8.5: al-Mufid at the head of al-Tusi's chains ("أخبرني الشيخ أيده الله"); al-Saduq's father in al-Faqih (case 8)
    ["chain", "istibsar", "1:1"],
    ["chain", "istibsar", "1:14"],
    # 0.8.6: al-Tusi's roads from his Mashyakha (via al-Kulayni; al-Husayn b. Sa'id by his next road)
    ["chain", "istibsar", "1:1004"],
    ["chain", "istibsar", "1:1010"],
    # 0.8.6: the common link over a whole book; a book without one, a book not imported
    ["common-link", "faqih"],
    ["common-link", "istibsar"],
    ["common-link", "nawawi"],
    ["common-link", "nosuch"],
    # 0.8.6: a Companion's entries in al-Isaba and Usd al-Ghaba; "ابن" inside a name is "b."; al-Ghada'iri
    ["life", "مالك بن صعصعة", "--limit", "2"],
    ["life", "عقبة بن عمرو بن ثعلبة", "--limit", "3"],
    ["chain", "istibsar", "1:1018"],
    # 0.8.7: "عنه" / "وعنه" at the head of al-Tusi's chains is the man the hadith before began with (his road after
    # him); a chapter whose heading line held a chain; Companions known by their kunya in al-Isaba and Usd al-Ghaba
    ["chain", "istibsar", "1:23"],
    ["chain", "istibsar", "1:33"],
    ["book", "istibsar", "301", "--limit", "2"],
    ["life", "أبو حميد الساعدي", "--limit", "1"],
    # 0.8.8: gharib, aziz, mashhur by the count of the roads, mutawatir where al-Kattani's Nazm al-mutanathir says it;
    # a whole book; a book not imported
    ["turuq", "nawawi", "1"],
    ["turuq", "nawawi", "5"],
    ["turuq", "riyad", "1"],
    ["turuq", "riyad", "1380"],
    ["turuq", "faqih", "140"],
    ["turuq", "riyad"],
    ["turuq", "faqih"],
    ["turuq", "nosuch"],
    # 0.8.8: al-Hakim's al-Mustadrak (isnady-data, from the OpenITI corpus): its chains, his word on a hadith as its grade
    ["chain", "mustadrak", "1"],
    ["chain", "mustadrak", "4000"],
    ["book", "mustadrak", "2", "--limit", "1"],
    ["turuq", "mustadrak", "1"],
    # 0.8.9: the great collections from the OpenITI corpus (Ibn Khuzayma's Sahih here: "نا", "أنا" as words of
    # hearing, isnady-isnad-21; his copy's transmitter "أبو طاهر" not taken for another), al-Mustadrak read again
    ["chain", "ibn-khuzayma", "95"],
    ["chain", "ibn-khuzayma", "1"],
    ["chain", "ibn-khuzayma", "3079"],
    ["chain", "mustadrak", "10"],
    ["book", "ibn-khuzayma", "2", "--limit", "1"],
    # 0.8.10 (isnady-isnad-22): a word of hearing with "it" ("فحدثناه", "أخبرناه"), "كما حدثناه" at the head, "بن X"
    # where two roads meet; al-Kafi's "عنه" named where the road is the same (2:1991, 2:2002), else not (2:1986)
    ["chain", "mustadrak", "2854"],
    ["chain", "mustadrak", "7722"],
    ["chain", "mustadrak", "28"],
    ["chain", "mustadrak", "4991"],
    ["chain", "ibn-khuzayma", "2637"],
    ["chain", "kafi", "2:1991"],
    ["chain", "kafi", "2:2002"],
    ["chain", "kafi", "2:1986"],
    # 0.8.9: two books side by side; the isnad tree of a hadith's narrations as SVG
    ["compare", "nawawi", "riyad"],
    ["compare", "ibn-khuzayma", "mustadrak", "--top", "5"],
    ["compare", "nawawi", "nosuch"],
    ["isnad-tree", "nawawi", "1"],
    ["isnad-tree", "riyad", "1"],
    ["isnad-tree", "faqih", "140"],
    ["isnad-tree", "nawawi", "999"],
    # 0.8.33: the strength of the roads, word for word (core/strength.py, strength.rs)
    ["strength", "nawawi", "1"],
    ["strength", "riyad", "1"],
    ["strength", "faqih", "140"],
    ["strength", "nawawi", "999"],
    # SEY1: seyyid lineages proven by archive documents — closed for now (seyyid::OPEN): every one says so alike
    ["seyyid", "check", "tools/fixtures/seyyid_test.json"],
    ["seyyid", "check", "tools/fixtures/seyyid_bad.json"],
    ["seyyid", "check", "/nonexistent/x.json"],
    ["seyyid"],
    ["seyyid", "show", "Test"],
]

TIME = re.compile(r" in \d+ ms")
EXAMPLE = re.compile(r"(Example: iy chain \S+) \S+")     # a number chosen at random
# the statistics say whether they were computed now or read from the saved results: whichever program ran first
SAVED = re.compile(r"  \((?:from .*|computed and saved)\)$", re.M)


# A case that imports changes the data folder: the program run second would find nothing left to do (0.7.9: the
# Python isnady's "catalog update" imported every book not here, and isnady-rs had nothing to offer). Each program
# runs it on its own copy of the data folder, in which every book not here is set aside as removed by the reader
# except one small one (al-Dehlawi's forty, 12 KB): both import the same book, and "removed" is used.
ALONE = {("catalog", "update"): "isnady:al_arbain_shah_waliullah_al_dehlawi"}
# (al-Kashshi imported again into the data the Python isnady has just changed would find its narrators matched
# already: each program imports it into its own copy — the data itself has it from parity.yml)
ALONE_AS_IS = {("import", "kashshi")}
SET_ASIDE = """import sys
from isnady.core import catalog
from isnady.data import db
conn = db.connect()
new = [u["entry"] for u in catalog.updates(conn) if u["why"] == "new"]
catalog.remember(conn, [e for e in new if catalog._key(e) != sys.argv[1]], forget=True)
"""


def alone(cmd: list[str], args: list[str], env: dict, keep: str) -> tuple[int, str]:
    """Run one case on a copy of the data folder (ALONE)."""
    data = env.get("ISNADY_DATA_DIR")
    if not data:
        return run(cmd, args, env)
    with tempfile.TemporaryDirectory(prefix="parity-") as d:
        shutil.copytree(data, d, dirs_exist_ok=True)
        own = dict(env, ISNADY_DATA_DIR=d)
        if keep:
            subprocess.run([sys.executable, "-c", SET_ASIDE, keep], env=own, check=True)
        return run(cmd, args, own)


def run(cmd: list[str], args: list[str], env: dict) -> tuple[int, str]:
    p = subprocess.run(cmd + args, capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
    return p.returncode, SAVED.sub("  (saved)", EXAMPLE.sub(r"\1 N", TIME.sub(" in N ms", p.stdout)))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--python", default="iy", help='the Python isnady\'s command (default "iy")')
    ap.add_argument("--rust", default=os.path.join("target", "release", "iy-rs" + (".exe" if os.name == "nt" else "")))
    ap.add_argument("--data-dir", help="the data folder for both (ISNADY_DATA_DIR)")
    a = ap.parse_args()
    env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONUTF8="1")
    if a.data_dir:
        env["ISNADY_DATA_DIR"] = a.data_dir
    py, rs = shlex.split(a.python, posix=os.name != "nt"), [a.rust]
    same = 0
    for case in CASES:
        keep = ALONE.get(tuple(case))
        if keep or tuple(case[:2]) in ALONE_AS_IS and len(case) > 2 and not case[2].startswith("/nonexistent"):
            (pc, pout), (rc, rout) = alone(py, case, env, keep), alone(rs, case, env, keep)
        else:
            pc, pout = run(py, case, env)
            rc, rout = run(rs, case, env)
        if case == ["version"]:                      # "isnady 0.7.4" and "isnady 0.7.4 (Rust)": the same number
            pv, rv = pout.split()[1:2], rout.split()[1:2]
            ok = pv == rv
        else:
            ok = pout == rout and pc == rc
        print(f"{'✓' if ok else '✗'} iy {' '.join(case)}")
        if ok:
            same += 1
            continue
        pl, rl = pout.splitlines(), rout.splitlines()
        for i in range(max(len(pl), len(rl))):
            x = pl[i] if i < len(pl) else "<none>"
            y = rl[i] if i < len(rl) else "<none>"
            if x != y:
                print(f"    line {i + 1}\n      python: {x[:200]}\n      rust:   {y[:200]}")
                break
        if pc != rc:
            print(f"    exit code: python {pc}, rust {rc}")
    print(f"\n{same} of {len(CASES)} the same")
    return 0 if same == len(CASES) else 1


if __name__ == "__main__":
    sys.exit(main())
