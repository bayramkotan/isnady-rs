"use strict";
// Learn (gui/learn_page.py, G7, UI8, LRN-H1): the terms of hadith and its sciences, in colour — each category with its
// own colour and sign (the chips, the dot of each term, the band of its card, the box of its short definition, its
// related terms) — and History and method: the articles, with blocks of numbers counted live from this database.
//
// Learn · {n} terms                 | ━━ ✔ Grades ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// [📜 History and method]           |  sahih                               صحيح  ☆
// (the interface's language)       |  English: sahih · Türkçe: sahîh
// [Search …]                        |  ┃ IN SHORT  the one sentence
// (All) (✔ Grades) (⛓ …)            |  IN DETAIL  the paragraph · 📜 Source
// the tree: categories and terms    | Related terms · More in Grades

// lang stays null: the glossary speaks the interface language, chosen in the side bar (no chooser of its own here;
// Bayram, 2026-12-19: "Neden bu dil dropdownı koydun ki, zaten meal ve interface var")
const LN = { built: false, lang: null, category: null, current: null, list: null, blocks: {}, seq: 0 };
const LN_RTL = ["ar", "fa", "ur"];
const LN_STYLE = {
  grades: ["#2E7D5B", "✔"], chain_kinds: ["#1D63A8", "⛓"], chain: ["#6A4C93", "⟷"], transmission: ["#0F7C8C", "🗣"],
  critics: ["#A23B54", "⚖"], generations: ["#8A5A1E", "⌛"], names: ["#B5651D", "✎"], shia: ["#7A6A12", "☀"],
  books: ["#4E6A86", "📚"], measures: ["#C0392B", "📊"], history: ["#8B4A2B", "📜"],
};
const LN_ARTICLE = "article:";

function lnStyle(cat) {
  return LN_STYLE[cat] || ["#5B6878", "•"];
}

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// a light (or, in a dark theme, deep) tint of a colour, for backgrounds
function lnSoft(colour, amount) {
  const a = (amount || 0.13) * (DARK ? 1.6 : 1);
  const base = DARK ? [0x18, 0x20, 0x2a] : [255, 255, 255];
  const c = hexRgb(colour);
  return `rgb(${base.map((b, i) => Math.round(b + (c[i] - b) * a)).join(",")})`;
}

// QColor.lighter(150) for a dark theme
function lnBright(colour) {
  if (!DARK) return colour;
  const [r, g, b] = hexRgb(colour);
  const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255;
  let h = 0;
  const d = max - min;
  if (d) {
    if (max === r / 255) h = ((g - b) / 255 / d) % 6;
    else if (max === g / 255) h = (b - r) / 255 / d + 2;
    else h = (r - g) / 255 / d + 4;
  }
  h = (h * 60 + 360) % 360;
  const s = max ? d / max : 0;
  let v = Math.min(1, max * 1.5);
  const s2 = max * 1.5 > 1 ? Math.max(0, s - (max * 1.5 - 1)) : s;
  const c = v * s2, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  const [rr, gg, bb] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `rgb(${[rr, gg, bb].map((q) => Math.round((q + m) * 255)).join(",")})`;
}

function lnChipStyle(colour, on) {
  return on
    ? `background:${colour};color:white;border:1px solid ${colour};font-weight:600`
    : `background:${lnSoft(colour)};color:${lnBright(colour)};border:1px solid ${lnSoft(colour, 0.35)}`;
}

function learnBuild() {
  if (LN.built) return;
  LN.built = true;
  const page = $("page-learn");
  page.className = "page narrators-page learn-page";
  page.innerHTML = `<div class="np">
    <div class="np-left ln-left">
      <div class="ln-title">${esc(t("Learn"))}</div>
      <div class="caption" id="ln-about"></div>
      <button class="primary" id="ln-history"></button>
      <input id="ln-q" type="search" autocomplete="off" spellcheck="false" placeholder="${esc(t("Search: sahih, mursal, tadlis, künye …"))}">
      <div class="ln-chips" id="ln-chips"></div>
      <div class="np-list ln-tree" id="ln-tree"></div>
    </div>
    <div class="np-right ln-right" id="ln-view"></div>
  </div>`;
  $("ln-history").onclick = () => pickTerm(LN_ARTICLE + "tadwin");
  let typing = null;
  $("ln-q").addEventListener("input", () => {
    clearTimeout(typing);
    typing = setTimeout(learnList, 150);
  });
  $("ln-chips").onclick = (e) => {
    const c = e.target.closest("[data-cat]");
    if (!c) return;
    const key = c.dataset.cat || null;
    LN.category = LN.category === key ? null : key;
    learnList();
  };
  $("ln-tree").onclick = (e) => {
    const r = e.target.closest("[data-term]");
    if (r) pickTerm(r.dataset.term);
  };
  $("ln-tree").addEventListener("contextmenu", (e) => {
    const r = e.target.closest("[data-term]");
    if (!r) return;
    e.preventDefault();
    termMenu(e, r.dataset.term, r.textContent.replace(/\s+/g, " ").replace(/^●\s*/, "").trim());
  });
  $("ln-view").addEventListener("click", (e) => {
    const b = e.target.closest("[data-term]");
    if (b) showTerm(b.dataset.term);
  });
}

// the page shown, or its language chosen: the list again, and the term or article shown in that language
async function learnRefresh() {
  learnBuild();
  await learnList();
  await showTerm(LN.current || "sahih");
}

async function learnList() {
  const seq = ++LN.seq;
  const d = await invoke("learn_list", { lang: LN.lang, query: $("ln-q").value });
  if (seq !== LN.seq) return;
  LN.list = d;
  $("ln-about").textContent = t("The terms of hadith and its sciences — {terms} terms, each with its Arabic, its meaning and its classical source.", { terms: d.count });
  const [, hSign] = lnStyle("history");
  $("ln-history").textContent = `${hSign}  ${d.history}`;
  let chips = `<button class="ln-chip" data-cat="" style="${lnChipStyle(getComputedStyle(document.documentElement).getPropertyValue("--lapis").trim() || "#1D4777", LN.category === null)}">${esc(t("All"))}</button>`;
  const names = [["history", d.history], ...d.category_names];
  for (const [key, name] of names) {
    const [colour, sign] = lnStyle(key);
    chips += `<button class="ln-chip" data-cat="${key}" style="${lnChipStyle(colour, LN.category === key)}" data-tip="${esc(t("Show this category alone"))}">${sign} ${esc(name)}</button>`;
  }
  $("ln-chips").innerHTML = chips;
  let html = "";
  if ((LN.category === null || LN.category === "history") && d.articles.length) {
    const [colour, sign] = lnStyle("history");
    html += `<div class="ln-head" style="color:${lnBright(colour)}">${sign}  ${esc(d.history)}   (${d.articles.length})</div>`;
    for (const a of d.articles) {
      html += `<div class="ln-row" data-term="${LN_ARTICLE}${esc(a.id)}" data-tip="${esc(a.lead)}">●  ${esc(a.title)}</div>`;
    }
  }
  for (const c of d.categories) {
    if (LN.category && c.key !== LN.category) continue;
    if (!c.terms.length) continue;
    const [colour, sign] = lnStyle(c.key);
    html += `<div class="ln-head" style="color:${lnBright(colour)}">${sign}  ${esc(c.name)}   (${c.terms.length})</div>`;
    for (const x of c.terms) {
      const second = !LN_RTL.includes(d.lang) ? x.ar : (x.ar ? x.en : "");
      const text = second && second !== x.name ? `●  ${x.name}   ${second}` : `●  ${x.name}`;
      html += `<div class="ln-row" data-term="${esc(x.id)}" data-tip="${esc(x.short)}">${esc(text)}</div>`;
    }
  }
  $("ln-tree").innerHTML = html;
  markTerm();
}

function markTerm() {
  for (const r of $("ln-tree").querySelectorAll(".ln-row")) {
    const on = r.dataset.term === LN.current;
    r.classList.toggle("on", on);
    if (on) r.scrollIntoView({ block: "nearest" });
  }
}

function termMenu(e, id, name) {
  const article = id.startsWith(LN_ARTICLE);
  const entries = [act("Open", () => pickTerm(id)), SEP];
  if (!article) {
    invoke("learn_term", { lang: LN.lang, id }).then((d) => {
      if (d) entries.push(bookmarkAct("term", id, d.name_en, d.ar, d.marked));
      entries.push(act("Copy the name", () => copyText(name)));
      popupAt(e, entries);
    });
    return;
  }
  entries.push(act("Copy the name", () => copyText(name)));
  popupAt(e, entries);
}

// a term or an article picked in the list: shown, and a place in Back and Forward (NAV2b)
function pickTerm(id) {
  return place(["term", id], () => showTerm(id));
}

// a term opened from elsewhere (a bookmark, Back)
async function openTermAt(id) {
  show("learn");
  learnBuild();
  LN.current = id;
  if (!LN.list) await learnList();
  await showTerm(id);
}

function openTerm(id) {
  return place(["term", id], () => openTermAt(id));
}

// Basitçe (0.8.50): the term or the article in plain words, for a reader who knows nothing of the sciences of hadith,
// with its picture (isnady's tools/learn_simple.py) above
function lnSimple(text, fig, colour, bright, dir, arabic, ar) {
  if (!text) return "";
  return `<div class="ln-simple" style="border-color:${lnSoft(colour, 0.45)}">${lnHeading(t("In simple words"), bright)}` +
    (fig ? `<div class="lf-frame ln-simple-fig" data-fig="${esc(fig)}"></div>` : "") +
    `<div class="ln-simple-text"${dir} style="${arabic ? `font-family:${esc(ar.family)}` : ""}">${esc(text)}</div></div>`;
}

function lnHeading(text, colour) {
  // i → İ in Turkish and Azerbaijani: BASİTÇE, not BASITÇE
  const up = ["tr", "az"].includes(LN.lang) ? text.toLocaleUpperCase("tr") : text.toUpperCase();
  return `<div class="ln-heading" style="color:${colour}">${esc(up)}</div>`;
}

async function showTerm(id) {
  if (id && id.startsWith(LN_ARTICLE)) return showArticle(id.slice(LN_ARTICLE.length));
  const d = await invoke("learn_term", { lang: LN.lang, id });
  if (!d) return;
  LN.current = id;
  const [colour, sign] = lnStyle(d.cat);
  const bright = lnBright(colour);
  const arabic = LN_RTL.includes(d.lang);       // Persian and Urdu read from the right as Arabic does
  const ar = scriptOf("arabic");
  const scale = Number(getComputedStyle(document.documentElement).getPropertyValue("--scale")) || 1;
  const arFont = (f, bold) => `font-family:${esc(ar.family)};font-size:${(ar.size * f * scale).toFixed(1)}pt;${bold ? "font-weight:700;" : ""}`;
  const dir = arabic ? ' dir="rtl"' : "";
  let h = `<div class="ncard ln-card"><div class="ln-band" style="background:${colour}">  ${sign}  ${esc(d.category)}</div><div class="ln-inner">`;
  h += `<div class="ln-top"><div class="ln-name" style="color:${bright};${arabic ? arFont(1.4, true) : ""}">${esc(d.name)}</div>`;
  if (d.ar && !arabic) h += `<div class="ln-ar" dir="rtl" style="color:${esc(ar.color)};${arFont(1.45, true)}">${esc(d.ar)}</div>`;
  h += `<button class="star${d.marked ? " on" : ""}" id="ln-star">${d.marked ? "★" : "☆"}</button></div>`;
  h += `<div class="caption">${d.others.map(([n, v]) => `${esc(n)}: <b>${esc(v)}</b>`).join(" &nbsp;·&nbsp; ")}</div>`;
  h += lnSimple(d.simple, `simple/${d.id}`, colour, bright, dir, arabic, ar);
  h += `<div class="ln-short" style="background:${lnSoft(colour)};border-left-color:${colour}">${lnHeading(t("In short"), bright)}
    <div class="ln-short-text"${dir} style="${arabic ? `font-family:${esc(ar.family)}` : ""}">${esc(d.short)}</div></div>`;
  if (d.long) {
    h += lnHeading(t("In detail"), bright);
    h += `<div class="ln-long"${dir} style="${arabic ? `font-family:${esc(ar.family)}` : ""}">${esc(d.long)}</div>`;
  }
  if (d.source) h += `<div class="caption ln-source">📜 <b>${esc(t("Source"))}</b>: ${esc(d.source)}</div>`;
  const tp = window.LV && window.LV.TERM_PLATE && window.LV.TERM_PLATE[d.id];
  if (tp) h += lnPlate(tp, dir);
  h += "</div></div>";
  if (d.related.length) {
    h += `<div class="ncard ln-more">${lnHeading(t("Related terms"), "var(--muted)")}<div class="ln-flow">`;
    for (const r of d.related) {
      const [rc, rs] = lnStyle(r.cat);
      const label = r.ar && r.ar !== r.name ? `${rs} ${r.name}  ${r.ar}` : `${rs} ${r.name}`;
      h += `<button class="ln-chip" data-term="${esc(r.id)}" style="${lnChipStyle(rc, false)}" data-tip="${esc(r.category + "\n" + r.short)}">${esc(label)}</button>`;
    }
    h += "</div></div>";
  }
  if (d.same.length) {
    h += `<div class="ncard ln-more">${lnHeading(t("More in {category}", { category: d.category }), "var(--muted)")}<div class="ln-flow">`;
    h += d.same.map((x) => `<button class="chip" data-term="${esc(x.id)}" data-tip="${esc(x.short)}">${esc(x.name)}</button>`).join("");
    h += "</div></div>";
  }
  const view = $("ln-view");
  view.innerHTML = h;
  view.scrollTop = 0;
  wireStar($("ln-star"), "term", d.id, d.name_en, d.ar);
  markTerm();
  lnFigures(view, d.lang);
  lnPlates(view, d.lang, d.id);
}

// ------------------------------------------------------------------ an article of History and method (LRN-H1)

async function showArticle(id) {
  const a = await invoke("learn_article", { lang: LN.lang, id });
  if (!a) return;
  LN.current = LN_ARTICLE + id;
  const [colour, sign] = lnStyle("history");
  const bright = lnBright(colour);
  const arabic = LN_RTL.includes(a.lang);       // Persian and Urdu read from the right as Arabic does (0.8.52)
  const ar = scriptOf("arabic");
  const scale = Number(getComputedStyle(document.documentElement).getPropertyValue("--scale")) || 1;
  const arFont = (f, bold) => arabic ? `font-family:${esc(ar.family)};font-size:${(ar.size * f * scale).toFixed(1)}pt;${bold ? "font-weight:700;" : ""}` : "";
  const dir = arabic ? ' dir="rtl"' : "";
  let h = `<div class="ncard ln-card"><div class="ln-band" style="background:${colour}">  ${sign}  ${esc(a.labels.history)}</div><div class="ln-inner">`;
  h += `<div class="ln-name ln-article-title"${dir} style="color:${bright};${arFont(1.25, true)}">${esc(a.title)}</div>`;
  h += `<div class="ln-short" style="background:${lnSoft(colour)};border-left-color:${colour}"><div class="ln-short-text"${dir} style="${arabic ? `font-family:${esc(ar.family)}` : ""}">${esc(a.lead)}</div></div>`;
  h += lnSimple(a.simple, "", colour, bright, dir, arabic, ar);
  const blocks = [];
  const plates = (window.LV && LV.PLATES[id]) || {};
  a.sections.forEach((sec, k) => {
    h += `<div class="ln-gap"></div>${lnHeading(sec.heading, bright)}`;
    for (const p of sec.text) h += `<div class="ln-long"${dir} style="${arabic ? `font-family:${esc(ar.family)}` : ""}">${esc(p)}</div>`;
    if (plates[k]) h += lnPlate(plates[k], dir);
    if (sec.block && sec.block.startsWith("figure:")) {
      // a picture (0.8.35): the SVG of isnady's tools/build_learn_figures.py, the same file as the Python isnady's
      h += `<div class="ln-numbers lf-frame" data-fig="${esc(sec.block.slice(7))}" style="border-color:${lnSoft(colour, 0.45)}"></div>`;
    } else if (sec.block && sec.block.startsWith("diagram:")) {
      const d = (a.diagrams || {})[sec.block.slice(8)];
      if (d) h += `<div class="ln-numbers dg-frame" style="border-color:${lnSoft(colour, 0.45)}"${dir}>${diagramHtml(d, colour)}</div>`;
    } else if (sec.block) {
      h += `<div class="ln-numbers" data-block="${esc(sec.block)}" style="border-color:${lnSoft(colour, 0.45)}"><div class="caption">⏳ ${esc(a.labels.counting)}</div></div>`;
      blocks.push(sec.block);
    }
  });
  if (a.sources) h += `<div class="caption ln-source">📜 <b>${esc(a.labels.sources)}</b>: ${esc(a.sources)}</div>`;
  h += "</div></div>";
  if (a.others.length) {
    h += `<div class="ncard ln-more">${lnHeading(a.labels.more, "var(--muted)")}<div class="ln-flow">`;
    h += a.others.map((x) => `<button class="chip" data-term="${LN_ARTICLE}${esc(x.id)}">${esc(x.title)}</button>`).join("");
    h += "</div></div>";
  }
  const view = $("ln-view");
  view.innerHTML = h;
  view.scrollTop = 0;
  markTerm();
  lnFigures(view, a.lang);
  lnPlates(view, a.lang, null);
  const shownFor = LN.current, lang = a.lang;
  for (const kind of blocks) {
    const key = `${kind}:${lang}`;
    const fill = (rows) => {
      if (LN.current !== shownFor) return;
      for (const box of view.querySelectorAll(`.ln-numbers[data-block="${kind}"]`)) {
        box.innerHTML = numbersHtml(rows, kind !== "timeline", colour, a.labels);
        if (arabic) box.setAttribute("dir", "rtl");
      }
    };
    if (LN.blocks[key]) fill(LN.blocks[key]);
    else invoke("learn_block", { kind, lang }).then((rows) => {
      LN.blocks[key] = rows || [];
      fill(LN.blocks[key]);
    });
  }
}

// a box of live numbers: a heading row per tradition, then (label, value, note); the timeline as years and events
function numbersHtml(rows, live, colour, labels) {
  if (!rows.length) return `<div class="caption">${esc(labels.no_data)}</div>`;
  let h = `<div class="ln-grid${live ? "" : " timeline"}">`;
  for (const [label, value, note] of rows) {
    if (!value) h += `<div class="ln-road" style="color:${lnBright(colour)}">${esc(label)}</div>`;
    else if (!live) h += `<div class="ln-when"><b>${esc(label)}</b></div><div class="ln-what">${esc(value)}</div>`;
    else {
      const big = /^\d/.test(value) ? " big" : "";
      h += `<div class="ln-label">${esc(label)}</div><div class="ln-value${big}"><b>${esc(value)}</b></div><div class="caption ln-note">${esc(note)}</div>`;
    }
  }
  h += "</div>";
  if (live) h += `<div class="caption">ⓘ ${esc(labels.live)}</div>`;
  return h;
}

// ------------------------------------------------------------------ the diagrams of the articles (0.8.13)
// tree · flow · lanes · chains, drawn in HTML and CSS (gui/learn_diagram.py draws the same with QPainter)
const DG_LANES = ["#B7862A", "#2F6FBF", "#2E8B61", "#8B4A2B"];

// the figures of an article, drawn in place (inline, so they take the window's fonts): light or dark, the reader's
// language or English
const LN_LANGS = ["ar", "tr", "en", "de", "fr", "es", "pt", "ru", "id", "ms", "ur", "bn", "fa", "az", "uz"];
function lnFigures(view, lang) {
  for (const box of view.querySelectorAll(".lf-frame[data-fig]")) {
    const id = box.dataset.fig, theme = DARK ? "dark" : "light";
    const code = LN_LANGS.includes(lang) ? lang : "en";       // every language of Learn (0.8.52)
    fetch(`img/learn/${theme}/${code}/${id}.svg`).then((r) => (r.ok ? r.text() : "")).then((svg) => {
      if (svg) box.innerHTML = svg;
    }).catch(() => {});
  }
}

// the interactive plates (0.8.52): learnviz.js, the same file as isnady.net's, in a .lvhost that carries its colours
function lnPlate([kind, preset], dir) {
  return `<div class="lvhost ln-plate${DARK ? " lv-dark" : ""}"${dir}>${LV.html(kind, preset)}</div>`;
}

function lnPlates(view, lang, term) {
  if (!window.LV || !view.querySelector(".lvhost")) return;
  const shownFor = LN.current;
  LV.onTerm = (id) => openTerm(id);
  LV.load("img/learn", LN_LANGS.includes(lang) ? lang : "en").then((data) => {
    if (!data || LN.current !== shownFor) return;
    LV.here = term;
    for (const host of view.querySelectorAll(".lvhost")) LV.mount(host, data);
  });
}

function diagramHtml(d, colour) {
  let h = `<div class="dg" style="--dg:${colour}">`;
  if (d.title) h += `<div class="dg-title">${esc(d.title)}</div>`;
  const box = (label, note, tone, c) => `<div class="dg-box ${tone || ""}" style="--c:${c || colour}"><b>${esc(label || "")}</b>${note ? `<span>${esc(note)}</span>` : ""}</div>`;
  if (d.kind === "tree") {
    const root = d.root || {};
    h += box(root.label, root.note, "root");
    const kids = root.children || [];
    if (kids.length) {
      h += `<div class="dg-down"></div><div class="dg-kids">`;
      kids.forEach((k, i) => {
        const c = kids.length > 1 ? DG_LANES[i % DG_LANES.length] : colour;
        h += `<div class="dg-kid">${box(k.label, k.note, "branch", c)}`;
        if ((k.children || []).length) h += `<div class="dg-sub" style="--c:${c}">${k.children.map((g) => box(g.label, g.note, "leaf", c)).join("")}</div>`;
        h += `</div>`;
      });
      h += `</div>`;
    }
  } else if (d.kind === "flow") {
    const steps = d.steps || [];
    const fails = steps.some((s) => s.fail);
    steps.forEach((s, i) => {
      h += `<div class="dg-step${fails ? " with-fail" : ""}">${box((fails ? `${i + 1}. ` : "") + s.label, s.note, "step")}`;
      if (s.fail) h += `<div class="dg-to-fail"></div><div class="dg-fail">✗ ${esc(s.fail)}</div>`;
      h += `</div>`;
      if (i < steps.length - 1 || d.end) h += `<div class="dg-down${fails ? " left" : ""}"></div>`;
    });
    if (d.end) h += `<div class="dg-end${fails ? " left" : ""}">✓ ${esc(d.end)}</div>`;
  } else if (d.kind === "lanes") {
    const lanes = d.lanes || [];
    h += `<div class="dg-lanes" style="--n:${lanes.length}"><div class="dg-corner"></div>`;
    lanes.forEach((l, i) => { h += `<div class="dg-head" style="--c:${DG_LANES[i % DG_LANES.length]}">${esc(l.name)}</div>`; });
    for (const row of d.rows || []) {
      h += `<div class="dg-when">${esc(row.when)}</div>`;
      lanes.forEach((l, i) => {
        const c = (row.cells || {})[l.key];
        h += `<div class="dg-cell" style="--c:${DG_LANES[i % DG_LANES.length]}"><i>${esc(l.name)}</i>${esc(c || "")}</div>`;
      });
    }
    h += `</div>`;
  } else if (d.kind === "chains") {
    const nodes = d.nodes || [];
    for (const row of d.rows || []) {
      const gaps = new Set(row.gaps || []), hidden = new Set(row.hidden || []);
      h += `<div class="dg-chainrow"><div class="dg-chainlabel">${esc(row.label)}</div><div class="dg-chain">`;
      nodes.forEach((n, i) => {
        const st = gaps.has(i) ? "gap" : hidden.has(i) ? "hidden" : "";
        if (i) h += `<div class="dg-link${st || gaps.has(i - 1) || hidden.has(i - 1) ? " broken" : ""}"></div>`;
        h += `<div class="dg-node ${st}">${st === "gap" ? "✗" : st === "hidden" ? "?" : esc(n)}</div>`;
      });
      h += `</div>${row.note ? `<div class="dg-note">${esc(row.note)}</div>` : ""}</div>`;
    }
  }
  return h + `</div>`;
}
