// Reading a hadith aloud (0.8.20, as the Python isnady and isnady-mobile 0.4.6): the Arabic and each translation in
// its own language, one after another, with the computer's own voice — the web view's speechSynthesis (the system's
// voices on Windows and macOS). One engine for now; an AI voice is meant to come beside it, with the same read and
// stop. The Listen of a card reads it; its Stop, or another card's Listen, stops it.

const SPEAK_LANG = { Arabic: "ar", Turkish: "tr", English: "en", Urdu: "ur", Bengali: "bn", Indonesian: "id",
  Russian: "ru", French: "fr", Tamil: "ta", German: "de", Persian: "fa", Spanish: "es" };
const SPEAK = { key: null, run: 0 };

function speakVoices() {
  return "speechSynthesis" in window ? speechSynthesis.getVoices() : [];
}

// the voice of a language, if the computer has one (the voices load late on some systems: asked again each time)
function speakVoiceFor(code) {
  return speakVoices().find((v) => v.lang.toLowerCase().replace("_", "-").split("-")[0] === code) || null;
}

function speakMark() {
  for (const b of document.querySelectorAll('[data-act="listen"]'))
    b.textContent = t(b.dataset.key === SPEAK.key ? "Stop" : "Listen");
}

function speakStop() {
  SPEAK.key = null;
  SPEAK.run++;
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  speakMark();
}

// texts: [{language, text}]; returns nothing, says what keeps it from reading in a message
function speakRead(key, texts) {
  if (SPEAK.key === key) { speakStop(); return; }
  speakStop();
  if (!("speechSynthesis" in window) || !speakVoices().length) {
    infoDialog(t("Listen"), `<p>${esc(t("This computer has no voice to read aloud with. On Linux, install speech-dispatcher with espeak-ng and start isnady again."))}</p>`);
    return;
  }
  const usable = texts.filter((x) => (x.text || "").trim() && SPEAK_LANG[x.language] && speakVoiceFor(SPEAK_LANG[x.language]));
  if (!usable.length) {
    const names = [...new Set(texts.map((x) => t(x.language)))].join(", ");
    infoDialog(t("Listen"), `<p>${esc(t("This computer has no voice for {language}.", { language: names }))}</p>`);
    return;
  }
  SPEAK.key = key;
  const run = SPEAK.run;
  speakMark();
  const next = (i) => {
    if (run !== SPEAK.run) return;
    if (i >= usable.length) { SPEAK.key = null; speakMark(); return; }
    const x = usable[i], code = SPEAK_LANG[x.language];
    const u = new SpeechSynthesisUtterance(x.text);
    u.lang = code;
    u.voice = speakVoiceFor(code);
    u.rate = code === "ar" ? 0.9 : 1;
    u.onend = () => next(i + 1);
    u.onerror = () => next(i + 1);
    speechSynthesis.speak(u);
  };
  next(0);
}

if ("speechSynthesis" in window) speechSynthesis.getVoices();       // starts loading them
