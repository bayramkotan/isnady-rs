"use strict";
// Preferences → Data sources, also File → Data Sources… (gui/sources_page.py): the repository chosen, its books by
// kind and road with what of each is imported, one language for every book, your own sources and the data folder.
// Importing (one book, all, the updates, a language for every book) runs in the background, saying how it goes.

const SRC = { kind: "hadith", road: "all", data: null, busy: false, status: "" };
// the kinds of book, as isnady-data's folders are (0.7.3): (kind, sign, name)
const SRC_KINDS = [["quran", "📖", "The Qur'an"], ["hadith", "📚", "Hadith collections"], ["sahifa", "📜", "Written sources"],
  ["sira", "🕌", "Sira"], ["tabaqat", "👥", "Tabaqat"], ["rijal", "⚖", "Rijal"], ["usul", "🔎", "Sciences of hadith"],
  ["aqida", "✦", "Belief ('aqida)"], ["fiqh", "⚖", "Fiqh"], ["tafsir", "📗", "Tafsir"], ["ulum-al-quran", "📘", "Sciences of the Qur'an"],
  ["tarikh", "🏛", "History and lives"], ["zuhd", "🌿", "Zuhd and akhlaq"], ["adab", "✒", "Language and letters"]];
// every road a shelf can have (Sunni, Shia, and the Zaydi and Ibadi hadith, 2026-12-21)
const SRC_ROADS = [["sunni", "Sunni"], ["shia", "Shia"], ["zaydi", "Zaydi"], ["ibadi", "Ibadi"]];
const SRC_ONE = { quran: "Qur'an", hadith: "Hadith collection", sahifa: "Written source", sira: "Sira", tabaqat: "Tabaqat", rijal: "Rijal" };

function pfSources() {
  return `<div id="src-page" class="src-page"><div class="caption">${esc(t("Loading…"))}</div></div>`;
}

async function pfSourcesWire() {
  await srcLoad();
}

async function srcLoad() {
  try {
    SRC.data = await invoke("src_page");
  } catch (e) {
    const page = $("src-page");
    if (page) page.innerHTML = `<div class="caption">${esc(String(e))}</div>`;
    return;
  }
  srcDraw();
}

const srcN = (n) => Number(n || 0);         // the numbers are grouped by t() ({n:,})

function srcWhy(u) {
  if (u.why === "new") return t("New in the repository: {title}", { title: u.name });
  if (u.why === "changed") return t("Changed in the repository: {title}", { title: u.name });
  return t("{title}: new language(s) {names}", { title: u.name, names: u.new.map((x) => t(x)).join(", ") });
}

function srcStateText(e) {
  const st = e.status;
  if (e.kind === "quran") return st.imported ? t("Downloaded: the Arabic and {n} translation(s)", { n: st.count }) : t("Not downloaded");
  if (!st.imported) return t("Not imported");
  const when = st.when ? ` · ${st.when.slice(0, 10)}` : "";
  if (["sira", "tabaqat", "sahifa"].includes(e.kind)) {
    return (e.kind === "sahifa" ? t("Imported: {n:,} hadith", { n: srcN(st.count) }) : t("Imported: {n:,} entries and sections", { n: srcN(st.count) })) + when;
  }
  const what = e.kind === "rijal" ? t("Imported: {n:,} narrators", { n: srcN(st.count) })
    : e.book ? t("Imported: {n:,} hadith", { n: srcN(st.count) }) : t("Imported: {n:,} texts", { n: srcN(st.count) });
  const langs = st.languages.length ? ` · ${st.languages.map((x) => t(x)).join(", ")}` : "";
  const tier = st.tier ? " · " + t("tier {tier}", { tier: st.tier }) : "";
  return what + langs + when + tier;
}

function srcButton(text, action, opts) {
  const o = opts || {};
  const allowed = o.allowed !== false && !SRC.busy;
  return `<button class="${o.primary ? "primary" : "quiet"}" data-src="${action}"${o.args ? ` data-args="${esc(JSON.stringify(o.args))}"` : ""}${allowed ? "" : " disabled"}${o.tip ? ` data-tip="${esc(o.tip)}"` : ""}>${esc(text)}</button>`;
}

function srcRepoCard(d) {
  const r = d.repo;
  const how = r.how_error ? t("The catalog cannot be read: {exc}", { exc: r.how_error }) : t({
    network: "Catalog read from the repository just now.",
    "shipped-own": "This dataset publishes no catalog of its own; isnady ships one for it.",
    saved: "Catalog read from the repository in the last day (Refresh reads it again).",
    shipped: "The repository cannot be reached now, so the catalog shipped with isnady is used; each source is read from the repository, or from its origin when the repository has no copy.",
  }[r.how]);
  const links = r.homepage ? [`<a href="#" data-link="${esc(r.homepage)}">${esc(r.homepage)}</a>`] : [];
  const options = d.repos.map((x) => `<option value="${esc(x.id)}"${x.id === r.id ? " selected" : ""}>${esc(x.name + (x.builtin ? "" : "  " + t("(added by you)")))}</option>`).join("");
  return `<div class="ncard pf-card"><div class="src-head"><div class="ncard-title">${esc(t("Repository"))}</div>
      <select id="src-repo"${SRC.busy ? " disabled" : ""}>${options}</select></div>
    <div class="lead">${esc(t(r.description))}</div>
    <div class="caption">${links.concat([esc(how)]).join(" · ")}</div>
    <div class="src-bar">${srcButton(t("Refresh"), "refresh")}${srcButton(t("A folder on this computer…"), "folder-repo")}${srcButton(t("Add a repository…"), "add-repo")}${srcButton(t("Remove from list"), "remove-repo", { allowed: !r.builtin })}${srcButton(t("Use the default"), "default-repo", { allowed: !r.default })}</div></div>`;
}

// How the books come (0.8.13; gui/sources_page.py _fetch_card): prepared packs, or the raw files read here
function srcFetchCard(d) {
  const ways = [
    ["packs", t("Prepared packs (fast)"), t("Each book comes prepared by isnady-data: its chains read, its narrators identified. This computer only adds it — seconds, not minutes. Other repositories and your own files are still read here.")],
    ["raw", t("Raw books, read on this computer"), t("Each book is read on this computer: its chains split and its narrators identified here. Slower; the same result.")],
  ];
  return `<div class="ncard pf-card"><div class="ncard-title">${esc(t("How the books come"))}</div>
    ${ways.map(([v, label, note]) => `<label class="src-way"><input type="radio" name="src-fetch" value="${v}"${d.fetch === v ? " checked" : ""}${SRC.busy ? " disabled" : ""}> <b>${esc(label)}</b><div class="caption">${esc(note)}</div></label>`).join("")}</div>`;
}

function srcLanguagesCard(d) {
  const rows = d.languages.map((r) => `<b>${esc(t(r.label))}</b><span class="caption">${esc(t("in {have} of the {offered} books that have it", { have: r.imported, offered: r.offered }))}</span>
    ${srcButton(t("Add to every book"), "add-language", { allowed: r.imported < r.offered, args: { code: r.code, label: r.label } })}
    ${srcButton(t("Remove from every book"), "remove-language", { allowed: r.code !== "ara" && r.imported > 0, args: { code: r.code, label: r.label }, tip: r.code === "ara" ? t("Arabic stays: the chains and the narrators are read from it.") : "" })}`).join("");
  return `<div class="ncard pf-card"><div class="ncard-title">${esc(t("Languages for every book"))}</div>
    <div class="caption">${esc(t("Add a language to every imported book that has it, or take it out of all of them, in one step. Arabic stays: the chains are read from it. Each book's card below can still differ."))}</div>
    <div class="src-grid">${rows}</div></div>`;
}

function srcLanguageRow(e) {
  let html = `<span class="caption">${esc(t("Languages:"))}</span>`;
  if (e.kind === "quran") {
    const have = new Set(e.quran_have);
    html += `<label class="src-check" data-tip="${esc(t("The Arabic text is always there"))}"><input type="checkbox" checked disabled> ${esc(t("Arabic"))}</label>`;
    e.languages.forEach((lang, i) => {
      const on = have.has(lang) || (!have.size && e.quran_wanted.includes(lang));
      html += `<label class="src-check" data-tip="${esc(t("Ticked: one translation in this language ({name}); untick to remove its translations. Translators… chooses others.", { name: e.quran_names[i] || "" }))}"><input type="checkbox" data-code="${esc(lang)}"${on ? " checked" : ""}> ${esc(t(lang))}</label>`;
    });
    html += srcButton("➕ " + t("Translators…"), "translators", { args: srcArgs(e), tip: t("Choose the translations to download, of 98 languages; untick one to remove it") });
  } else if (e.book && e.languages.length && e.kind === "hadith") {
    const chosen = e.status.languages.length ? e.status.languages : ["Arabic", "Turkish", "English"];
    e.languages.forEach((code, i) => {
      const label = e.language_labels[i];
      html += `<label class="src-check"${code === "ara" ? ` data-tip="${esc(t("Arabic stays: the chains and the narrators are read from it."))}"` : ""}><input type="checkbox" data-code="${esc(code)}"${chosen.includes(label) ? " checked" : ""}> ${esc(t(label))}</label>`;
    });
  } else {
    html += `<label class="src-check" data-tip="${esc(t("This work is in Arabic only, as its author wrote it"))}"><input type="checkbox" checked disabled> ${esc(t("Arabic"))}</label>`;
  }
  return `<div class="src-langs">${html}</div>`;
}

// what an import of this entry needs to know
function srcArgs(e) {
  return { id: e.id, repo: e.builtin ? e.repo : "", title: e.title, kind: e.kind, auth_kind: e.auth_kind || "none" };
}

function srcCard(e) {
  const st = e.status;
  let tags = "";
  if (e.builtin) {
    const items = [];
    if (e.update) items.push(["⟳ " + t({ new: "New", changed: "Changed", languages: "New language" }[e.update.why]), "tag-gold", srcWhy(e.update)]);
    items.push([t(SRC_ONE[e.kind] || e.kind), "tag-lapis", ""]);
    items.push([e.road === null ? t("Both roads") : e.road === "shia" ? t("Shia") : t("Sunni"), e.road === "shia" ? "tag-gold" : "tag-muted",
      t("The tradition of the book: Shia books are kept apart from Sunni ones, and their grades and narrators are read in their own terms.")]);
    items.push([e.license || t("licence not stated"), "tag-muted", e.shareable ? t("May be shared further (tier A/B)") : t("No licence allowing it to be shared further: for this computer (tier C)")]);
    if (e.compiler && APP.ui_language === "en") items.push([e.compiler, "tag-muted", ""]);
    if (e.size && e.size >= 2 ** 19) {
      items.push([t("about {mb} MB", { mb: Math.max(1, Math.round(e.size / 2 ** 20)) }), "tag-muted",
        e.kind === "quran" ? t("Downloaded once; the Qur'an's translations each when chosen") : t("Downloaded once")]);
    }
    if (!e.ours && e.origin_url) items.push([t("read from its publisher"), "tag-muted", `${e.origin_name}\n${e.origin_url}`]);
    tags = items.map(([text, cls, tip]) => `<span class="${cls}"${tip ? ` data-tip="${esc(tip)}"` : ""}>${esc(text)}</span>`).join("");
    if (e.hadith) tags += `<span class="caption">${esc(t("{n:,} hadith", { n: srcN(e.hadith) }))}</span>`;
    if (e.origin_url) tags += `<a class="caption" href="#" data-link="${esc(e.origin_url)}">${esc(e.origin_name || e.origin_url)}</a>`;
    tags = `<div class="src-tags">${tags}</div>`;
  }
  const args = { id: e.id, repo: e.builtin ? e.repo : "", title: e.title };
  const buttons = [
    srcButton(st.imported ? t("Update") : t("Import"), "import", { primary: !st.imported, args: srcArgs(e) }),
    srcButton(t("Remove data"), "remove", { allowed: st.imported, args, tip: st.imported ? "" : t("Nothing of it is imported yet") }),
    srcButton("📚 " + t("Open in Books"), "open", { allowed: !!e.work_key, args: { key: e.work_key }, tip: e.work_key ? "" : t("Import it first; then it is read in Books") }),
    srcButton("⤴ " + t("Export…"), "export", { args: { book: e.book || "" }, allowed: st.imported && e.kind === "hadith" && !!e.book,
      tip: !st.imported ? t("Import it first") : t("Export writes hadith collections (EPUB, PDF, CSV …); this kind is read in Books") }),
  ];
  if (!e.builtin) buttons.push(srcButton(t("Delete from list"), "delete", { args }));
  return `<div class="ncard pf-card src-card" data-entry="${esc(e.id)}"><div class="src-chead"><div class="ncard-title src-name" data-tip="${esc(e.title)}">${esc(e.name)}</div>
      ${e.title_ar ? `<div class="ar src-ar">${esc(e.title_ar)}</div>` : ""}<div class="caption src-state">${esc(srcStateText(e))}</div></div>
    ${tags}<div class="caption">${esc(e.about + (e.builtin ? "" : `  ·  ${e.location}`))}</div>
    ${srcLanguageRow(e)}<div class="src-buttons">${buttons.join("")}</div></div>`;
}

function srcFolderCard(d) {
  const f = d.folder;
  const how = { default: t("the default for this system"), chosen: t("chosen by you"), portable: t("chosen by you"),
    environment: t("set by the ISNADY_DATA_DIR environment variable") }[f.source];
  const env = f.source === "environment";
  return `<div class="ncard pf-card"><div class="src-head"><div class="ncard-title">${esc(t("Data folder"))}</div><span class="caption">${esc(how)}</span></div>
    <div class="lead">${esc(f.path)}</div>
    <div class="caption">${esc(t("The database, your settings and your own sources live here. A new folder is used from the next start of isnady. A ready database (isnady.db, or the isnady-db zip of isnady-data) can be taken from a file on this computer instead of importing book by book."))}</div>
    <div class="src-bar"><button class="quiet" data-src="open-folder">${esc(t("Open"))}</button>${srcButton(t("Change…"), "change-folder", { allowed: !env })}${srcButton(t("Use default"), "default-folder", { allowed: !env && f.source !== "default" })}${srcButton(t("Download the ready database…"), "download")}${srcButton(t("Use a ready database…"), "ready")}</div></div>`;
}

function srcDraw() {
  const page = $("src-page");
  const d = SRC.data;
  if (!page || !d) return;
  const entries = d.entries;
  let html = `<div class="lead">${esc(t("isnady reads every book from a REPOSITORY: its own by default (isnady-data). Its books stand in one folder per kind — the Qur'an, hadith, written sources, sira, tabaqat, rijal, and the works beyond the hadith collections: the sciences of hadith, 'aqida, fiqh, tafsir, history, zuhd … — and in each every road has its own: Sunni, Shia, and the Zaydi and Ibadi hadith. This page shows them the same way: choose a kind, then a road. Every book has the same buttons and its languages. The same from the command line: iy repo, iy catalog."))}</div>`;
  html += srcRepoCard(d);
  html += srcFetchCard(d);
  if (SRC.busy) html += `<div class="src-progress"><i></i></div>`;
  const status = SRC.status || (d.entries_error ? t("The repository cannot be read: {exc}", { exc: d.entries_error }) : "");
  html += `<div class="caption" id="src-status">${esc(status)}</div>`;
  const n = d.updates.length;
  html += `<div class="src-head"><div class="ncard-title src-big">${esc(t("Sources of {name}", { name: d.repo.name }))}</div><span class="src-fill"></span>
    ${srcButton("⟳ " + (n ? t("Get updates ({n})", { n }) : t("Up to date")), "updates", { primary: !!n, allowed: !!n,
      tip: n ? d.updates.map(srcWhy).join("\n") : t("Nothing new in the repository: no new book, no changed book, no new language of the languages you read") })}
    ${srcButton(t("Import all"), "import-all", { primary: !n, allowed: entries.length > 0, tip: t("Every source of this repository, each in the languages ticked on its card; the search index, chains and narrators are brought up to date once, at the end") })}</div>`;
  const kinds = SRC_KINDS.filter((k) => entries.some((e) => e.kind === k[0]));
  if (kinds.length && !kinds.some((k) => k[0] === SRC.kind)) SRC.kind = kinds[0][0];
  if (kinds.length) {
    html += `<div class="src-bar">${kinds.map(([kind, sign, name]) => `<button class="seg${kind === SRC.kind ? " on" : ""}" data-kind="${kind}" data-tip="${esc(t("In the repository: {folder}", { folder: `isnady-data/${kind}/` }))}">${esc(`${sign}  ${t(name)}  ·  ${entries.filter((e) => e.kind === kind).length}`)}</button>`).join("")}</div>`;
  }
  const shown = entries.filter((e) => e.kind === SRC.kind);
  const roads = SRC_ROADS.map((r) => r[0]).filter((r) => shown.some((e) => e.road === r));
  if (roads.length > 1) {
    const bar = [["all", roads.length === 2 ? "Both roads" : "All roads"], ...SRC_ROADS.filter((r) => roads.includes(r[0]))];
    html += `<div class="src-bar">${bar.map(([k, x]) => `<button class="seg${SRC.road === k ? " on" : ""}" data-road="${k}">${esc(t(x))}</button>`).join("")}</div>`;
  } else if (!["all", ...roads].includes(SRC.road)) {
    SRC.road = "all";
  }
  const sign = (SRC_KINDS.find((k) => k[0] === SRC.kind) || [0, "•", SRC.kind])[1];
  const kindName = (SRC_KINDS.find((k) => k[0] === SRC.kind) || [0, 0, SRC.kind])[2];
  for (const road of (roads.length ? roads : [null])) {
    const group = shown.filter((e) => road === null || e.road === road);
    if (!group.length || (road !== null && !["all", road].includes(SRC.road))) continue;
    const folder = road ? `${SRC.kind}/${road}/` : `${SRC.kind}/`;
    const color = road ? ` style="color:var(--${road === "sunni" ? "lapis" : "gold"});padding-top:8px"` : "";
    const roadName = road ? t((SRC_ROADS.find((r) => r[0] === road) || [0, road])[1]) : "";
    html += `<div class="ncard-title src-band"${color}>${esc(`${sign}  ${t(kindName)}` + (road ? ` · ${roadName}` : "") + `  ·  ${group.length}`)}</div>`;
    html += `<div class="caption">${esc(t("In the repository: {folder}", { folder: `isnady-data/${folder}` }))}</div>`;
    // the works genre by genre, each under its own small heading (2026-12-21)
    const genres = [];
    for (const e of group) if (e.work && !genres.includes(e.genre)) genres.push(e.genre);
    if (!genres.length) html += group.map(srcCard).join("");
    else {
      html += group.filter((e) => !e.work).map(srcCard).join("");
      for (const g of genres) {
        const mine = group.filter((e) => e.work && e.genre === g);
        html += `<div class="flabel src-genre">${esc(`${mine[0].genre_label || g || t("Other books")}  ·  ${mine.length}`)}</div>`;
        html += mine.map(srcCard).join("");
      }
    }
  }
  if (SRC.kind === "hadith" && shown.length) html += srcLanguagesCard(d);
  html += `<div class="ncard-title src-big">${esc(t("Your sources"))}</div>`;
  html += d.mine.map(srcCard).join("") || `<div class="caption">${esc(t("None yet: a file or a URL of your own, in any format isnady reads."))}</div>`;
  html += `<div class="src-bar">${srcButton(t("Add a source…"), "add")}</div>`;
  html += srcFolderCard(d);
  page.innerHTML = html;
  const sel = $("src-repo");
  if (sel) sel.onchange = () => srcAct("use-repo", { id: sel.value });
  for (const r of page.querySelectorAll('input[name="src-fetch"]')) {
    r.onchange = async () => { await invoke("set_setting", { key: "sources.fetch", value: r.value }); SRC.data.fetch = r.value; };
  }
  page.onclick = (ev) => {
    const link = ev.target.closest("[data-link]");
    if (link) { ev.preventDefault(); invoke("open_url", { url: link.dataset.link }); return; }
    const k = ev.target.closest("[data-kind]");
    if (k) { SRC.kind = k.dataset.kind; SRC.status = ""; srcDraw(); return; }
    const r = ev.target.closest("[data-road]");
    if (r) { SRC.road = r.dataset.road; srcDraw(); return; }
    const b = ev.target.closest("[data-src]");
    if (b && !b.disabled) srcAct(b.dataset.src, b.dataset.args ? JSON.parse(b.dataset.args) : {}, b);
  };
}

// how far a job is (isnady_core::progress; sources_page.follow): a bar that fills — books added, parts of the index,
// megabytes of a download — or one that only moves between two counted stretches of work (2026-12-18: "yüklerken
// silerken bir progress bar çıksa harika olur")
function srcFill(el, st) {
  if (!el) return;
  const i = el.querySelector("i");
  let part = null;
  if (st.steps && st.step < st.steps) part = st.step / st.steps;
  else if (!st.text && st.total && st.done < st.total) part = st.done / st.total;
  el.classList.toggle("fill", part !== null);
  i.style.width = part === null ? "" : (100 * part).toFixed(1) + "%";
}

function srcSay(text) {
  SRC.status = text;
  const s = $("src-status");
  if (s) s.textContent = text;
}

async function srcRun(first, job) {
  SRC.busy = true;
  SRC.status = first;
  srcDraw();
  let message;
  try {
    message = await job();
  } catch (e) {
    message = t("Failed: ") + String(e);
  }
  SRC.busy = false;
  await srcLoad();
  srcSay(message || "");
  PF.booksChanged = true;
}

// a question with three answers (copy, as it is, cancel)
function srcThree(title, text, a, b) {
  return new Promise((resolve) => {
    const back = document.createElement("div");
    back.className = "dialog-back";
    back.style.zIndex = 70;
    back.innerHTML = `<div class="dialog ask" role="dialog"><div class="pd-title">${esc(title)}</div><div>${esc(text)}</div>
      <div class="pd-buttons"><button class="primary small" data-a="copy">${esc(a)}</button><button class="quiet" data-a="as-is">${esc(b)}</button><button class="pd-cancel" data-a="">${esc(t("Cancel"))}</button></div></div>`;
    back.onclick = (e) => {
      const x = e.target.closest("[data-a]");
      if (!x) return;
      back.remove();
      resolve(x.dataset.a);
    };
    document.body.appendChild(back);
  });
}

async function srcRelocate(target, mode) {
  let made;
  try {
    made = await invoke("src_relocate", { target, mode });
  } catch (e) {
    infoDialog(t("Data folder"), `<p>${esc(String(e))}</p>`);
    return;
  }
  const text = (mode === "copy" ? t("isnady will use\n{new}\nfrom its next start; your data was copied there and the old folder is kept.", { new: made })
    : t("isnady will use\n{new}\nfrom its next start.", { new: made })) + "\n\n" + t("Quit isnady now?");
  const quit = await askYesNo(t("Data folder"), text);
  await srcLoad();
  if (quit) invoke("quit");
}

function srcAddDialog(formats) {
  return new Promise((resolve) => {
    const back = document.createElement("div");
    back.className = "dialog-back";
    back.style.zIndex = 70;
    const row = (label, field) => `<label class="src-frow"><span>${esc(t(label))}</span>${field}</label>`;
    back.innerHTML = `<div class="dialog ask src-add" role="dialog"><div class="pd-title">${esc(t("Add a source"))}</div>
      ${row("Title", `<input type="text" data-f="title">`)}
      ${row("Format", `<select data-f="format_id">${formats.map(([id, title]) => `<option value="${esc(id)}">${esc(title)}</option>`).join("")}</select>`)}
      ${row("File or URL", `<input type="text" data-f="location" placeholder="${esc(t("https://… or a file on this computer"))}">`)}
      ${row("Book", `<input type="text" data-f="book" placeholder="${esc(t("optional, for index files: bukhari, muslim …"))}">`)}
      ${row("Licence", `<input type="text" data-f="license" placeholder="${esc(t("e.g. CC-BY-4.0; empty = not redistributed (tier C)"))}">`)}
      ${row("Authentication", `<select data-f="auth_kind">${[["none", "None"], ["basic", "Username and password"], ["bearer", "Bearer token"], ["apikey", "API key"]].map(([k, x]) => `<option value="${k}">${esc(t(x))}</option>`).join("")}</select>`)}
      ${row("API key header", `<input type="text" data-f="key_name" placeholder="${esc(t("header name for an API key, e.g. X-API-Key"))}">`)}
      <div class="caption">${esc(t("Passwords, tokens and keys are asked for when you import and are never stored."))}</div>
      <div class="pd-buttons"><button class="primary small ok">${esc(t("OK"))}</button><button class="pd-cancel">${esc(t("Cancel"))}</button></div></div>`;
    document.body.appendChild(back);
    const done = (v) => { back.remove(); resolve(v); };
    back.querySelector(".ok").onclick = () => {
      const v = {};
      back.querySelectorAll("[data-f]").forEach((x) => { v[x.dataset.f] = x.value.trim() || null; });
      v.title = v.title || "";
      v.location = v.location || "";
      done(v);
    };
    back.querySelector(".pd-cancel").onclick = () => done(null);
    back.querySelector('[data-f="title"]').focus();
  });
}

// the languages ticked on a card; null when it has none to tick
function srcTicked(card) {
  const boxes = card ? [...card.querySelectorAll("input[data-code]")] : [];
  if (!boxes.length) return null;
  return boxes.filter((x) => x.checked).map((x) => x.dataset.code);
}

// what isnady-data's ready database holds, for the dialogs that offer it (sources_page.ready_offer_text)
function readyOfferText(o) {
  return t("{date}: {books} books, {hadith:,} hadith, {narrators:,} narrators — every chain already read and every narrator already matched. {size:,} MB.",
    { date: o.date || "?", books: o.books, hadith: srcN(o.hadith), narrators: srcN(o.narrators), size: srcN(o.mb) });
}

// how much of the ready database has come (Worker._ready_download)
function readyProgress(st) {
  return st.total ? t("Downloading the ready database… {done:,} of {total:,} MB", { done: srcN(st.done), total: srcN(st.total) })
    : t("Downloading the ready database… {done:,} MB", { done: srcN(st.done) });
}

// a ready database is staged: it is used from the next start; quit now? (sources_page.ask_quit_for_ready)
async function askQuitForReady() {
  if (await askYesNo(t("Ready database"), t("The ready database is waiting; it is used from the next start of isnady. Your database is kept beside it as isnady.<date>.bak.db.\n\nQuit isnady now?"))) invoke("quit");
}

// the first start (FR1, MainWindow.offer_first_import): no book yet — import isnady-data's books in the background, or
// download its ready database (DB-READY), asked for briefly so that an offline start is not held up
async function offerFirstImport() {
  const f = await invoke("first_start");
  if (!f.empty || !f.books && !f.rijal) return;
  let offer = null;
  try {
    offer = await invoke("ready_available", { timeout: 5 });
    if (!offer.usable) offer = null;
  } catch (_) { offer = null; }
  let text = t("isnady has no books yet. Import the {books} hadith books and the {rijal} rijal works of isnady-data now? Languages: {langs} (others can be added in File → Data Sources).\n\nThe import runs in the background and the window can be used meanwhile; the progress is shown at the bottom.",
    { books: f.books, rijal: f.rijal, langs: f.languages.map((x) => t(x)).join(", ") });
  if (offer) text += "\n\n" + t("Or download the ready database of isnady-data, used from the next start:") + " " + readyOfferText(offer);
  const choice = await new Promise((resolve) => {
    const back = document.createElement("div");
    back.className = "dialog-back";
    back.innerHTML = `<div class="dialog ask wide" role="dialog"><div class="pd-title">${esc(t("Import the books?"))}</div><div>${esc(text)}</div>
      <div class="pd-buttons"><button class="primary small" data-a="all">${esc(t("Import all"))}</button>${offer ? `<button class="quiet" data-a="ready">${esc(t("Download the ready database"))}</button>` : ""}<button class="pd-cancel" data-a="">${esc(t("Not now"))}</button></div></div>`;
    back.onclick = (e) => {
      const x = e.target.closest("[data-a]");
      if (!x) return;
      back.remove();
      resolve(x.dataset.a);
    };
    document.body.appendChild(back);
    back.querySelector("[data-a=all]").focus();
  });
  if (choice === "all") await backgroundJob(t("Importing the books of isnady-data…"), "import_all", {});
  else if (choice === "ready") await backgroundJob(t("Downloading the ready database…"), "ready_download", { offer });
}

// a job of the Data Sources page run from elsewhere (the first start): what it does said at the foot of the window
// (MainWindow.import_in_background, download_ready_in_background)
async function backgroundJob(first, action, args) {
  let bar = $("catchup");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "catchup";
    bar.className = "catchup";
    document.body.appendChild(bar);
  }
  bar.textContent = first;
  try {
    await invoke("src_job", { action, args });
  } catch (e) {
    bar.textContent = t("Failed: ") + String(e);
    setTimeout(() => bar.remove(), 15000);
    return;
  }
  bar.innerHTML = `<div class="catchup-t"></div><div class="src-progress"><i></i></div>`;
  bar.firstChild.textContent = first;
  for (;;) {
    await new Promise((ok) => setTimeout(ok, 700));
    const st = await invoke("src_job_status");
    if (st.running) {
      if (st.text) bar.firstChild.textContent = t(st.text);
      else if (st.done) bar.firstChild.textContent = readyProgress(st);
      srcFill(bar.querySelector(".src-progress"), st);
      continue;
    }
    const r = st.result || {};
    bar.textContent = srcDone(r);
    setTimeout(() => bar.remove(), 15000);
    if (r.action === "ready_download" && !r.error) {
      await askQuitForReady();
    } else {                                   // the books are in: the window reads them (MainWindow._data_imported)
      const s = await invoke("start");
      APP.books = s.books;
      APP.hadith = s.hadith;
      updateAddBooks();
      await fillSearchFilters();
      if (CURRENT) show(CURRENT);
    }
    return;
  }
}

// what the Worker says when it is done (sources_page.Worker)
function srcDone(r) {
  if (r.error) return t("Failed: ") + t(r.error);
  if (r.action === "refresh") return "";
  if (r.action === "ready_download") return t("The ready database is downloaded: {books} books, {hadith:,} hadith. It takes the place of your database at the next start of isnady.", { books: r.books, hadith: srcN(r.hadith) });
  const fail = r.failed && r.failed.length ? ". " + t("Failed:") + " " + r.failed.map(([a, b]) => `${a} (${t(b)})`).join("; ") : "";
  const who = r.narrators ? "; " + t("{identified:,} of {links:,} narrators in chains identified ({share:.1f}%)",
    { identified: r.narrators.identified, links: r.narrators.links, share: 100 * r.narrators.identified / r.narrators.links }) : "";
  let text;
  if (r.action === "import_all") text = t("Imported {n} of {total} sources of the repository", { n: r.imported, total: r.total }) + who + fail;
  else if (r.action === "update") text = t("{n} book(s) brought up to date", { n: r.imported }) + who + fail;
  else if (r.action === "add_languages") text = t("{names} added to {n} book(s)", { names: r.names.map((x) => t(x)).join(", "), n: r.imported }) + fail;
  else if (r.kind === "rijal") text = t("Imported {title}: {n:,} narrators", { title: r.title, n: r.texts }) + who;
  else if (r.kind === "quran") text = t("Downloaded {title}: the Arabic and {n} translation(s)", { title: r.title, n: Math.max(0, r.texts - 1) }) + who;
  else if (["sira", "tabaqat", "sahifa"].includes(r.kind)) text = t("Imported {title}: {n:,} entries and sections — read it in Books", { title: r.title, n: r.texts }) + who;
  else text = t("Imported {title}: {n:,} texts", { title: r.title, n: r.texts }) + who;
  return ((r.failed && r.failed.length) ? t("Failed: ") : "") + text + ".";
}

// an import in the background: the page busy, what it does said under the repository, the page drawn again at the end
async function srcJob(first, action, args) {
  SRC.busy = true;
  SRC.status = first;
  srcDraw();
  try {
    await invoke("src_job", { action, args: args || {} });
  } catch (e) {
    SRC.busy = false;
    srcDraw();
    srcSay(t("Failed: ") + String(e));
    return;
  }
  for (;;) {
    await new Promise((ok) => setTimeout(ok, 700));
    const st = await invoke("src_job_status");
    if (st.running) {
      if (st.text) srcSay(t(st.text));
      else if (st.done) srcSay(readyProgress(st));
      srcFill(document.querySelector(".src-progress"), st);
      continue;
    }
    SRC.busy = false;
    await srcLoad();
    srcSay(srcDone(st.result || {}));
    PF.booksChanged = true;
    updateAddBooks();
    if (action === "ready_download" && st.result && !st.result.error) await askQuitForReady();
    return;
  }
}

async function srcAuth(a) {
  if (a.auth_kind === "basic") {
    const username = await askText(a.title, t("Username:"), "");
    if (username === null) return null;
    const password = await askText(a.title, t("Password:"), "", "password");
    return password === null ? null : { username, password };
  }
  if (a.auth_kind === "bearer" || a.auth_kind === "apikey") {
    const token = await askText(a.title, a.auth_kind === "bearer" ? t("Token:") : t("API key:"), "", "password");
    return token === null ? null : { token };
  }
  return {};
}

async function srcAct(action, a, button) {
  const d = SRC.data;
  switch (action) {
    case "translators": {
      const r = await quranTranslations();
      if (!r || (!r.chosen.length && !r.removed.length)) return;
      await srcJob(t("Downloading the translations…"), "quran", { editions: r.chosen, removed: r.removed });
      return;
    }
    case "import": {
      if (a.kind === "quran") {        // its languages ticked on the card (0.7.3)
        await srcJob(t("Downloading the translations…"), "quran_card", { ticked: srcTicked(button && button.closest(".src-card")) || [] });
        return;
      }
      const languages = srcTicked(button && button.closest(".src-card"));
      if (languages && !languages.length && a.kind !== "quran") { srcSay(t("Choose at least one language.")); return; }
      const auth = await srcAuth(a);
      if (auth === null) return;
      await srcJob(t("Importing {title}…", { title: a.title }), "import", { id: a.id, repo: a.repo, languages, auth });
      return;
    }
    case "import-all": {
      const languages = {};
      document.querySelectorAll("#src-page .src-card[data-entry]").forEach((card) => {
        const chosen = srcTicked(card);
        if (chosen && chosen.length) languages[card.dataset.entry] = chosen;
      });
      const n = d.entries.length;
      if (!(await askYesNo(t("Import all"), t("Import all {n} sources of {name}? Large books are downloaded; this can take a while.", { n, name: d.repo.name })))) return;
      await srcJob(t("Importing every source of the repository…"), "import_all", { languages });
      return;
    }
    case "updates": {
      if (!d.updates.length) return;
      if (!(await askYesNo(t("Get updates"), t("Bring these up to date?"), d.updates.map((u) => srcWhy(u))))) return;
      await srcJob(t("Bringing {n} book(s) up to date…", { n: d.updates.length }), "update", {});
      return;
    }
    case "add-language": {
      const label = t(a.label);
      await srcJob(t("Adding {language} to every book that has it…", { language: label }), "add_languages", { codes: [a.code] });
      return;
    }
    case "use-repo":
      try { await invoke("src_use_repo", { id: a.id }); } catch (e) { infoDialog(t("Repository"), `<p>${esc(String(e))}</p>`); }
      SRC.status = "";
      return srcLoad();
    case "default-repo":
      await invoke("src_use_repo", { id: d.default_id });
      SRC.status = "";
      return srcLoad();
    case "refresh":
      try {
        const where = await invoke("src_refresh_repo");
        await srcLoad();
        srcSay(where === "network" ? t("Catalog read again.") : t("The repository cannot be reached; the saved or shipped catalog is used."));
      } catch (e) {
        srcSay(t("Failed: {exc}", { exc: String(e) }));
      }
      return;
    case "add-repo": {
      const text = await askText(t("Add a repository"), t("The address of a repository with an isnady catalog (catalog.json):\n  a GitHub repository   https://github.com/owner/name\n  a Hugging Face dataset   https://huggingface.co/datasets/owner/name\n  a catalog URL, or a folder on this computer"), "");
      if (!text || !text.trim()) return;
      try {
        const name = await invoke("src_add_repo", { text });
        await srcLoad();
        srcSay(t("Added {name}; it is the repository now.", { name }));
      } catch (e) {
        infoDialog(t("Add a repository"), `<p style="white-space:pre-wrap">${esc(String(e))}</p>`);
      }
      return;
    }
    case "folder-repo": {
      const folder = await askText(t("A folder with a catalog.json (e.g. your copy of isnady-data)"), t("Folder"), "");
      if (!folder || !folder.trim()) return;
      try {
        const name = await invoke("src_add_repo", { text: folder });
        await srcLoad();
        srcSay(t("Added {name} ({folder}); it is the repository now, read from this computer.", { name, folder }));
      } catch (e) {
        infoDialog(t("A folder on this computer"), `<p style="white-space:pre-wrap">${esc(String(e))}</p>`);
      }
      return;
    }
    case "remove-repo":
      if (await askYesNo(t("Repository"), t("Remove {name} from the list? What you imported from it stays until you remove it.", { name: d.repo.name }))) {
        await invoke("src_remove_repo");
        SRC.status = "";
        await srcLoad();
      }
      return;
    case "remove":
      if (await askYesNo(t("Remove data"), t("Remove everything imported from {title}?", { title: a.title }))) {
        await srcRun(t("Removing {title}…", { title: a.title }), async () => {
          const title = await invoke("src_remove", { id: a.id, repo: a.repo });
          return t("Removed {title}.", { title });
        });
      }
      return;
    case "remove-language": {
      const label = t(a.label);
      if (await askYesNo(t("Remove a language"), t("Take {language} out of every book?", { language: label }))) {
        await srcRun(t("Removing {language} from every book…", { language: label }), async () => {
          const n = await invoke("src_remove_language", { code: a.code });
          return t("{names} removed from every book ({n} edition(s)).", { names: label, n });
        });
      }
      return;
    }
    case "delete":
      await invoke("src_delete", { id: a.id });
      return srcLoad();
    case "add": {
      const v = await srcAddDialog(d.formats);
      if (!v) return;
      try {
        await invoke("src_add", v);
      } catch (e) {
        infoDialog(t("Add a source"), `<p>${esc(String(e))}</p>`);
        return;
      }
      return srcLoad();
    }
    case "open":
      pfClose();
      return openBookAt(a.key);
    case "export":
      pfClose();
      return exportDialog("book", { book: a.book });
    case "open-folder":
      return invoke("open_data_folder");
    case "change-folder": {
      const folder = await askText(t("Choose a folder for isnady's data"), t("Folder"), "");
      if (!folder || !folder.trim()) return;
      const mode = await srcThree(t("Data folder"), t("Use {folder} for isnady's data?", { folder }), t("Copy my data there"), t("Use the folder as it is"));
      if (mode) await srcRelocate(folder.trim(), mode);
      return;
    }
    case "default-folder": {
      const mode = await srcThree(t("Data folder"), t("Go back to the default folder for this system?"), t("Copy my data there"), t("Use it as it is"));
      if (mode) await srcRelocate(null, mode);
      return;
    }
    case "download": {
      let o;
      try {
        o = await invoke("ready_available", { timeout: 20 });
      } catch (e) {
        infoDialog(t("Ready database"), `<p>${esc(String(e))}</p>`);
        return;
      }
      if (!o.usable) {
        infoDialog(t("Ready database"), `<p>${esc(t("The ready database of isnady-data is newer (schema {schema}) than this isnady reads. Update isnady first: Help → Check for Updates.", { schema: o.schema }))}</p>`);
        return;
      }
      if (!(await askYesNo(t("Ready database"), t("Download the ready database of isnady-data?") + "\n\n" + readyOfferText(o) + "\n\n"
        + t("It takes the place of your database at the next start of isnady; your database is kept beside it as isnady.<date>.bak.db.")))) return;
      await srcJob(t("Downloading the ready database…"), "ready_download", { offer: o });
      return;
    }
    case "ready": {
      // the system's own dialog, as the Python window's QFileDialog
      const [path] = await choosePath("open", t("A ready isnady database"), "", [[t("isnady database"), ["zip", "db"]]]);
      if (!path || !path.trim()) return;
      let info;
      try {
        info = await invoke("src_stage", { path: path.trim() });
      } catch (e) {
        infoDialog(t("Ready database"), `<p>${esc(String(e))}</p>`);
        return;
      }
      const quit = await askYesNo(t("Ready database"), t("{books} books, {hadith:,} hadith. It takes the place of your database at the next start of isnady; your database is kept beside it as isnady.<date>.bak.db.\n\nQuit isnady now?", { books: info.books, hadith: srcN(info.hadith) }));
      srcSay(t("A ready database is waiting; it is used from the next start."));
      if (quit) invoke("quit");
      return;
    }
    default:
  }
}
