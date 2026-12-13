"use strict";
// Share a hadith as a picture (gui/share_dialog.py, 0.8.14; isnady-mobile 0.4.1–0.4.2). Bayram, 2026-12-12:
// "İsnady paylaş butonu olsun ama şirin birşey, whatsapp sosyal medya da paylaşabilsin ama profesyonel bir şekilde";
// 2026-12-13: the share of the phone in the desktop isnady too. ui/share.js draws the card (the same file as the
// phone's): the hadith, its chain or an invitation to isnady, in every size a platform asks for, over a landscape or a
// pattern; the hadith whole, without its chain, or only the words the reader marks. The picture is saved or copied
// (pasted straight into WhatsApp, Telegram or X), and the words can be copied with it.

const SH_SITE = "https://isnady.net";
// the sizes, their shape, and where each one fits
const SH_SIZES = [
  ["square", "Square", "1:1", "WhatsApp, Instagram, Telegram"],
  ["portrait", "Portrait", "4:5", "Instagram, Facebook"],
  ["story", "Story", "9:16", "WhatsApp, Instagram, Facebook, TikTok, YouTube Shorts"],
  ["wide", "Wide", "16:9", "X, YouTube, Telegram"],
  ["link", "Link", "1.91:1", "Facebook, LinkedIn"],
  ["pin", "Pin", "2:3", "Pinterest"],
];
// the grade at the head of a hadith as the card's pill: its word and its tone
const SH_GRADE = { sahih: ["Sahih", "best"], hasan: ["Hasan", "good"], daif: ["Da'if", "weak"], "very-weak": ["Very weak", "bad"],
  fabricated: ["Fabricated", "bad"], "imami-sahih": ["Sahih", "best"], "imami-hasan": ["Hasan", "good"],
  muwaththaq: ["Muwaththaq", "fair"], "imami-daif": ["Da'if", "weak"] };
// a bare "Tekrar:" at the end of the Turkish al-Bukhari (the numbers lost in the source)
const SH_BARE = /\s*Tekrar:\s*$/;
// what was chosen last, for the next hadith shared
// SHR, not SH: sahifa.js has its own SH, and two scripts declaring one name stop the second from loading (0.8.19)
const SHR = { c: { kind: "card", size: "square", content: "both", part: "all", bg: "dawn", lang: "", link: true }, state: null, drawn: 0 };

function shTone(person) {
  const v = person && person.verdict;
  if (!v || !v.rank) return "none";
  let rank = v.rank;
  if (v.scheme === "shia") rank = { 1: 2, 2: 4, 3: 5, 4: 9 }[rank];
  if (!rank) return "none";
  return rank <= 3 ? "best" : rank === 4 ? "good" : rank <= 6 ? "fair" : rank <= 9 ? "weak" : "bad";
}

// what the dialog needs of a card (search.js card): its texts, the words without the chain, its grade, its first chain
function shHadith(r) {
  const seen = new Set();
  const texts = r.texts.concat(r.folded || []).filter((x) => !seen.has(x.language) && seen.add(x.language))
    .map((x) => ({ language: x.language, rtl: x.direction === "rtl", text: x.language === "Turkish" ? x.text.replace(SH_BARE, "") : x.text }));
  const ar = texts.find((x) => x.language === "Arabic");
  let matn = "";
  if (ar && r.isnad_raw) {
    const at = ar.text.indexOf(r.isnad_raw);
    if (at >= 0) matn = ar.text.slice(at + r.isnad_raw.length).replace(/^[\s،,:.؛]+/, "");
  }
  const ch = (r.chains || []).find((c) => c.links.length);
  const own = APP.ui_language;
  const arabicNames = ["ar", "fa", "ur", "ps", "ug"].includes(own);
  const chain = ch ? {
    book: r.name,
    end: ch.reaches_prophet || ch.ends_with ? ch.end_label || "" : "",
    links: ch.links.map((l) => {
      const p = l.person;
      if (!p) return { name: l.short, sub: t("Not identified"), tone: "none" };
      const name = arabicNames ? p.display_name : ((own === "tr" || own === "az" ? p.latin_tr : p.latin_en) || l.short);
      const sub = [p.death ? t("d. {year} AH", { year: p.death }) : "", p.verdict && p.verdict.phrase ? p.verdict.phrase : ""].filter(Boolean).join(" · ");
      return { name, sub, tone: shTone(p) };
    }),
  } : null;
  const code = ((r.verdict && r.verdict.codes) || [])[0];
  const grade = code && SH_GRADE[code] ? { label: t(SH_GRADE[code][0]), tone: SH_GRADE[code][1] } : null;
  return { id: r.hadith_id, key: r.key, number: r.number, book: r.name, texts, matn, grade, chain };
}

function openShare(r) {
  const h = r ? shHadith(r) : null;
  const c = Object.assign({}, SHR.c);
  const others = h ? h.texts.filter((x) => x.language !== "Arabic") : [];
  if (!others.some((x) => x.language === c.lang)) {
    const own = { tr: "Turkish", en: "English", ar: "Arabic", fr: "French", de: "German", ru: "Russian", id: "Indonesian", ur: "Urdu", bn: "Bengali", es: "Spanish" }[APP.ui_language];
    c.lang = ((others.find((x) => x.language === own)) || others[0] || {}).language || "";
  }
  if (!h) c.kind = "invite";
  else if (c.kind === "chain" && !h.chain) c.kind = "card";
  if (c.part === "pick") c.part = "all";
  SHR.state = { h, c, others, pick: { ar: "", tr: "" } };
  const back = document.createElement("div");
  back.className = "dialog-back";
  back.id = "shr-back";
  back.innerHTML = `<div class="dialog shr" role="dialog"><h2>${esc(t("Share"))}</h2>
    <div class="shr-main"><div class="shr-stage"><canvas id="shr-canvas"></canvas></div><div class="shr-opts" id="shr-opts"></div></div>
    <div class="shr-bottom"><span class="caption grow" id="shr-said"></span>
      <button class="quiet" id="shr-copy-text">${esc(t("Copy the text"))}</button>
      <button class="quiet" id="shr-copy-pic">${esc(t("Copy the picture"))}</button>
      <button id="shr-save">${esc(t("Save the picture…"))}</button>
      <button class="quiet" id="shr-close">${esc(t("Close"))}</button></div></div>`;
  document.body.appendChild(back);
  const close = () => { SHR.state = null; back.remove(); };
  $("shr-close").onclick = close;
  back.onmousedown = (e) => { if (e.target === back) close(); };
  back.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  $("shr-copy-text").onclick = shCopyText;
  $("shr-copy-pic").onclick = shCopyPicture;
  $("shr-save").onclick = shSave;
  shBody();
  $("shr-save").focus();
}

function shSet(key, value, rebuild = true) {
  const st = SHR.state;
  st.c[key] = value;
  Object.assign(SHR.c, st.c);
  if (SHR.c.part === "pick") SHR.c.part = "all";
  if (rebuild) shBody();
  else shDraw();
}

function shSeg(id, options, current) {
  return `<div class="shr-seg" id="${id}">${options.map(([v, l]) => `<button class="shr-chip${v === current ? " on" : ""}" data-v="${esc(v)}">${esc(l)}</button>`).join("")}</div>`;
}

function shBody() {
  const { h, c, others } = SHR.state;
  const textual = !!h && c.kind === "card";
  const kinds = h ? [["card", t("Picture")]].concat(h.chain ? [["chain", t("Chain")]] : []).concat([["invite", t("Invite")]]) : [];
  const parts = [["all", t("Whole")]].concat(h && h.matn ? [["matn", t("Without the chain")]] : []).concat([["pick", t("A part I mark")]]);
  if (!parts.some(([v]) => v === c.part)) c.part = "all";
  const ar = h ? h.texts.find((x) => x.language === "Arabic") : null;
  const tr = others.find((x) => x.language === c.lang) || others[0];
  const fits = (SH_SIZES.find(([v]) => v === c.size) || SH_SIZES[0])[3];
  const box = $("shr-opts");
  const at = box.scrollTop;
  box.innerHTML = `${kinds.length ? `<div class="shr-row"><span class="shr-lbl">${esc(t("Share"))}</span>${shSeg("shr-kind", kinds, c.kind)}</div>` : ""}
    ${textual ? `<div class="shr-row"><span class="shr-lbl">${esc(t("Length"))}</span>${shSeg("shr-part", parts, c.part)}</div>` : ""}
    ${textual && c.part === "pick" ? `<div class="shr-row shr-pick"><span class="caption">${esc(t("Mark the words you want to share: select them with the mouse."))}</span>
      ${ar && c.content !== "tr" ? `<div class="shr-pick-t ar" id="shr-pick-ar" dir="rtl">${esc(ar.text)}</div>` : ""}
      ${tr && c.content !== "ar" ? `<div class="shr-pick-t" id="shr-pick-tr" dir="auto">${esc(tr.text)}</div>` : ""}
      <div><button class="qlink" id="shr-pick-clear">${esc(t("Clear the mark"))}</button></div></div>` : ""}
    ${textual ? `<div class="shr-row"><span class="shr-lbl">${esc(t("Show"))}</span>${shSeg("shr-content", [["both", t("Arabic + translation")], ["tr", t("Translation")], ["ar", t("Arabic")]], c.content)}</div>` : ""}
    ${textual && c.content !== "ar" && others.length > 1 ? `<div class="shr-row"><span class="shr-lbl">${esc(t("Translation"))}</span><select id="shr-lang">${others.map((x) =>
      `<option value="${esc(x.language)}"${x.language === c.lang ? " selected" : ""}>${esc(t(x.language))}</option>`).join("")}</select></div>` : ""}
    <div class="shr-row"><span class="shr-lbl">${esc(t("Size"))}</span><div class="shr-sizes">${SH_SIZES.map(([v, l, ratio]) =>
      `<button class="shr-chip shr-size${v === c.size ? " on" : ""}" data-v="${v}"><i class="shape ${v}"></i>${esc(t(l))} <small>${ratio}</small></button>`).join("")}</div>
      <span class="caption">${esc(t("Fits: {w}", { w: fits }))}</span></div>
    <div class="shr-row"><span class="shr-lbl">${esc(t("Background"))}</span><div class="shr-bgs">${IsnadyCard.BACKGROUNDS.map((b) =>
      `<button class="shr-bg${b.id === c.bg ? " on" : ""}" data-v="${b.id}" data-tip="${esc(t(b.name))}"><canvas width="112" height="112"></canvas></button>`).join("")}</div></div>
    ${h ? `<label class="check"><input type="checkbox" id="shr-link"${c.link ? " checked" : ""}><span class="box"></span>${esc(t("Add the link to isnady to the words"))}</label>` : ""}`;
  box.scrollTop = at;
  const seg = (id, key) => { const el = $(id); if (el) for (const b of el.querySelectorAll(".shr-chip")) b.onclick = () => shSet(key, b.dataset.v); };
  seg("shr-kind", "kind");
  seg("shr-part", "part");
  seg("shr-content", "content");
  for (const b of box.querySelectorAll(".shr-size")) b.onclick = () => shSet("size", b.dataset.v);
  const lang = $("shr-lang");
  if (lang) lang.onchange = () => shSet("lang", lang.value);
  const link = $("shr-link");
  if (link) link.onchange = () => shSet("link", link.checked, false);
  const clear = $("shr-pick-clear");
  if (clear) clear.onclick = () => { SHR.state.pick = { ar: "", tr: "" }; window.getSelection().removeAllRanges(); shDraw(); };
  const bgs = [...box.querySelectorAll(".shr-bg")];
  bgs.forEach((b) => (b.onclick = () => {
    bgs.forEach((x) => x.classList.toggle("on", x === b));
    shSet("bg", b.dataset.v, false);
  }));
  // the small backgrounds a few at a time, so the dialog opens at once
  let k = 0;
  const next = () => {
    if (k >= bgs.length || !document.body.contains(bgs[0])) return;
    const b = bgs[k++];
    IsnadyCard.thumb(b.querySelector("canvas"), b.dataset.v);
    setTimeout(next, 0);
  };
  setTimeout(next, 30);
  shDraw();
}

// what the reader marks in the texts under the choices becomes the part shared
let shPickTimer = 0;
document.addEventListener("selectionchange", () => {
  const st = SHR.state;
  if (!st || st.c.part !== "pick") return;
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const node = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement);
  const box = node && node.closest && node.closest(".shr-pick-t");
  if (!box) return;
  const text = String(sel).trim();
  if (!text) return;
  st.pick[box.id === "shr-pick-ar" ? "ar" : "tr"] = text;
  clearTimeout(shPickTimer);
  shPickTimer = setTimeout(shDraw, 350);
});

function shTexts() {
  const { h, c, others, pick } = SHR.state;
  const ar = h.texts.find((x) => x.language === "Arabic");
  const tr = others.find((x) => x.language === c.lang) || others[0];
  let arabic = ar ? ar.text : "";
  if (c.part === "matn" && h.matn) arabic = h.matn;
  let translation = tr ? tr.text : "";
  if (c.part === "pick" && (pick.ar || pick.tr)) {
    arabic = pick.ar || "";
    translation = pick.tr || "";
  }
  return { arabic: c.content !== "tr" ? arabic : "", translation: c.content !== "ar" ? translation : "", rtl: !!(tr && tr.rtl) };
}

function shSpec() {
  const { h, c } = SHR.state;
  const kind = c.kind === "chain" ? "chain" : c.kind === "invite" ? "invite" : "hadith";
  const spec = { kind, size: c.size, bg: c.bg, seed: 7 + (h ? h.id % 97 : 0), footer: "isnady.net", more: t("Read on in isnady") };
  if (h) {
    const s = shTexts();
    spec.hadith = { arabic: s.arabic, translation: s.translation, rtl: s.rtl, source: `${h.book} ${h.number}`, grade: h.grade };
    if (kind === "chain") { spec.chain = h.chain; spec.title = t("Chain"); }
  }
  if (kind === "invite") spec.invite = {
    title: "isnady",
    line: t("Read the hadith with their chains and narrators."),
    points: [t("The six books and more, in Arabic and in your language"), t("What the critics said of every narrator"), t("Works offline")],
    store: t("Get it on Google Play"),
  };
  return spec;
}

function shMessage() {
  const { h, c } = SHR.state;
  if (!h || c.kind === "invite") return t("isnady: the hadith with their chains and narrators, in Arabic and in your language. {u}", { u: SH_SITE });
  const s = shTexts();
  const parts = [s.arabic, s.translation].filter(Boolean);
  parts.push(`— ${h.book} ${h.number}${h.grade ? ` (${h.grade.label})` : ""}`);
  if (c.link) parts.push(t("Read with its chain and narrators in isnady: {u}", { u: SH_SITE }));
  return parts.join("\n\n");
}

async function shDraw() {
  const me = ++SHR.drawn;
  await IsnadyCard.ready();
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const cv = $("shr-canvas");
  if (me !== SHR.drawn || !cv || !SHR.state) return;
  IsnadyCard.draw(cv, shSpec());
}

function shName() {
  const h = SHR.state.h;
  if (!h) return "isnady.png";
  return `isnady-${String(h.key).replace(/[^a-z0-9_-]/gi, "")}-${String(h.number).replace(/[^0-9a-z]/gi, "")}.png`;
}

async function shPicture() {
  const cv = document.createElement("canvas");
  await IsnadyCard.ready();
  IsnadyCard.draw(cv, shSpec());
  return cv;
}

async function shCopyText() {
  try {
    await navigator.clipboard.writeText(shMessage());
    $("shr-said").textContent = t("Copied.");
  } catch (e) {
    $("shr-said").textContent = String(e);
  }
}

async function shCopyPicture() {
  try {
    const cv = await shPicture();
    const blob = await new Promise((r) => cv.toBlob(r, "image/png"));
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    $("shr-said").textContent = t("Copied.");
  } catch (e) {
    // a window that cannot put a picture on the clipboard: saving it does the same
    $("shr-said").textContent = t("The picture could not be copied here: save it and send the file.");
  }
}

async function shSave() {
  const home = await invoke("home_folder");
  const sep = home.includes("\\") ? "\\" : "/";
  const [path] = await choosePath("save", t("Save the picture…"), home + sep + shName(), [["PNG", ["png"]]]);
  if (!path) return;
  try {
    const cv = await shPicture();
    const file = /\.png$/i.test(path) ? path : path + ".png";
    const done = await invoke("stats_picture", { path: file, png: cv.toDataURL("image/png"), svg: null, what: "share" });
    $("shr-said").textContent = t("Saved: {path}", { path: done });
  } catch (e) {
    $("shr-said").textContent = t("Could not save: {e}", { e: String(e) });
  }
}

// a hadith's repetitions in its own book (0.8.14): the Turkish al-Bukhari ends 743 hadith with a bare "Tekrar:", its
// numbers lost; ui/repeats.js holds them (read from the Bengali edition of the same book), shown as links
function repeatsHtml(r) {
  const list = typeof REPEATS !== "undefined" && REPEATS[r.key] ? REPEATS[r.key][String(r.number)] : null;
  if (!list || !list.length) return "";
  return `<div class="caption wrap repeats" data-tip="${esc(t("The other places of this hadith in its book. Click a number to read it there."))}">${esc(t("Repeated in the book:"))} ${list.map((k) =>
    `<a class="num" data-repeat="${k}">${k}</a>`).join(" ")}</div>`;
}

async function openRepeat(book, number) {
  const d = await invoke("hadith_by_number", { book, number: String(number) });
  if (d.id) await openInBook(d.id);
}
