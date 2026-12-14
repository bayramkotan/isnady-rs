"use strict";
// Read aloud (0.8.20; 0.8.21 a speaker on each card, the voice of each language in Preferences → Read aloud; 0.8.22
// pitch, volume, abbreviations read in full and the reader's own words), as the Python isnady's gui/voice.py: a
// hadith's Arabic and each translation shown, one after another, each in its own language. The settings are the Python
// isnady's (voice.<Language>, voice.<Language>.rate / .pitch / .volume, voice.pause, voice.expand, voice.words), in
// the same settings.json. isnady-rs reads with the computer's own voice — the web view's speechSynthesis — for now: a
// language set to an AI voice (Piper, in the Python isnady) reads here with the computer's voice; "off" leaves it out.

const SPEAK_LANG = { Arabic: "ar", Turkish: "tr", English: "en", Urdu: "ur", Bengali: "bn", Indonesian: "id",
  Russian: "ru", French: "fr", Tamil: "ta", Persian: "fa", German: "de", Spanish: "es" };
const SPEAK = { key: null, run: 0, values: {} };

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

function speakerHtml(key) {
  const on = SPEAK.key === key;
  return `<button class="speaker${on ? " on" : ""}" data-act="listen" data-key="${esc(key)}" data-tip="${esc(on ? t("Stop reading") : t("Read this hadith aloud: the Arabic and each translation in its own language") + "\n" + t("The voice of each language: Preferences → Read aloud"))}">${SPEAKER_SVG}</button>`;
}

function speakVoices() {
  return "speechSynthesis" in window ? speechSynthesis.getVoices() : [];
}

// the computer's voice of a language, if it has one (the voices load late on some systems: asked again each time)
function speakVoiceFor(code) {
  return speakVoices().find((v) => v.lang.toLowerCase().replace("_", "-").split("-")[0] === code) || null;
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
    const on = b.dataset.key === SPEAK.key;
    b.classList.toggle("on", on);
    b.dataset.tip = on ? t("Stop reading") : t("Read this hadith aloud: the Arabic and each translation in its own language") + "\n" + t("The voice of each language: Preferences → Read aloud");
  }
  for (const b of document.querySelectorAll("[data-try]"))
    b.textContent = SPEAK.key === "try:" + b.dataset.try ? "■  " + t("Stop") : "▶  " + t("Try");
}

function speakStop() {
  SPEAK.key = null;
  SPEAK.run++;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  speakMark();
}

// texts: [{language, text}]; says in a message what keeps it from reading
async function speakRead(key, texts) {
  if (SPEAK.key === key) { speakStop(); return; }
  speakStop();
  const run0 = SPEAK.run;
  await speakSettings();
  if (run0 !== SPEAK.run) return;                                     // another click came while the settings were read
  const parts = texts.map((x) => ({ language: x.language, text: speakPrepare(x.language, x.text || ""), ...speakChoice(x.language) }))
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
    if (i >= usable.length) { SPEAK.key = null; speakMark(); return; }
    const x = usable[i], code = SPEAK_LANG[x.language];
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

if ("speechSynthesis" in window) {
  speechSynthesis.getVoices();                                       // starts loading them
  speechSynthesis.onvoiceschanged = () => { if (typeof pfRedrawVoice === "function") pfRedrawVoice(); };
}
