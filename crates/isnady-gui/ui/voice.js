"use strict";
// Read aloud (0.8.20; 0.8.21 a speaker on each card, the voice of each language in Preferences → Read aloud; 0.8.22
// pitch, volume, abbreviations read in full and the reader's own words), as the Python isnady's gui/voice.py: a
// hadith's Arabic and each translation shown, one after another, each in its own language. The settings are the Python
// isnady's (voice.<Language>, voice.<Language>.rate / .pitch / .volume, voice.pause, voice.expand, voice.words), in
// the same settings.json. isnady-rs reads with the computer's own voice — the web view's speechSynthesis — for now: a
// language set to an AI voice (Piper, in the Python isnady) reads here with the computer's voice; "off" leaves it out.

const SPEAK_LANG = { Arabic: "ar", Turkish: "tr", English: "en", Urdu: "ur", Bengali: "bn", Indonesian: "id",
  Russian: "ru", French: "fr", Tamil: "ta", Persian: "fa", German: "de", Spanish: "es",
  // 0.8.24: the interface languages with voices (core/voices.py LANGUAGES)
  Portuguese: "pt", Italian: "it", Dutch: "nl", Polish: "pl", Czech: "cs", Slovak: "sk", Hungarian: "hu", Romanian: "ro",
  Greek: "el", Ukrainian: "uk", Serbian: "sr", Slovenian: "sl", Swedish: "sv", Danish: "da", Norwegian: "nb",
  Finnish: "fi", Latvian: "lv", Vietnamese: "vi", Hindi: "hi", Chinese: "zh", Kazakh: "kk", Swahili: "sw" };
const SPEAK = { key: null, block: null, run: 0, values: {} };

// the first hadith of al-Bukhari, each language's Try (core/voices.py SAMPLE)
const SPEAK_SAMPLE = {
  Arabic: "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى.",
  Turkish: "Ameller ancak niyetlere göredir. Herkese ancak niyet ettiği şey vardır.",
  English: "Actions are only by intentions, and every person shall have only what he intended.",
  Urdu: "اعمال کا دارومدار نیتوں پر ہے، اور ہر شخص کو وہی ملے گا جس کی اس نے نیت کی۔",
  Bengali: "সকল কাজ নিয়তের উপর নির্ভরশীল, আর প্রত্যেক ব্যক্তি তা-ই পাবে যার সে নিয়ত করেছে।",
  Indonesian: "Sesungguhnya setiap amalan tergantung pada niatnya, dan setiap orang akan mendapatkan apa yang ia niatkan.",
  Russian: "Поистине, дела оцениваются только по намерениям, и каждому человеку достанется лишь то, что он намеревался обрести.",
  French: "Les actes ne valent que par leurs intentions, et chacun n'obtient que ce qu'il a eu l'intention de faire.",
  Tamil: "செயல்கள் யாவும் எண்ணங்களைப் பொறுத்தே அமைகின்றன; ஒவ்வொருவருக்கும் அவர் எண்ணியதே கிடைக்கும்.",
  Persian: "همانا کارها به نیت‌هاست و برای هر کس همان است که نیت کرده است.",
  German: "Die Taten werden nur nach den Absichten beurteilt, und jedem Menschen steht nur das zu, was er beabsichtigt hat.",
  Spanish: "Las acciones dependen de las intenciones, y cada persona obtendrá aquello que haya pretendido.",
  Portuguese: "As ações valem apenas pelas intenções, e cada pessoa terá somente aquilo que pretendeu.",
  Italian: "Le azioni valgono solo per le intenzioni, e a ciascuno spetta soltanto ciò che ha inteso.",
  Dutch: "Daden worden alleen naar de bedoelingen beoordeeld, en ieder mens krijgt slechts wat hij bedoelde.",
  Polish: "Czyny są oceniane tylko według intencji, a każdy człowiek otrzyma tylko to, co zamierzał.",
  Czech: "Skutky se posuzují jen podle úmyslů a každý člověk dostane jen to, co zamýšlel.",
  Slovak: "Skutky sa posudzujú len podľa úmyslov a každý človek dostane len to, čo zamýšľal.",
  Hungarian: "A tettek csak a szándékok szerint ítéltetnek meg, és mindenki csak azt kapja, amit szándékozott.",
  Romanian: "Faptele sunt judecate numai după intenții, iar fiecare om va primi doar ceea ce a intenționat.",
  Greek: "Οι πράξεις κρίνονται μόνο από τις προθέσεις, και κάθε άνθρωπος θα λάβει μόνο ό,τι σκόπευε.",
  Ukrainian: "Справді, діла оцінюються лише за намірами, і кожній людині дістанеться лише те, що вона мала на меті.",
  Serbian: "Дела се цене само по намерама, и сваком човеку припада само оно што је намеравао.",
  Slovenian: "Dejanja se presojajo le po namenih in vsak človek bo dobil le tisto, kar je nameraval.",
  Swedish: "Handlingar bedöms endast efter avsikterna, och varje människa får bara det hon avsåg.",
  Danish: "Handlinger bedømmes kun efter hensigterne, og ethvert menneske får kun det, det havde til hensigt.",
  Norwegian: "Handlinger bedømmes bare etter hensiktene, og hvert menneske får bare det det hadde til hensikt.",
  Finnish: "Teot arvioidaan vain aikomusten mukaan, ja jokainen saa vain sen, mitä hän aikoi.",
  Latvian: "Darbi tiek vērtēti tikai pēc nodomiem, un katrs cilvēks saņems tikai to, ko viņš bija iecerējis.",
  Vietnamese: "Mọi việc làm chỉ được đánh giá theo ý định, và mỗi người chỉ nhận được điều mà mình đã định.",
  Hindi: "कर्मों का आधार केवल नीयतों पर है, और हर व्यक्ति को वही मिलेगा जिसकी उसने नीयत की।",
  Chinese: "一切行为只凭举意，每个人只得到他所举意的。",
  Kazakh: "Амалдар тек ниеттерге байланысты, әр адамға тек ниет еткен нәрсесі ғана тиеді.",
  Swahili: "Hakika matendo ni kwa nia, na kila mtu atapata kile alichokinuia tu.",
};

// what a reader says for the signs of blessing (core/voices.py prepare)
const SPEAK_BLESS = {
  Arabic: [["ﷺ", "صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ"], ["ﷻ", "جَلَّ جَلَالُهُ"]],
  Turkish: [["ﷺ", "sallallahu aleyhi ve sellem"], ["(s.a.v.)", "sallallahu aleyhi ve sellem"], ["(s.a.s.)", "sallallahu aleyhi ve sellem"],
    ["(r.a.)", "radıyallahu anh"], ["(r.anha)", "radıyallahu anha"], ["(r.anhüma)", "radıyallahu anhüma"], ["(a.s.)", "aleyhisselam"],
    ["(c.c.)", "celle celalühu"], ["Hz.", "Hazreti"]],
  English: [["(ﷺ)", "peace be upon him"], ["ﷺ", "peace be upon him"], ["(saw)", "peace be upon him"], ["(SAW)", "peace be upon him"],
    ["(pbuh)", "peace be upon him"], ["(PBUH)", "peace be upon him"], ["(ra)", ""], ["(RA)", ""], ["(as)", "peace be upon him"]],
};

// the speaker of a card: drawn in the colour of the theme (currentColor); its waves move while it reads
const SPEAKER_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9.5h3l4.2-3.6v12.2L7 14.5H4z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path class="w1" d="M15 9.2a4 4 0 0 1 0 5.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path class="w2" d="M17.6 6.6a7.6 7.6 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;

// a speaker: the card's (the whole card), its chain's (with a word beside it, opts.label) or one text's (opts.small);
// lit while it reads, or while the card's speaker reads its block (0.8.23)
function speakerHtml(key, opts = {}) {
  const on = SPEAK.key === key || (SPEAK.key !== null && SPEAK.block === key);
  const tip = opts.tip || t("Read this hadith aloud: the Arabic first, then each translation shown, each in its own language") + "\n" + t("The voice of each language: Preferences → Read aloud");
  const cls = "speaker" + (opts.label ? " labelled" : "") + (opts.small ? " small" : "") + (on ? " on" : "");
  return `<button class="${cls}" data-act="listen" data-key="${esc(key)}" data-tip0="${esc(tip)}" data-tip="${esc(on ? t("Stop reading") : tip)}">${SPEAKER_SVG}${opts.label ? `<span>${esc(opts.label)}</span>` : ""}</button>`;
}

function speakVoices() {
  return "speechSynthesis" in window ? speechSynthesis.getVoices() : [];
}

// whose voice the computer's voices are, by their names (speechSynthesis does not tell it): Windows, its online
// voices, macOS, Android and the common Linux ones; 0.8.25 voice.gender, "erkek/kadın ses ayarı olsun"
const SPEAK_GENDER = {
  F: ["zira", "aria", "jenny", "hazel", "susan", "heera", "emel", "hoda", "salma", "zariyah", "laila", "amina", "sana",
    "yelda", "samantha", "victoria", "karen", "moira", "tessa", "fiona", "veena", "amira", "sara", "fatima", "hedda",
    "katja", "hortense", "julie", "denise", "eloise", "vivienne", "helena", "sabina", "elvira", "laura", "elsa",
    "irina", "svetlana", "dariya", "milena", "gadis", "damayanti", "uzma", "dilara", "banu", "libby", "sonia", "ava",
    "allison", "catherine", "natasha", "clara", "francisca", "raquel", "seraphina", "ines", "nabanita", "tanishaa",
    "dilnoza", "female"],
  M: ["david", "mark", "guy", "george", "ravi", "tolga", "ahmet", "naayf", "hamed", "shakir", "maged", "tarik", "cem",
    "alex", "daniel", "fred", "thomas", "yuri", "dmitry", "pavel", "ardi", "asad", "salman", "farid", "pradeep",
    "bashkar", "conrad", "killian", "henri", "remy", "alvaro", "antonio", "duarte", "stefan", "babek", "sardor",
    "ryan", "eric", "christopher", "roger", "brian", "jorge", "diego", "rishi", "male"],
};
function speakGenderOf(voice) {
  const words = String(voice.name || "").toLowerCase().split(/[^\p{L}]+/u);
  for (const [g, names] of Object.entries(SPEAK_GENDER)) if (names.some((n) => words.includes(n))) return g;
  return "";
}

// the computer's voice of a language, if it has one (the voices load late on some systems: asked again each time);
// a woman's or a man's when one is asked for and the computer has one
function speakVoiceFor(code) {
  const all = speakVoices().filter((v) => v.lang.toLowerCase().replace("_", "-").split("-")[0] === code);
  const want = { woman: "F", man: "M" }[String(speakSetting("gender", "") || "")] || "";
  if (want === "F" || want === "M") {
    const match = all.find((v) => speakGenderOf(v) === want);
    if (match) return match;
  }
  return all[0] || null;
}

// a setting voice.<key> as last read from settings.json (prefs_state, read again at each reading)
// abbreviations a reader says in full (core/voices.py ABBREVIATIONS): the "b." of a name is "bin", not the letter b.
// [pattern, words]: the pattern comes after a start (not a letter, digit, _ or .), as Python's (?<![\w.])
const SPEAK_ABBR = {
  Turkish: [["b\\.\\s*", "bin "], ["(?:bt|bnt|bnti|bint)\\.\\s*", "binti "], ["r\\.\\s*a\\.", "radıyallahu anh"],
    ["r\\.\\s*anh[aâ]\\.?", "radıyallahu anha"], ["s\\.\\s*a\\.\\s*[vs]\\.", "sallallahu aleyhi ve sellem"], ["a\\.\\s*s\\.", "aleyhisselam"],
    ["c\\.\\s*c\\.", "celle celalühu"], ["k\\.\\s*s\\.", "kuddise sirruh"], ["rh\\.", "rahimehullah"], ["Hz\\.", "Hazreti"],
    ["vb\\.", "ve benzeri"], ["vs\\.", "vesaire"], ["bkz\\.", "bakınız"], ["ö\\.\\s*(?=\\d)", "vefatı "], ["h\\.\\s*(?=\\d)", "hicrî "],
    ["m\\.\\s*(?=\\d)", "milâdî "]],
  English: [["b\\.\\s*", "ibn "], ["(?:bt|bint)\\.\\s*", "bint "], ["r\\.\\s*a\\.", "may Allah be pleased with him"],
    ["d\\.\\s*(?=\\d)", "died "], ["[Hh]\\.\\s*(?=\\d)", "Hijri "]],
  Indonesian: [["b\\.\\s*", "bin "], ["(?:bt|bint)\\.\\s*", "binti "], ["r\\.\\s*a\\.", "radhiyallahu 'anhu"],
    ["saw\\.?(?![\\p{L}\\p{N}_])", "shallallahu 'alaihi wa sallam"]],
  French: [["b\\.\\s*", "ibn "], ["(?:bt|bint)\\.\\s*", "bint "]],
};
const SPEAK_WORD = "\\p{L}\\p{N}\\p{M}_";

// the reader's own list (voice.words): one "abbreviation = how it is read" a line
function speakWords(setting) {
  const out = [];
  for (const line of String(setting || "").split("\n")) {
    const i = line.indexOf("=");
    if (i > 0 && line.slice(0, i).trim()) out.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
  }
  return out;
}

// replace `pattern` (after a start: the text's or a character of `before`) with `words`; twice, as a match takes the
// start of the next ("b. b.")
function speakSub(text, pattern, before, words) {
  const re = new RegExp(`(^|[^${before}])${pattern}`, "gu");
  for (let n = 0; n < 2; n++) text = text.replace(re, (_m, start) => start + words);
  return text;
}

function speakSetting(key, fallback) {
  const v = SPEAK.values["voice." + key];
  return v === undefined || v === null || v === "" ? fallback : v;
}

async function speakSettings() {
  try {
    SPEAK.values = (await invoke("prefs_state")).values || {};
  } catch (e) {
    SPEAK.values = SPEAK.values || {};
  }
}

// a number setting within its range (config.validate)
function speakNumber(key, fallback, low, high) {
  const v = Number(speakSetting(key, fallback));
  return isNaN(v) ? fallback : Math.min(high, Math.max(low, v));
}

// how a language reads here: "off", or the computer's voice at its pace, pitch (semitones, -6 - 6, as 0 - 2 here)
// and volume (0.5 - 1.5, as 0.33 - 1 here), as gui/voice.py does with the computer's voice
function speakChoice(language) {
  const value = String(speakSetting(language, "system"));
  return { off: value === "off", rate: Number(speakSetting(language + ".rate", language === "Arabic" ? 0.9 : 1)) || 1,
    pitch: 1 + speakNumber(language + ".pitch", 0, -6, 6) / 6, volume: speakNumber(language + ".volume", 1, 0.5, 1.5) / 1.5 };
}

function speakPrepare(language, text) {
  for (const [sign, words] of SPEAK_BLESS[language] || [["ﷺ", ""]]) text = text.split(sign).join(words ? ` ${words} ` : " ");
  if (language !== "Arabic") {
    if (String(speakSetting("expand", "on")) !== "off")
      for (const [pattern, words] of SPEAK_ABBR[language] || []) text = speakSub(text, pattern, SPEAK_WORD + ".", words);
    for (const [short, words] of speakWords(speakSetting("words", "")))
      text = speakSub(text, short.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + `(?![${SPEAK_WORD}])`, SPEAK_WORD, words);
  }
  return text.replace(/[ـۖ-ۭ‌-‏]|\[\d+\]|<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function speakMark() {
  for (const b of document.querySelectorAll('[data-act="listen"]')) {
    const on = b.dataset.key === SPEAK.key || (SPEAK.key !== null && b.dataset.key === SPEAK.block);
    b.classList.toggle("on", on);
    b.dataset.tip = on ? t("Stop reading") : b.dataset.tip0 || "";
  }
  for (const b of document.querySelectorAll("[data-try]"))
    b.textContent = SPEAK.key === "try:" + b.dataset.try ? "■  " + t("Stop") : "▶  " + t("Try");
}

function speakStop() {
  SPEAK.key = null;
  SPEAK.block = null;
  SPEAK.run++;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  speakMark();
}

// texts: [{language, text, block}] — block: the speaker lit while it is heard; says in a message what keeps it from
// reading
async function speakRead(key, texts) {
  if (SPEAK.key === key) { speakStop(); return; }
  speakStop();
  const run0 = SPEAK.run;
  await speakSettings();
  if (run0 !== SPEAK.run) return;                                     // another click came while the settings were read
  const parts = texts.map((x) => ({ language: x.language, text: speakPrepare(x.language, x.text || ""), block: x.block || null, ...speakChoice(x.language) }))
    .filter((x) => x.text && !x.off);
  const usable = parts.filter((x) => SPEAK_LANG[x.language] && speakVoiceFor(SPEAK_LANG[x.language]));
  if (!usable.length) {
    if (!parts.length) return;
    const names = [...new Set(parts.map((x) => t(x.language)))].join(", ");
    infoDialog(t("Read aloud"), `<p>${esc(t("This computer has no voice for {language}.", { language: names }))}</p>`);
    return;
  }
  SPEAK.key = key;
  const run = SPEAK.run;
  speakMark();
  const pause = Math.max(0, Number(speakSetting("pause", 0.6)) || 0) * 1000;
  const next = (i) => {
    if (run !== SPEAK.run) return;
    if (i >= usable.length) { SPEAK.key = null; SPEAK.block = null; speakMark(); return; }
    const x = usable[i], code = SPEAK_LANG[x.language];
    SPEAK.block = x.block;
    speakMark();
    speakFollow(x.block);
    const u = new SpeechSynthesisUtterance(x.text);
    u.lang = code;
    u.voice = speakVoiceFor(code);
    u.rate = x.rate;
    u.pitch = x.pitch;
    u.volume = x.volume;
    const after = () => setTimeout(() => next(i + 1), i + 1 < usable.length ? pause : 0);
    u.onend = after;
    u.onerror = after;
    speechSynthesis.speak(u);
  };
  next(0);
}

// the text being heard brought into view (voice.card.follow), when the card's speaker reads it
function speakFollow(block) {
  if (!block || block === SPEAK.key || String(speakSetting("card.follow", "on")) === "off") return;
  const b = [...document.querySelectorAll('[data-act="listen"]')].find((x) => x.dataset.key === block && x.offsetParent);
  if (b) b.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// ---- a hadith card read aloud (0.8.23, as gui/search_page.py): the Arabic first, then each translation shown; the
// chain by its own speaker, in Arabic as the book gives it and in the words of the card's languages
const SPEAK_CHAIN_LANG = { tr: "Turkish", en: "English" };

function speakBlock(reference, x) {
  return `${reference}|text|${x.edition_key}|${x.language}`;
}

// the Arabic from where the longest chain it begins with ends (isnad.split_text); the whole when none is found
function speakMatn(arabic, chains) {
  let best = "";
  for (const c of chains || []) {
    const raw = c.raw || "";
    const at = raw ? arabic.indexOf(raw) : -1;
    if (at < 0) continue;
    const head = arabic.slice(0, at + raw.length);
    if (arabic.slice(head.length).trim() && head.length > best.length) best = head;
  }
  return best ? arabic.slice(best.length).replace(/^[ ،,:.؛]+|[ ،,:.؛]+$/g, "") : arabic;
}

function speakTextPart(r, x) {
  let text = x.language === "Turkish" ? x.text.replace(SH_BARE, "") : x.text;
  if (x.language === "Arabic" && String(speakSetting("card.arabic", "matn")) === "matn") text = speakMatn(text, r.chains);
  return { language: x.language, text, block: speakBlock(`${r.key}:${r.number}`, x) };
}

function speakChainParts(r) {
  const how = String(speakSetting("card.chain", "both"));
  const block = `${r.key}:${r.number}|chain`;
  const out = [];
  if (how !== "words") {
    for (const raw of new Set(r.chains.map((c) => (c.raw || "").replace(/^[ ،,]+|[ ،,]+$/g, ""))))
      if (raw) out.push({ language: "Arabic", text: raw, block });
  }
  if (how !== "arabic") {
    for (const language of new Set(r.texts.map((x) => x.language))) {
      const code = Object.keys(SPEAK_CHAIN_LANG).find((k) => SPEAK_CHAIN_LANG[k] === language);
      if (!code) continue;
      const said = r.chains.map((c) => ((c.said || []).find(([k]) => k === code) || [])[1]).filter(Boolean).join(" ");
      if (said) out.push({ language, text: said, block });
    }
  }
  return out;
}

function speakCard(r) {
  const arabicFirst = r.texts.filter((x) => x.language === "Arabic").concat(r.texts.filter((x) => x.language !== "Arabic"));
  const first = String(speakSetting("card.chain_first", "off")) === "on" ? speakChainParts(r) : [];
  return first.concat(arabicFirst.map((x) => speakTextPart(r, x))).filter((x) => x.text);
}

speakSettings();

if ("speechSynthesis" in window) {
  speechSynthesis.getVoices();                                       // starts loading them
  speechSynthesis.onvoiceschanged = () => { if (typeof pfRedrawVoice === "function") pfRedrawVoice(); };
}
