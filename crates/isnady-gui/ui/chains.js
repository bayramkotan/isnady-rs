"use strict";
// Isnad Chains (gui/isnad_page.py, gui/chain_widgets.py ChainNode, gui/chapter_picker.py): one hadith's chain drawn
// as a timeline, the Arabic text with the chain and the text (matn) told apart, and per-book statistics.

const CH = { built: false, filled: false, book: null, current: null, tradition: "sunni", nav: null, groups: [], road: "sunni", sort: null };

// Python's f"{x:.1f}": halves of the exact value to the even digit
function fixed1(x) {
  const k = x * 10;
  if (Number.isInteger(k * 2) && !Number.isInteger(k)) {
    const f = Math.floor(k);
    return ((f % 2 === 0 ? f : f + 1) / 10).toFixed(1);
  }
  return x.toFixed(1);
}

const thousands = (n) => Number(n).toLocaleString(numLocale());

function chainsBuild() {
  if (CH.built) return;
  CH.built = true;
  const page = $("page-chains");
  page.classList.add("chains-page");
  page.innerHTML = `<div class="cp">
      <div class="cp-top">
        <div class="cp-row">
          <button class="quiet" id="c-home" disabled data-tip="${esc(t("Back to the overview of every book's chains"))}">⌂  ${esc(t("Home"))}</button>
          <span class="cp-gap"></span>
          <span class="flabel">${esc(t("Book"))}</span>
          <button class="combo cp-book" id="c-book"><span class="lb"></span><i class="chev"></i></button>
          <span class="cp-gap"></span>
          <button class="quiet" id="c-contents" data-tip="${esc(t("Choose a chapter of this book, then one of its hadith, without knowing its number"))}">📖  ${esc(t("From the contents…"))}</button>
          <button class="quiet" id="c-random" data-tip="${esc(t("A hadith of this book chosen at random, among those whose chain was read"))}">${esc(t("Random hadith"))}</button>
          <button class="quiet" id="c-order" data-tip="${esc(t("Chain order: the Prophet ﷺ at the top, or the book at the top"))}">⇅</button>
        </div>
        <div id="c-nav"></div>
      </div>
      <div class="cp-body" id="c-body"></div>
    </div>`;
  CH.nav = hadithNavigator($("c-nav"), t("Show chain"), chainGo);
  $("c-book").onclick = bookPopup;
  $("c-random").onclick = chainRandom;
  $("c-contents").onclick = fromContents;
  // the Prophet ﷺ at the top, or the book: chosen here and kept (view.chain_order, 0.8.28)
  $("c-order").onclick = async () => {
    CH.order = (CH.order || "prophet") === "prophet" ? "book" : "prophet";
    try { await invoke("set_setting", { key: "view.chain_order", value: CH.order }); } catch (e) { /* kept for this session */ }
    if (CH.current) showHadith(CH.current.id || CH.current);
  };
  // back to the overview of every book's chains from a chain shown (Bayram, 2026-11-28: "home")
  $("c-home").onclick = () => { CH.current = null; CH.nav.field.value = ""; showOverview(); };
}

// the page is shown the first time (main_window._lazy: refresh): the books, then the hadith shown or the overview;
// once, whoever asks first (the sidebar, or a hadith opened from another page)
function chainsRefresh() {
  chainsBuild();
  if (!CH.refreshing) {
    CH.refreshing = (async () => {
      if (!SEARCH.groups.length) await fillSearchFilters();
      if (!CH.order) {
        try { const st = await invoke("prefs_state"); CH.order = (st.values || {})["view.chain_order"] || "prophet"; } catch (e) { CH.order = "prophet"; }
      }
      CH.groups = SEARCH.groups;
      CH.filled = true;
      const first = CH.groups.length && CH.groups[0].books.length ? CH.groups[0].books[0].key : null;
      if (!CH.book) CH.nav.ready = setBook(first);
      if (CH.current) await showHadith(CH.current.id);
      else await showOverview();
    })();
  }
  return CH.refreshing;
}

function bookName(key) {
  for (const g of CH.groups) {
    const b = g.books.find((x) => x.key === key);
    if (b) return `    ${b.name} (${thousands(b.count)})`;
  }
  return "";
}

function setBook(key) {
  CH.book = key;
  $("c-book").querySelector(".lb").textContent = key ? bookName(key) : "";
  return CH.nav.setBook(key);
}

// the book list: the Sunni and Shia collections apart, each under its own heading (widgets.fill_book_combo)
function bookPopup() {
  closeMenus();
  const button = $("c-book");
  const r = button.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "menu combo-list book-list";
  el.style.minWidth = r.width + "px";
  let html = "";
  CH.groups.forEach((g, i) => {
    if (i) html += '<div class="sep"></div>';
    html += `<div class="mi head"><span class="lb">${esc(g.label)}</span></div>`;
    for (const b of g.books) {
      html += `<div class="mi${b.key === CH.book ? " on" : ""}" data-v="${esc(b.key)}"><span class="lb">${esc(bookName(b.key))}</span></div>`;
    }
  });
  el.innerHTML = html;
  el.onmousedown = (e) => e.preventDefault();
  el.onclick = (e) => {
    const row = e.target.closest(".mi[data-v]");
    if (!row) return;
    closeMenus();
    if (row.dataset.v !== CH.book) setBook(row.dataset.v);
  };
  el.onmouseover = (e) => {
    const row = e.target.closest(".mi[data-v]");
    if (!row) return;
    for (const x of el.querySelectorAll(".mi.on")) x.classList.remove("on");
    row.classList.add("on");
  };
  document.body.appendChild(el);
  // twenty at a time, the rest under a scroll bar (setMaxVisibleItems(20))
  const rows = el.querySelectorAll(".mi, .sep");
  if (rows.length > 20) {
    el.style.maxHeight = (rows[20].offsetTop - rows[0].offsetTop) + "px";
    el.style.overflowY = "auto";
  }
  placeMenu(el, { x: isRtl() ? r.right : r.left, y: r.bottom, top: r.top, flipUp: true, alignEnd: isRtl() });
  MENU.stack.push({ el, items: [], index: -1, item: null });
  const on = el.querySelector(".mi.on");
  if (on) on.scrollIntoView({ block: "nearest" });
}

async function chainRandom() {
  if (!CH.book) return;
  const n = await invoke("random_number", { book: CH.book });
  if (n) {
    CH.nav.field.value = n;
    chainGo();
  }
}

async function openFirst(book) {
  setBook(book);
  const rng = await invoke("book_numbers", { book });
  if (rng) {
    CH.nav.field.value = rng.first;
    chainGo();
  }
}

// a number to show (Enter, Show chain, a step): its hadith, or why there is none
async function chainGo() {
  const book = CH.book, number = CH.nav.number();
  if (!book || !number) return;
  const d = await invoke("hadith_by_number", { book, number });
  if (d.id) {
    await showHadith(d.id);
    return;
  }
  const body = $("c-body");
  const hint = d.sample.some((x) => x.includes(":"))
    ? " " + t("Its numbers are written like {sample} …", { sample: d.sample.join(", ") }) + " — " + t("volume:hadith.") : "";
  const span = d.range ? " " + t("Its numbers run from {first} to {last}.", { first: d.range.first, last: d.range.last }) : "";
  let html = `<div class="lead c-wrong">${esc(t("There is no hadith {number} in this book.{hint}", { number, hint }) + span)}</div>`;
  if (d.near) html += `<div class="sp8"></div><div><button class="quiet" id="c-near">${esc(t("Show {number} instead", { number: d.near }))}</button></div>`;
  body.innerHTML = html;
  if (d.near) $("c-near").onclick = () => { CH.nav.field.value = d.near; chainGo(); };
}

// ------------------------------------------------------------------ the overview

async function showOverview() {
  const body = $("c-body");
  $("c-home").disabled = true;
  await CH.nav.ready;
  $("c-nav").querySelector(".hn-prev").disabled = true;
  $("c-nav").querySelector(".hn-next").disabled = true;
  const d = await invoke("chains_overview");
  if (d.not_read) {
    body.innerHTML = `<div class="notice">${esc(t("Bringing the chains up to date after the new version (once)…"))}</div>`;
    return;
  }
  let html = `<div class="c-hero">${esc(t("Chains of transmission"))}</div><div class="sp6"></div>
    <div class="lead c-lead">${esc(t("Every chain below was read from the Arabic text: who narrated to whom, with which words, and whom it reaches. Each book is read along the road of its own tradition: a Sunni book's chain ends at the Prophet ﷺ and its narrators are identified in Ibn Hajar's Taqrib; a Shia book's chain is read the Shia way, ends at a Ma'sum and its narrators are identified in al-Najashi. Names are shown exactly as written. Where the wording could not be read with confidence, the chain is kept whole and not split, so nothing is guessed. Choose a book and a number, or open a chain from a search result."))}</div>
    <div class="sp18"></div>`;
  // every book's chains of one road in one sortable table, the two roads apart (SH1) — as the Python window (PERF4,
  // 2026-12-23: a card per book, 448 of them, was slow to draw and to lay out again)
  const roads = ["sunni", "shia"].filter((r) => d.books.some((b) => (b.tradition || "sunni") === r));
  if (!roads.includes(CH.road)) CH.road = roads[0] || "sunni";
  html += `<div class="bar c-ov-bar">`;
  if (roads.length > 1) {
    for (const [r, label] of [["sunni", "Sunni books"], ["shia", "Shia books"]]) {
      const n = d.books.filter((b) => (b.tradition || "sunni") === r).length;
      html += `<button class="seg${CH.road === r ? " on" : ""}" data-road="${r}">${esc(t(label))} · ${thousands(n)}</button>`;
    }
  }
  html += `<input type="search" id="c-find" placeholder="${esc(t("Find a book"))}"></div>
    <div class="c-ov-wrap">${statsTable(d.books.filter((b) => (b.tradition || "sunni") === CH.road), CH.road === "shia")}</div>`;
  body.innerHTML = html;
  body.scrollTop = 0;
  for (const btn of body.querySelectorAll(".c-ov-bar button[data-road]")) {
    btn.onclick = () => { CH.road = btn.dataset.road; CH.sort = null; showOverview(); };
  }
  const table = body.querySelector("table.c-ov");
  $("c-find").oninput = () => {
    const want = fold($("c-find").value.trim());
    for (const tr of table.tBodies[0].rows) tr.hidden = !!want && !fold(tr.dataset.name).includes(want);
  };
  for (const th of table.tHead.rows[0].cells) th.onclick = () => sortTable(table, th.cellIndex);
  table.tBodies[0].addEventListener("click", (e) => {
    const tr = e.target.closest("tr[data-key]");
    if (tr && e.button === 0) openFirst(tr.dataset.key);
  });
}

// a name folded for finding: no marks, no case, the hamzas and alifs as one (core.normalize's spirit)
function fold(text) {
  return String(text || "").normalize("NFKD").replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLocaleLowerCase();
}

function head(text) {
  // on two lines, broken at the space nearest the middle: the column as narrow as its numbers allow
  const words = text.split(" ");
  if (words.length < 2) return esc(text);
  let cut = 1, best = Infinity;
  for (let i = 1; i < words.length; i++) {
    const d = Math.abs(words.slice(0, i).join(" ").length - text.length / 2);
    if (d < best) { best = d; cut = i; }
  }
  return esc(words.slice(0, cut).join(" ")) + "<br>" + esc(words.slice(cut).join(" "));
}

function capital(text) {
  if (!text) return text;
  const first = (APP.ui_language === "tr" || APP.ui_language === "az") && text[0] === "i" ? "İ" : text[0].toLocaleUpperCase();
  return first + text.slice(1);
}

function statsTable(books, shia) {
  const tip = esc(t("Click to read the chains of this book, from its first hadith"));
  const heads = [t("Book"), capital(t("chains read")), capital(t("split into narrators")),
    capital(shia ? t("of those reach a Ma'sum") : t("of those reach the Prophet")), capital(t("narrators per chain")),
    capital(shia ? t("identified in al-Najashi") : t("identified in the Taqrib")), capital(t("kept whole"))];
  let html = `<table class="c-ov"><thead><tr>${heads.map((h, i) => `<th${i ? ' class="num"' : ""}>${i ? head(h) : esc(h)}</th>`).join("")}</tr></thead><tbody>`;
  books.forEach((b, row) => {
    const split = b.chains ? 100 * b.split / b.chains : 0;
    const marfu = b.split ? 100 * b.marfu / b.split : 0;
    const avg = b.split ? b.links / b.split : 0;
    const ident = b.known ? 100 * (b.known[1] || 0) / b.known[0] : null;
    const kept = b.problems.reduce((n, [, k]) => n + k, 0);
    const why = b.problems.map(([p, n]) => `${thousands(n)}  ${t(p)}`).join("\n");
    const cells = [[thousands(b.chains), b.chains], [fixed1(split) + "%", split], [fixed1(marfu) + "%", marfu],
      [fixed1(avg), avg], [ident === null ? "—" : fixed1(ident) + "%", ident === null ? -1 : ident],
      [kept ? thousands(kept) : "—", kept]];
    html += `<tr data-key="${esc(b.key)}" data-name="${esc(b.name)}" data-tip="${esc(b.name)}&#10;${tip}">
      <td class="c-ov-name" data-sort="${row}">${esc(b.name)}</td>${cells.map(([v, n], i) =>
        `<td class="num" data-sort="${n}"${i === 5 && why ? ` data-tip="${esc(why)}"` : ""}>${esc(v)}</td>`).join("")}</tr>`;
  });
  return html + "</tbody></table>";
}

// a click on a heading sorts by that column; a second click turns the order round
function sortTable(table, col) {
  const asc = !(CH.sort && CH.sort[0] === col && CH.sort[1]);
  CH.sort = [col, asc];
  const rows = [...table.tBodies[0].rows];
  rows.sort((a, b) => (Number(a.cells[col].dataset.sort) - Number(b.cells[col].dataset.sort)) * (asc ? 1 : -1));
  table.tBodies[0].append(...rows);
  for (const th of table.tHead.rows[0].cells) th.classList.toggle("sorted", th.cellIndex === col);
}

// ------------------------------------------------------------------ one hadith

// a hadith opened from elsewhere (main_window._open_chain): the page, and the place in Back and Forward
async function openChain(hid) {
  await place(["chain", hid], async () => {
    show("chains");
    await chainsRefresh();
    await showHadith(hid);
  });
}

// a hadith by its book and number, opened from elsewhere (a search result, a narrator's hadith, Books)
async function showChain(book, number) {
  const d = await invoke("hadith_by_number", { book, number: String(number) });
  if (d.id) await openChain(d.id);
}

async function showHadith(hid) {
  const d = await invoke("chain_page", { id: hid });
  if (!d) {
    CH.current = null;
    await showOverview();
    return;
  }
  const info = d.info;
  CH.current = info;
  $("c-home").disabled = false;
  if (info.book !== CH.book) {
    CH.book = info.book;
    $("c-book").querySelector(".lb").textContent = bookName(info.book);
    await CH.nav.setBook(info.book);
  }
  CH.nav.setNumber(info.number);
  CH.tradition = d.tradition;
  const P = d.problems;
  const chains = d.chains;
  const chain = chains[0] || null;

  let html = `<div class="c-head"><span class="c-title">${esc(info.book_name)}</span><span class="c-number">${esc(t("hadith {number}", { number: info.number }))}</span>`;
  if (d.tradition === "shia") {
    html += `<span class="tag-gold" data-tip="${esc(t("Road B: the teacher named without a term, al-Kulayni's groups, the chain ending at a Ma'sum; the narrators identified only in the Shia rijal works and judged in the Imami terms."))}">${esc(t("Shia — read the Shia way"))}</span>`;
  }
  html += "</div>";
  const drawn = chains.filter((c) => c.links.length || c.problem === P.direct);
  if (!drawn.length) {
    // nothing to draw: said plainly, never an empty page
    let why;
    if (!d.text) why = t("No Arabic text for this hadith, so no chain was read.");
    else if (chain && chain.problem === P.continued) why = t("This text goes on from the hadith before it and names no chain of its own; none is drawn for it. The text is below.");
    else if (chain && chain.problem === P.note) why = t("These are the compiler's own words, not a narration: there is no chain to draw. The text is below.");
    else if (chain && chain.problem && chain.problem !== P.no_term && chain.problem !== P.no_chain) why = t("No chain could be read from this hadith's text: {reason}. Its text is below.", { reason: t(chain.problem) });
    else why = t("This book gives the hadith without a chain (the compiler names only the Companion, or none); its text is below.");
    html += `<div class="lead c-lead">${esc(why)}</div>`;
  } else if (!chain || !chain.problem || chain.problem === P.borrowed) {
    html += `<div class="lead c-lead">${esc(verdictWords(chain, P))}</div>`;
  }
  const borrowed = drawn.filter((c) => c.problem === P.borrowed);
  if (borrowed.length && chain && chain.problem !== P.borrowed) {
    html += `<div class="lead c-lead">${esc(t("This road ends where its text says \"بهذا الإسناد\" (with the chain of the hadith before). The chain marked \"from the hadith before\" goes on as that hadith's chain does; it is not written here and is not counted in the statistics."))}</div>`;
  }
  html += '<div class="sp16"></div>';
  const own = drawn.filter((c) => c.problem !== P.borrowed);
  if (own.length > 1) {
    html += `<div class="c-count">${esc(n_("{n} chain", "{n} chains of this hadith: the compiler joined roads (tahwil, ح), a second road follows a link (\"وعن\", \"وحدثنا\") or two narrators stand at one link; each is drawn whole, the links they share included.", own.length, { n: own.length }))}</div><div class="sp8"></div>`;
  }
  drawn.forEach((c, i) => {
    if (drawn.length > 1) {
      html += `<div class="c-section">${esc(t("Chain {i}", { i: i + 1 }) + (c.problem === P.borrowed ? " — " + t("from the hadith before (بهذا الإسناد), not counted in the statistics") : ""))}</div>`;
    }
    html += drawChain(c, info, P);
    html += '<div class="sp14"></div>';
  });
  html += '<div class="sp4"></div>';
  if (d.text) html += textCard(d, chain, drawn, P);
  // ST7-L: where the chains of its narrations meet (when the takhrij is built and two chains are read)
  if (d.common_link && d.common_link.chains >= 2) html += '<div class="sp14"></div>' + commonLinkCard(d.common_link);
  // 0.8.8: the number of its roads (when al-Kattani names it, or the takhrij is built and a chain is read)
  if (d.turuq && (d.turuq.mutawatir || d.turuq.kind)) html += '<div class="sp14"></div>' + turuqCard(d.turuq);
  // 0.8.33: the strength of its roads on its isnad tree (strength_card.card), in full
  if (d.strength && d.strength.reaches) html += '<div class="sp14"></div>' + strengthCard(d.strength);
  const body = $("c-body");
  body.innerHTML = html;
  body.scrollTop = 0;
  const tree = $("c-tree");
  if (tree) tree.onclick = () => saveIsnadTree(tree);
  requestAnimationFrame(() => {
    squareBoxes(body, ".tag-gold");
    drawGutters(body);
  });
}

// what the page says first about the chain (isnad_page._verdict)
function verdictWords(chain, P) {
  if (!chain) return t("No Arabic text for this hadith, so no chain was read.");
  if (chain.problem === P.borrowed) {
    return t("This hadith names no chain of its own: the book says it is the chain of the hadith before it (\"وعنه\", \"وبهذا الإسناد\"). The chain drawn is taken from that hadith and is not counted in the statistics.");
  }
  if (chain.problem) return t("This chain was kept whole and not split: {reason}. The full wording is shown below.", { reason: t(chain.problem) });
  const n = chain.links.length;
  const known = chain.links.filter((l) => l.person).length;
  const looked = chain.links.some((l) => l.candidates !== null && l.candidates !== undefined);
  if (CH.tradition === "shia" && n) {
    let text;
    if (chain.end) text = n_("Read as a Shia chain: {n} link between the compiler and {end}.", "Read as a Shia chain: {n} links between the compiler and {end}.", n, { n, end: chain.end });
    else if (chain.raised) {
      text = n_("Read as a Shia chain: {n} link, then raised (رفعه) without the rest of its links — a gap (marfu' in the Imami usage): whom it reaches is not named.",
        "Read as a Shia chain: {n} links, then raised (رفعه) without the rest of its links — a gap (marfu' in the Imami usage): whom it reaches is not named.", n, { n });
    } else {
      text = n_("Read as a Shia chain: {n} link; it stops before a Ma'sum is named (maqtu', or the last link could not be read with confidence).",
        "Read as a Shia chain: {n} links; it stops before a Ma'sum is named (maqtu', or the last link could not be read with confidence).", n, { n });
    }
    if (looked) text += " " + t("{known} of them identified in the Shia rijal works (al-Najashi …).", { known });
    if (chain.jamian) text += " " + t("A second road joins it (\"jami'an\"); the first road is drawn.");
    return text;
  }
  if (chain.reaches_prophet) {
    let text = n_("{n} narrator between the compiler and the Prophet, as read from the text.", "{n} narrators between the compiler and the Prophet, as read from the text.", n, { n });
    if (looked) text += " " + t("{known} of them identified in Ibn Hajar's Taqrib al-Tahdhib.", { known });
    return text;
  }
  return t("The chain as read stops before the Prophet: the report may be from a Companion or a later narrator, or the last link could not be read with confidence.");
}

function meetingWords(m, links, i) {
  const before = i ? links[i - 1].short : "";
  const here = links[i].short;
  if (m.said) {
    return t("The tahwil (ح): this road joins the others here — the text says they all narrate from {here} (“كلهم عن …”), and {before} is found narrating from him in {n} other hadith.",
      { here, before, n: m.attested });
  }
  return t("The tahwil (ح): the text does not say where this road joins the others; it goes on here because {before} is found narrating from {here} in {n} other hadith of these books, in chains read whole.",
    { before, here, n: m.attested });
}

// one chain from the compiler's book to whom it reaches, node by node (isnad_page._draw_chain)
// who passed it on to whom, by the word of the chain (2026-12-16): سمعت heard, حدثنا narrated, أخبرنا informed, عن from
const CH_TELLS = {
  "sami'tu": "{a} said it, {b} heard it", "sami'a": "{a} said it, {b} heard it",
  haddathana: "{a} narrated it, {b} took it", haddathani: "{a} narrated it, {b} took it",
  akhbarana: "{a} informed, {b} took it", akhbarani: "{a} informed, {b} took it",
  "anba'ana": "{a} informed, {b} took it", "anba'ani": "{a} informed, {b} took it",
  "qara'tu 'ala": "{b} read it out, {a} listened", "quri'a 'ala": "{b} read it out, {a} listened",
  kataba: "{a} wrote it, {b} took it",
};
function chainTell(term, giver, taker) {
  if (!giver || !taker) return "";
  return t(CH_TELLS[term] || "{b} passed it on from {a}", { a: giver, b: taker });
}

// the chain between the compiler's book and whom it reaches: the Prophet ﷺ at the top by default (2026-12-16: "Senette
// Peygamber sav her zaman yukarıda olsun (default)"), or the book (view.chain_order); the word of each road at the top
// of the node below it, with who gave the hadith to whom
function drawChain(chain, info, P) {
  if (!chain || !(chain.links.length || chain.problem === P.direct)) return "";
  const up = (CH.order || "prophet") === "prophet";
  const steps = [{ node: { title: info.book_name, subtitle: t("The compiler's book, where the chain begins"), latin: true,
    click: `book:${info.id}`, clickTip: t("Click to read this hadith in its book, among the hadith of its chapter") }, book: true }];
  const links = chain.links;
  if (!links.length) {
    // the words of the Prophet ﷺ or the Ma'sum with no narrator between
    steps.push({ node: { title: "…", subtitle: t("The compiler gives no narrators between himself and whom the words are from") } });
  }
  const m = chain.meeting;
  const said = (l) => (document.documentElement.dir === "rtl" ? l.short : (l.name ? l.name.charAt(0).toUpperCase() + l.name.slice(1) : l.short));
  links.forEach((l, i) => {
    if (m && l.position === m.first_position) steps.push({ caption: "⤷ " + meetingWords(m, links, i) });
    let click = null;
    if (!l.person && !l.note && l.candidates) click = `find:${l.short}`;
    steps.push({ link: i, node: { title: l.short, fullName: l.raw, person: l.person, candidates: l.candidates, note: l.note,
      confidence: l.confidence, click, clickTip: t("Click to look for this name among the narrators"), readingText: l.name,
      reading: l.reading, spelled: l.spelled } });
  });
  if (chain.reaches_prophet || chain.ends_with) {
    const key = chain.ends_with || "prophet";
    const node = endNode(key);
    steps.push({ node: { title: endChip(chain), subtitle: key === "prophet" ? t("The Messenger of God") : chain.end, prophet: true,
      click: node ? `tree:${node}` : null,
      clickTip: key === "prophet" ? t("Click to read his life ﷺ and his place in the family of the Prophet ﷺ") : t("Click to read his life and his place in the family of the Prophet ﷺ") } });
  } else if (chain.raised) {
    steps.push({ node: { title: "رفعه", subtitle: t("Raised (marfu'): the rest of the chain is left out — whom it reaches is not named") } });
  } else if (chain.problem && chain.problem !== P.borrowed) {
    steps.push({ node: { title: "…", subtitle: t("The chain is read as far as here; the rest is in the text. ({reason})", { reason: t(chain.problem) }) } });
  }
  let order = steps;
  if (up) {
    // from the top down, each caption still before its node
    const groups = [];
    let caps = [];
    for (const s of steps) { if (s.caption) caps.push(s); else { groups.push([...caps, s]); caps = []; } }
    order = groups.reverse().flat();
  }
  const count = order.filter((s) => s.node).length;
  let k = -1, html = "";
  for (const s of order) {
    if (s.caption) { html += `<div class="caption c-meet">${esc(s.caption)}</div>`; continue; }
    k++;
    const o = Object.assign({}, s.node, { first: k === 0, last: k === count - 1 });
    let road = null, tell = "";
    if (!up && s.link !== undefined) {
      road = links[s.link];
      if (s.link) tell = chainTell(road.transmission, said(road), said(links[s.link - 1]));
    } else if (up) {
      const above = s.link !== undefined ? s.link + 1 : (s.book ? 0 : null);
      if (above !== null && above < links.length) {
        road = links[above];
        if (s.link !== undefined) tell = chainTell(road.transmission, said(road), said(links[s.link]));
      }
    }
    if (road) o.term = road;
    if (tell) {
      o.tell = (up ? "↓ " : "↑ ") + tell;
      // how often the two meet in the chains of the books (hadith_panes.draw_chain; isnady-mobile)
      const pair = s.link === undefined ? 0 : up ? links[s.link].pair : (s.link ? links[s.link - 1].pair : 0);
      if (pair) o.tell += "  ·  " + t("Met in {n} chains", { n: Number(pair).toLocaleString(numLocale()) });
    }
    html += chainNode(o);
  }
  return html;
}

// the short Arabic name of whom a chain reaches: the Prophet ﷺ, or on road B one of the Imams (chain_widgets.end_chip)
function endChip(chain) {
  const key = chain.ends_with || "prophet";
  if (key === "prophet") return "النبي ﷺ";
  return (WIN.masum_ar || {})[key] || "الإمام عليه السلام";
}

function endNode(key) {
  const node = key === "prophet" ? "muhammad" : key;
  return (WIN.quraysh || []).includes(node) ? node : null;
}

// how a narrator of a chain was identified, from the matcher's confidence
function identifiedHow(c) {
  if (c === null || c === undefined) return "";
  if (c >= 1.0) return t("Identified by his name as the rijal work gives it.");
  if (c >= 0.8) return t("Identified by the rijal work's words and the chain around him: the book's mark, the generations, his patron, his father's name in his son's entry, the compiler's own teacher.");
  if (c >= 0.7) return t("isnady's guess, by its own rules: a list of who narrates from whom, a name isnady knows him by, a name found inside an entry, or a father weighed from his son's nasab — not the rijal work's words (Tools → Narrator Guesses).");
  if (c >= 0.6) return t("isnady's guess: the narrators around him — this teacher and student are seen with him in the chains that name him in full (Tools → Narrator Guesses).");
  return t("isnady's guess: the famous narrator of this name — nothing else decided between those who bear it (Tools → Narrator Guesses).");
}

// a narrator isnady's own inference decided, not the rijal works' words (chain_widgets.is_guess)
function isGuess(c) {
  return c !== null && c !== undefined && c < 0.8;
}


function shorten(text, limit) {
  const chars = Array.from(text || "");
  if (chars.length <= limit) return text;
  const cut = chars.slice(0, limit).join("");
  const at = cut.lastIndexOf(" ");
  return (at >= 0 ? cut.slice(0, at) : cut) + " …";
}

function nodeCritic(v) {
  if (v.shia) return t(v.critic_name || "al-Najashi");
  return (v.critic_name || "").includes("حجر") || !v.critic_name ? t("Ibn Hajar") : v.critic_name;
}

// one step of the vertical chain: the term that links it to the previous step, then the name (ChainNode)
function chainNode(o) {
  const ar = scriptOf("arabic");
  const scale = `var(--scale)`;
  let card = "";
  if (o.term) {
    const l = o.term;
    card += `<div class="c-term" dir="auto" data-tip="${esc(`${l.term_ar}: ${l.term_meaning}\n${l.term_why}`)}"><span class="c-term-ar">${esc(l.term_ar)}</span>&nbsp;&nbsp;${esc(l.term_meaning)}</div>`;
  }
  if (o.tell) card += `<div class="c-tell" dir="auto">${esc(o.tell)}</div>`;
  const nameTip = o.fullName && o.fullName !== o.title ? ` data-tip="${esc(o.fullName)}"` : "";
  let name;
  if (o.latin) name = `<div class="c-name latin"${nameTip}>${esc(o.title)}</div>`;
  else {
    name = `<div class="c-name" dir="rtl"${nameTip} style="font-family:${esc(ar.family)};font-size:calc(${(ar.size * 0.9).toFixed(2)}pt * ${scale});color:${esc(ar.color)}${o.prophet ? ";font-weight:700" : ""}">${esc(o.title)}</div>`;
  }
  let reading = null;
  if (!o.latin && !o.prophet && !isRtl()) {
    let text = o.reading || "";
    if (o.readingText) text = o.readingText.charAt(0).toUpperCase() + o.readingText.slice(1);
    if (text) {
      const tip = t("The name as it is written in the chain, in Latin letters.") + (o.spelled ? "\n" + t("≈ a word not in isnady's list of names was spelled letter by letter: its short vowels are a guess.") : "");
      reading = `<div class="c-reading" data-tip="${esc(tip)}">${esc(text)}${o.spelled ? ' <span class="muted">≈</span>' : ""}</div>`;
    }
  }
  card += reading ? `<div class="c-line">${reading}${name}</div>` : name;
  if (o.subtitle) card += `<div class="caption c-sub">${esc(o.subtitle)}</div>`;
  const p = o.person;
  let click = o.click, clickTip = o.clickTip;
  if (p) {
    const how = identifiedHow(o.confidence);
    const tip = p.name_ar + (p.other_names.length ? "\n" + p.other_names.join("، ") : "") + (how ? `\n\n${how}` : "") + t("\n\nClick to open this narrator.");
    card += `<div class="c-who" dir="rtl" data-tip="${esc(tip)}" style="font-family:${esc(ar.family)};font-size:calc(${(ar.size * 0.62).toFixed(2)}pt * ${scale})">${isGuess(o.confidence) ? "≟ " + esc(t("isnady's guess")) + " · " : ""}${esc(shorten(p.display_name, 90))}</div>`;
    const readingName = p.reading || p.latin;
    if (readingName) {
      card += `<div class="c-facts"${p.how ? ` data-tip="${esc(t("known by {how}", { how: p.how }))}"` : ""}><b>${esc(readingName)}</b>${p.full_reading && p.full_reading !== readingName ? ` &nbsp;·&nbsp; ${esc(p.full_reading)}` : ""}</div>`;
    }
    const v = p.verdict;
    if (v) {
      let rank;
      if (v.shia) {
        rank = v.rank ? `&nbsp;&nbsp;<span style="color:${rankColor(SHIA_COLOR[v.rank])}">●</span> ${esc(v.label)}` : "&nbsp;&nbsp;<i>" + esc(t("no judgment in these words")) + "</i>";
        if (v.madhhab) rank += ` · ${esc(v.madhhab)}`;
      } else {
        rank = v.rank ? `&nbsp;&nbsp;<span style="color:${rankColor(v.rank)}">●</span> ` + esc(t("rank {rank} of 12", { rank: v.rank })) + `: ${esc(v.label)}` : "";
      }
      const mark = isRtl() ? "‏" : "‎";
      card += `<div class="c-verdict" data-tip="${esc(`${v.critic_name}, ${v.work || "None"}:\n${v.phrase}`)}">${esc(nodeCritic(v))}: <span style="font-family:${esc(ar.family)};font-size:calc(${(ar.size * 0.68).toFixed(2)}pt * ${scale})">${esc(shorten(v.phrase, 70))}</span>${mark}${rank}</div>`;
    }
    const facts = [];
    if (p.tabaqa) facts.push(t("tabaqa {tabaqa}", { tabaqa: p.tabaqa }) + `: ${p.tabaqa_label}`);
    if (p.death) facts.push(t("died {year} AH", { year: p.death }));
    else if (p.death_note) facts.push(p.death_note);
    if (facts.length) card += `<div class="c-facts" dir="auto">${esc(facts.join(" · "))}</div>`;
    click = `narrator:${p.id}`;
    clickTip = t("Click to open this narrator.");
  } else if (o.note && !o.prophet) {
    card += `<div class="c-unknown">${esc(o.note)}</div>`;
  } else if (o.candidates !== null && o.candidates !== undefined && !o.prophet && !o.latin) {
    card += `<div class="c-unknown">${esc(o.candidates ? t("Not identified yet: {n} narrators in the rijal work could have this name", { n: o.candidates })
      : t("Not identified: no narrator of this name in the rijal work"))}</div>`;
  }
  const cls = "c-node" + (o.prophet ? " prophet" : "") + (click ? " click" : "");
  return `<div class="c-row${o.first ? " first" : ""}${o.last ? " last" : ""}${o.prophet ? " prophet" : ""}"><canvas class="c-gutter"></canvas>
    <div class="c-holder"><div class="${cls}"${click ? ` data-go="${esc(click)}" data-tip="${esc(clickTip)}"` : ""}>${card}</div></div></div>`;
}

// the timeline gutter: a line through the column and a dot for each node (chain_widgets._Gutter)
function drawGutters(root) {
  const css = getComputedStyle(document.documentElement);
  const color = (v) => css.getPropertyValue(v).trim();
  for (const row of root.querySelectorAll(".c-row")) {
    const c = row.querySelector(".c-gutter");
    const h = row.offsetHeight;
    const dpr = window.devicePixelRatio || 1;
    c.width = 34 * dpr;
    c.height = h * dpr;
    c.style.height = h + "px";
    const g = c.getContext("2d");
    g.scale(dpr, dpr);
    const x = 17, dotY = 26;
    const prophet = row.classList.contains("prophet");
    g.lineWidth = 2;
    g.strokeStyle = color("--border");
    g.beginPath();
    if (!row.classList.contains("first")) { g.moveTo(x, 0); g.lineTo(x, dotY); }
    if (!row.classList.contains("last")) { g.moveTo(x, dotY); g.lineTo(x, h); }
    g.stroke();
    const radius = prophet ? 8 : 6;
    g.beginPath();
    g.arc(x, dotY, radius, 0, 2 * Math.PI);
    g.fillStyle = color(prophet ? "--gold" : "--surface");
    g.fill();
    g.strokeStyle = color(prophet ? "--gold" : "--lapis");
    g.stroke();
  }
}

// the Arabic text with the chain in lighter ink, and the chain in words under it (isnad_page._text_card)
// the common link (madar) of a hadith's narrations, the strand above him and the partial common links
// (isnad_page._common_link_card)
function commonLinkCard(f) {
  let html = `<div class="c-card"><div class="c-card-title">${esc(t("Where the chains of its narrations meet"))}</div>
    <div class="lead">${esc(t("{n} narrations of the same text (takhrij), {chains} of them with a chain read and identified at its top: {books}.", { n: f.narrations.length, chains: f.chains, books: f.narrations.map((x) => x.book_name + " " + x.number).join("; ") }))}</div>`;
  const cl = f.common_link;
  if (cl) {
    html += `<div class="lead">${t("<b>Common link (madar):</b> {name} — every chain passes through him, and below him they part ({students} students).", { name: esc(cl.name), students: cl.students })}</div>`;
    if (f.strand.length) html += `<div class="caption">${esc(t("Above him the chains are one strand: {names}.", { names: f.strand.map((x) => x.name).join(" → ") }))}</div>`;
  } else {
    html += `<div class="lead">${esc(t("No common link: no narrator through whom every chain passes and below whom they part."))}</div>`;
  }
  if (f.partial.length) {
    html += `<div class="caption">${esc(t("Partial common links: {names}.", { names: f.partial.map((x) => t("{name} ({chains} chains, {students} students)", { name: x.name, chains: x.chains, students: x.students })).join("; ") }))}</div>`;
  }
  html += `<div class="caption">${esc(t("Counted from the chains as they are read and identified here (a chain counts above its first unidentified narrator); no judgment on the hadith is drawn from it."))}</div>`;
  // 0.8.9: the same chains as one tree from the top, kept as a picture (isnad_page._save_tree, iy isnad-tree)
  const first = f.narrations[0];
  if (first) {
    html += `<div class="row"><button class="quiet" id="c-tree" data-hadith="${first.hadith_id}" data-title="${esc(first.book + " " + first.number)}"
      data-tip="${esc(t("Every narration's chain as one tree from the top, the Prophet ﷺ and the Companion down to the book and its number, where they part and where they meet"))}">${esc(t("Save the isnad tree (SVG)…"))}</button></div>`;
  }
  return html + "</div>";
}

// the isnad tree as an SVG file (isnad_page._save_tree)
async function saveIsnadTree(btn) {
  const title = btn.dataset.title;
  const safe = title.replace(/[^\p{L}\p{N}]/gu, "-");
  const home = await invoke("stats_home");
  const sep = home.includes("\\") ? "\\" : "/";
  const [path] = await choosePath("save", t("Save the isnad tree (SVG)…"), home + sep + `isnad-tree-${safe}.svg`, [["SVG", ["svg"]]]);
  if (!path) return;
  try {
    await invoke("isnad_tree_save", { hadithId: Number(btn.dataset.hadith), title, path });
  } catch (e) {
    infoDialog(t("Save the isnad tree (SVG)…"), `<p>${esc(String(e))}</p>`);
  }
}

// ------------------------------------------------------------------ the strength of its roads (strength_card)
// the colour of each step of strength.level (3 sure … 0 very weak), as the rank colours of the chains
const ST_COLORS = { light: { 3: "#2E7D4F", 2: "#1D4777", 1: "#B4552D", 0: "#A33A3A" },
  dark: { 3: "#6FC08F", 2: "#7FAEE0", 1: "#E08A64", 0: "#E07A7A" } };
const ST_WORDS = [[90, "Strong"], [75, "Good"], [50, "Weak"], [0, "Very weak"]];
function stColor(level) { return ST_COLORS[DARK ? "dark" : "light"][level]; }
function stLevel(r) { return r >= 0.90 ? 3 : r >= 0.75 ? 2 : r >= 0.40 ? 1 : 0; }
function stWordLevel(p) { return p >= 90 ? 3 : p >= 75 ? 2 : p >= 50 ? 1 : 0; }

function stGauge(s) {
  const W = 1000, x = (v) => 4 + (W - 8) * v / 100;
  let g = `<svg class="st-gauge" viewBox="0 0 ${W} 44" preserveAspectRatio="none" role="img" aria-label="${esc(s.percent + "%")}">`;
  for (const [a, b, lv] of [[0, 50, 0], [50, 75, 1], [75, 90, 2], [90, 100, 3]])
    g += `<rect x="${x(a)}" y="6" width="${x(b) - x(a)}" height="12" fill="${stColor(lv)}" opacity="0.24"/>`;
  g += `<rect x="${x(s.low)}" y="4" width="${Math.max(3, x(s.high) - x(s.low))}" height="16" rx="4" fill="${stColor(stWordLevel(s.percent))}"/>`;
  const m = Math.min(Math.max(x(s.percent), 9), W - 9);
  g += `<circle cx="${m}" cy="12" r="7" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.5"/>`;
  for (const v of [0, 50, 75, 90, 100]) {
    const anchor = v === 0 ? "start" : v === 100 ? "end" : "middle";
    g += `<text x="${x(v)}" y="38" text-anchor="${anchor}" class="st-tick">${v}%</text>`;
  }
  return g + "</svg>";
}

function stTree(s) {
  const W = 170, H = 74, PAD = 24, BW = 152, BH = 46;
  const nodes = {};
  for (const n of s.nodes) nodes[n.id] = n;
  const right = Math.max(...s.nodes.map((n) => n.x)) + W / 2 + PAD;
  const depth = Math.max(...s.nodes.map((n) => n.depth)) + 1;
  const width = Math.max(right, 320), height = 2 * PAD + depth * H;
  const box = (n) => ({ x: n.x - BW / 2, y: PAD + n.depth * H, w: BW, h: BH });
  let g = `<svg class="st-tree" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`;
  for (const n of s.nodes) {
    const p = nodes[n.parent];
    if (!p) continue;
    const a = box(p), b = box(n), mid = (a.y + a.h + b.y) / 2;
    g += `<path d="M${p.x} ${a.y + a.h} C${p.x} ${mid} ${n.x} ${mid} ${n.x} ${b.y}" fill="none" stroke="var(--border)" stroke-width="1.6"/>`;
  }
  const clip = (text, n) => (text.length > n ? text.slice(0, n - 1) + "…" : text);
  for (const n of s.nodes) {
    const b = box(n);
    const name = n.kind === "prophet" && APP.ui_language !== "ar" ? t("the Prophet ﷺ") : (s.names[n.id] || n.label);
    let fill, edge, dash = "";
    if (n.kind === "prophet") { fill = "var(--gilt)"; edge = "var(--gold)"; }
    else if (n.kind === "book") { fill = "var(--lapis-soft)"; edge = n.cut ? stColor(0) : "var(--lapis)"; if (n.cut) dash = ' stroke-dasharray="5 4"'; }
    else if (!n.known) { fill = "var(--surface)"; edge = "var(--muted)"; dash = ' stroke-dasharray="5 4"'; }
    else { edge = stColor(stLevel(n.r)); fill = edge; }
    const opacity = n.kind === "narrator" && n.known ? ' fill-opacity="0.16"' : "";
    g += `<g><title>${esc(name)}</title><rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10" fill="${fill}"${opacity} stroke="${edge}" stroke-width="1.8"${dash}/>`;
    const two = n.kind === "narrator" || n.kind === "unread" || n.cut;
    g += `<text x="${n.x}" y="${b.y + (two ? 19 : 28)}" text-anchor="middle" class="st-name">${esc(clip(name, 22))}</text>`;
    if (n.kind === "narrator" || n.kind === "unread") {
      const note = n.percent + "%" + (n.known ? "" : " · " + t(n.kind === "unread" ? "not identified" : "no verdict of his own"));
      g += `<text x="${n.x}" y="${b.y + 36}" text-anchor="middle" class="st-note" fill="${n.known ? edge : "var(--muted)"}">${esc(clip(note, 30))}</text>`;
    } else if (n.cut) {
      g += `<text x="${n.x}" y="${b.y + 36}" text-anchor="middle" class="st-note" fill="${stColor(0)}">${esc(t("chain cut short"))}</text>`;
    }
    g += "</g>";
  }
  return g + "</svg>";
}

function stTornado(s) {
  const rows = s.decisive, ROW = 26, W = 1000, left = 280, right = W - 110;
  const x = (v) => left + (right - left) * v / 100;
  const H = rows.length * ROW + 24;
  let g = `<svg class="st-tornado" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMinYMin meet">`;
  g += `<line x1="${x(s.percent)}" y1="0" x2="${x(s.percent)}" y2="${rows.length * ROW}" stroke="var(--border)" stroke-dasharray="4 4"/>`;
  rows.forEach((d, i) => {
    const y = i * ROW, name = s.names[d.knot] || "";
    g += `<text x="${left - 12}" y="${y + 17}" text-anchor="end" class="st-name">${esc(name.length > 32 ? name.slice(0, 31) + "…" : name)}</text>`;
    g += `<rect x="${x(d.low)}" y="${y + 7}" width="${Math.max(3, x(d.high) - x(d.low))}" height="${ROW - 14}" rx="4" fill="${stColor(stWordLevel(d.low))}"/>`;
    g += `<text x="${right + 10}" y="${y + 17}" class="st-tick">${d.low}–${d.high}%</text>`;
  });
  for (const v of [0, 50, 100]) g += `<text x="${x(v)}" y="${rows.length * ROW + 18}" text-anchor="middle" class="st-tick">${v}%</text>`;
  return g + "</svg>";
}

// (not stTable: stats.js has a function of that name, loaded after this file, and it took this one's place — the
// strength card of 0.8.33 failed on it)
function stRankTable(rows) {
  const pc = (v) => (Math.round(v * 1000) / 10) + "%";
  let h = `<table class="st-table"><tr><th>${esc(t("Rank"))}</th><th>${esc(t("Reliability"))}</th><th>${esc(t("Range"))}</th></tr>`;
  for (const [rank, r, lo, hi] of rows) h += `<tr><td>${rank}</td><td>${pc(r)}</td><td>${(Math.round(lo * 1000) / 10)}–${pc(hi)}</td></tr>`;
  return h + "</table>";
}

function strengthCard(s) {
  const word = (ST_WORDS.find(([limit]) => s.percent >= limit) || ST_WORDS[3])[1];
  let html = `<div class="c-card st-card"><div class="c-card-title">${esc(t("The strength of its roads"))}</div>`;
  html += `<div class="caption">${esc(t("A model of the chains, not a verdict on the hadith: how likely the words reached the books from the Prophet ﷺ through at least one road."))}</div>`;
  html += `<div class="st-head"><div class="st-big" style="color:${stColor(stWordLevel(s.percent))}">${s.percent}%</div><div><div class="st-word">${esc(t(word))}</div>`;
  html += `<div class="caption">${esc(t("range {low}%–{high}%", { low: s.low, high: s.high }) + (s.uncertain ? " · " + t("uncertain") : ""))}</div></div></div>`;
  html += stGauge(s);
  if (s.unknown) html += `<div class="lead">${esc(t("{n} narrators without a verdict of their own are counted as the narrators of their book.", { n: s.unknown }))}</div>`;
  if (s.trunk.length && s.ceiling < 100 && s.roads.length > 1)
    html += `<div class="lead">${esc(t("The trunk up to the common link, {name}: no number of roads makes it stronger than {p}%.", { name: s.names[s.trunk[s.trunk.length - 1]] || "", p: s.ceiling }))}</div>`;
  html += `<div class="st-tree-box">${stTree(s)}</div>`;
  html += `<div class="st-legend">`;
  for (const lv of [3, 2, 1, 0]) html += `<span><b style="color:${stColor(lv)}">●</b> ${esc(t(ST_WORDS[3 - lv][1]))}</span>`;
  html += `<span><b style="color:var(--muted)">◌</b> ${esc(t("no verdict of his own"))}</span></div>`;
  html += `<div class="c-section">${esc(t("Roads"))}</div>`;
  const byId = {};
  for (const n of s.nodes) byId[n.id] = n;
  for (const r of s.roads) {
    let line = `${esc(r.book)}: <b>${r.percent}%</b>`;
    if (r.weakest !== null && r.weakest !== undefined && !r.cut)
      line += " — " + esc(t("weakest: {name} ({p}%)", { name: s.names[r.weakest] || "", p: byId[r.weakest].percent }));
    if (r.cut) line += " — " + esc(t("chain cut short: the narrators dropped count as one unknown man"));
    html += `<div class="st-road">${line}</div>`;
  }
  if (s.decisive.length) {
    html += `<div class="c-section">${esc(t("Decisive narrators"))}</div>`;
    html += `<div class="caption">${esc(t("The result with each at the foot and at the top of his range: where knowing him better would change it."))}</div>`;
    html += stTornado(s);
  }
  for (const [key, p] of Object.entries(s.priors))
    html += `<div class="caption">${esc(t("{book}: its identified narrators {r}% ({low}%–{high}%), {links} links", { book: s.books[key] || key, r: p.r, low: p.low, high: p.high, links: p.links }))}</div>`;
  html += `<details class="st-method"><summary>${esc(t("How it is computed"))}</summary>`;
  html += `<p>${esc(t("Each narrator has a reliability: the chance that he passed this narration on as he heard it, with a range of how sure that is, from his critic's rank (the table: an assumption, written out). A narrator without a verdict of his own stands as the identified narrators of his book (empirical Bayes). On the tree the words reach the books through a narrator when he passed them on and at least one road below him carries them on; the errors of different narrators are taken as independent, as every count of roads takes them. All narrators at the low end of their range give the lowest result, all at the high end the highest: the exact bounds, the same every time. No number of roads makes the hadith stronger than the trunk all its roads share, and a road is as strong as its weakest narrator. A model of the chains: the grades of the scholars, the matn and its defects ('illa, shudhudh) are not in it."))}</p>`;
  html += `<p><b>${esc(t("Ibn Hajar's rank"))}</b></p>${stRankTable(s.ranks)}<p><b>${esc(t("Shia"))}</b></p>${stRankTable(s.ranks_shia)}</details>`;
  return html + "</div>";
}

// gharib, aziz or mashhur by the count of the roads; mutawatir where al-Kattani says (isnad_page._turuq_card)
function turuqCard(r) {
  let html = `<div class="c-card"><div class="c-card-title">${esc(t("The number of its roads"))}</div>`;
  const m = r.mutawatir;
  if (m) {
    html += `<div class="lead">${t("<b>Mutawatir</b> — al-Kattani counts it so in his Nazm al-mutanathir (no. {n}, {chapter}).", { n: m.n, chapter: esc(m.chapter) })}</div>`;
    html += `<div class="caption rtl" dir="rtl" style="${esc(scriptStyle("arabic"))};font-size:0.8em">${esc(m.said)}</div>`;
  }
  if (r.kind) {
    const words = {
      gharib: "<b>Gharib</b> (غريب): one narrator alone at some place of the chain.",
      aziz: "<b>Aziz</b> (عزيز): never fewer than two narrators at any place of the chain.",
      mashhur: "<b>Mashhur</b> (مشهور): more than two narrators at every place of the chain.",
    };
    html += `<div class="lead">${t(words[r.kind])}</div>`;
    html += `<div class="caption">${esc(t("Narrators at each place of the chain, from the top: {counts}.", { counts: r.places.map((p) => p.place + ": " + p.count).join(", ") }))}</div>`;
    if (r.alone) html += `<div class="caption">${esc(t("Alone at place {place}: {name}.", { place: r.alone.place, name: r.alone.name }))}</div>`;
    html += `<div class="caption">${esc(t("Counted over {n} narrations of the same text and their {chains} chains read at their top, in the imported books and with the identified narrators only (Ibn Hajar's division; tawatur is not a number, it is said only where a scholar said it).", { n: r.narrations, chains: r.chains }))}</div>`;
  }
  return html + "</div>";
}

function textCard(d, chain, drawn, P) {
  const splitKnown = !!(chain && chain.links.length && !chain.problem);
  let isnadPart = "", matn = d.text;
  if (splitKnown && chain.raw) {
    const at = d.text.indexOf(chain.raw);
    if (at >= 0) {
      isnadPart = d.text.slice(0, at + chain.raw.length);
      matn = d.text.slice(at + chain.raw.length);
    }
  }
  const s = scriptOf("arabic");
  let html = `<div class="c-card c-text"><div class="caption">${esc(splitKnown ? t("The chain in lighter ink, the text of the hadith (matn) in full ink") : t("The full wording as written; the chain was not separated from the text"))}</div>
    <div class="tb rtl c-arabic" dir="rtl" style="${esc(scriptStyle("arabic"))}"><span style="color:var(--muted)">${esc(isnadPart)}</span><span style="color:${esc(s.color)}">${esc(matn)}</span></div>`;
  const roads = drawn.filter((c) => !c.problem || c.links.length).length;
  for (const w of d.words) {
    const name = { tr: "Turkish", en: "English" }[w.code];
    w.roads.forEach((words, i) => {
      if (!words) return;
      const head = t(name) + (roads > 1 ? " — " + t("Chain {i}", { i: i + 1 }) : "");
      html += `<div class="c-words" data-tip="${esc(t("The chain as the Arabic says it, link by link: each name read from the chain's own wording, with the term that brings it"))}"><b>${esc(head)}:</b> ${esc(words)}</div>`;
    });
  }
  return html + "</div>";
}

// ------------------------------------------------------------------ the page's clicks

function chainsClick(e) {
  if (e.button !== 0) return;
  const go = e.target.closest("[data-go]");
  if (!go || String(window.getSelection() || "")) return;
  const [kind, ...rest] = go.dataset.go.split(":");
  const v = rest.join(":");
  if (kind === "narrator") openNarratorFromChain(Number(v));
  else if (kind === "book") openInBookPlace(Number(v));
  else if (kind === "find") findNarrator(v);
  else if (kind === "tree") openTree("quraysh", v);
}

async function openNarratorFromChain(id) {
  await place(["narrator", id], async () => {
    NARR.id = id;
    show("narrators");
    await selectNarrator(id);
  });
}

async function openInBookPlace(hid) {
  await place(["in_book", hid], () => openInBook(hid));
}

// ------------------------------------------------------------------ From the contents… (ChapterPicker)

async function fromContents() {
  const book = CH.book;
  if (!book) return;
  const d = await invoke("contents_tree", { book, hadith: CH.current && CH.current.book === book ? CH.current.id : null });
  const back = document.createElement("div");
  back.className = "dialog-back";
  back.innerHTML = `<div class="dialog picker-dialog" role="dialog">
      <div class="pd-title">${esc(t("Choose from the contents") + (d ? ` — ${d.title}` : ""))}</div>
      <div class="pd-lead">${esc(t("Choose a chapter, then a hadith of it: the start of its text and how many narrators its chain was read into are shown beside its number."))}</div>
      <div class="pd-split"><div class="pd-tree" tabindex="0"></div>
        <div class="pd-right"><div class="caption pd-where"></div>
          <div class="pd-find"><input type="search" placeholder="${esc(t("Look for a word in this chapter"))}" autocomplete="off" spellcheck="false"></div>
          <div class="pd-list" tabindex="0"></div></div></div>
      <div class="pd-buttons"><button class="primary pd-show">${esc(t("Show chain"))}</button><button class="pd-cancel"><span class="x">✘</span>${esc(t("Cancel"))}</button></div>
    </div>`;
  document.body.appendChild(back);
  const q = (c) => back.querySelector(c);
  const close = () => back.remove();
  const tree = q(".pd-tree"), list = q(".pd-list"), find = q(".pd-find input");
  const arabic = /[؀-ۿ]/;
  const ar = scriptOf("arabic");
  let first = null, chosen = null;
  const add = (nodes, depth) => nodes.map((c) => {
    const label = c.label + (c.leaves ? `   (${c.leaves})` : "");
    const style = arabic.test(c.label) ? ` style="font-family:${esc(ar.family)};font-size:calc(${(ar.size * 0.62).toFixed(2)}pt * var(--scale))"` : "";
    const id = c.leaves ? c.id : "";
    if (c.leaves && first === null) first = c.id;
    if (d.here && c.id === d.here) chosen = c.id;
    const kids = c.children.length ? `<div class="pd-kids">${add(c.children, depth + 1)}</div>` : "";
    return `<div class="pd-node"><div class="pd-item" data-id="${id}" data-node="${c.id}" style="padding-inline-start:${depth * 20 + 25}px">${c.children.length ? '<span class="pd-arrow"></span>' : ""}<span${style}>${esc(label)}</span></div>${kids}</div>`;
  }).join("");
  if (d) tree.innerHTML = add(d.tree, 0);
  let current = null;
  const fill = async (item) => {
    for (const x of tree.querySelectorAll(".pd-item.on")) x.classList.remove("on");
    item.classList.add("on");
    item.scrollIntoView({ block: "nearest" });
    list.innerHTML = "";
    current = null;
    if (!item.dataset.id) {
      q(".pd-where").textContent = t("This heading holds chapters only: choose one of them.");
      return;
    }
    const c = await invoke("contents_chapter", { chapter: Number(item.dataset.id) });
    q(".pd-where").textContent = c.trail.join(" › ");
    list.innerHTML = c.hadith.map((h) => {
      const read = h.links ? t("{n} narrators", { n: h.links }) : t("chain not read");
      const text = `${h.number}   ·   ${read}\n${h.words}`;
      return `<div class="pd-h" data-id="${h.id}" data-hay="${esc(text)}">${esc(text)}</div>`;
    }).join("");
    const firstRow = list.querySelector(".pd-h");
    if (firstRow) select(firstRow);
    filter();
  };
  const select = (row) => {
    for (const x of list.querySelectorAll(".pd-h.on")) x.classList.remove("on");
    row.classList.add("on");
    current = row;
  };
  const filter = () => {
    const words = find.value.split(/\s+/).filter(Boolean);
    for (const row of list.querySelectorAll(".pd-h")) {
      const hay = row.dataset.hay;
      row.hidden = !words.every((w) => arabic.test(w) ? normalizeText(hay).includes(normalizeText(w)) : foldLatinName(hay).includes(foldLatinName(w)));
    }
  };
  const accept = () => {
    if (!current || current.hidden) return;
    const hid = Number(current.dataset.id);
    close();
    showHadith(hid);
  };
  tree.addEventListener("click", (e) => {
    const arrow = e.target.closest(".pd-arrow");
    if (arrow) { arrow.closest(".pd-node").classList.toggle("open"); return; }
    const item = e.target.closest(".pd-item");
    if (item) fill(item);
  });
  list.addEventListener("click", (e) => { const r = e.target.closest(".pd-h"); if (r) select(r); });
  list.addEventListener("dblclick", (e) => { const r = e.target.closest(".pd-h"); if (r) { select(r); accept(); } });
  find.addEventListener("input", filter);
  q(".pd-show").onclick = accept;
  q(".pd-cancel").onclick = close;
  back.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  const target = chosen !== null ? chosen : first;
  if (target !== null) {
    const item = tree.querySelector(`.pd-item[data-node="${target}"]`);
    // scrollToItem: the chapters above it opened
    for (let n = item.parentElement.closest(".pd-node"); n; n = n.parentElement.closest(".pd-node")) {
      if (n !== item.parentElement) n.classList.add("open");
    }
    fill(item);
  }
  else q(".pd-where").textContent = "";
  find.focus();
}

// the text as isnady compares it (core/normalize.py normalize): no vowel marks or tatweel, one form of alif, ya, waw
// and ha, Arabic digits as 0-9; Latin letters case-folded without accents or apostrophes
function normalizeText(text) {
  let out = "";
  for (const ch of text || "") {
    const c = ch.codePointAt(0);
    if ((c >= 0x0610 && c <= 0x061A) || (c >= 0x064B && c <= 0x065F) || (c >= 0x06D6 && c <= 0x06DC) ||
        (c >= 0x06DF && c <= 0x06E8) || (c >= 0x06EA && c <= 0x06ED) || "ـٰ'`‘’ʿʾʼ".includes(ch)) continue;
    const map = { "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ئ": "ي",
      "ی": "ي", "ؤ": "و", "ة": "ه", "ک": "ك", "ı": "i" };
    if (map[ch]) { out += map[ch]; continue; }
    if (c >= 0x0660 && c <= 0x0669) { out += String(c - 0x0660); continue; }
    if (c >= 0x06F0 && c <= 0x06F9) { out += String(c - 0x06F0); continue; }
    if (c < 0x0600 || c > 0x06FF) {
      out += ch.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/ı/g, "i");
      continue;
    }
    out += ch;
  }
  return out;
}

// a Latin spelling reduced so that English and Turkish spellings of one name compare closely (narrators.fold_latin)
function foldLatinName(text) {
  let w = (text || "").replace(/I/g, "ı").replace(/İ/g, "i").toLowerCase();
  for (const [a, b] of [["ş", "sh"], ["ı", "i"], ["ç", "ch"], ["c", "j"], ["v", "w"], ["ğ", ""], ["q", "k"]]) w = w.split(a).join(b);
  w = w.normalize("NFKD").replace(/\p{M}/gu, "");
  const words = [];
  for (let word of w.split(/\s+/)) {
    word = word.replace(/^(al|el|an|ar|as|at|az|ad|ash|adh|en|er|es|et|ez|ed)-/, "").replace(/[^a-z]/g, "");
    if (["ibn", "bin", "bn", "b", "bint", "bt", "ibni", "ibnu", "bini", "binti"].includes(word)) continue;
    words.push(word.replace(/e/g, "a").replace(/o/g, "u").replace(/y/g, "i"));
  }
  return words.filter(Boolean).join(" ");
}

// ------------------------------------------------------------------ a card's panes (hadith_panes): Chain, Years, Roads
// as isnady-mobile has them beside the text (2026-12-18: "isnady desktop da neden mobil (ki orada yollar, yıllar, zincir
// çok güzel) deki gibi yapmadın"); in full on the desktop, as the academic criteria have them

async function hadithPane(kind, hid, holder) {
  if (!CH.order) {
    try { const st = await invoke("prefs_state"); CH.order = (st.values || {})["view.chain_order"] || "prophet"; } catch (e) { CH.order = "prophet"; }
  }
  const d = await invoke("chain_page", { id: hid });
  const nothing = `<div class="lead">${esc(t("No chain could be read from this hadith's text, so there is nothing to draw."))}</div>`;
  if (!d) { holder.innerHTML = nothing; return; }
  const P = d.problems;
  const drawn = d.chains.filter((c) => c.links.length || c.problem === P.direct);
  if (kind === "chain") {
    if (!drawn.length) { holder.innerHTML = nothing; return; }
    const draw = () => {
      const up = (CH.order || "prophet") === "prophet";
      const keep = CH.tradition;
      CH.tradition = d.tradition;
      let html = `<div class="row"><button class="quiet hp-flip" data-tip="${esc(t("Chain order: the Prophet ﷺ at the top, or the book at the top"))}">⇅  ${esc(up ? t("The Prophet ﷺ at the top") : t("The book at the top"))}</button></div>`;
      drawn.forEach((c, i) => {
        if (drawn.length > 1) html += `<div class="c-section">${esc(t("Chain {i}", { i: i + 1 }))}</div>`;
        html += drawChain(c, d.info, P) + '<div class="sp14"></div>';
      });
      CH.tradition = keep;
      holder.innerHTML = html;
      holder.querySelector(".hp-flip").onclick = async () => {
        CH.order = (CH.order || "prophet") === "prophet" ? "book" : "prophet";
        try { await invoke("set_setting", { key: "view.chain_order", value: CH.order }); } catch (e) { /* kept for this session */ }
        draw();
      };
      requestAnimationFrame(() => drawGutters(holder));
    };
    draw();
  } else if (kind === "years") {
    const roads = drawn.filter((c) => c.links.length);
    if (!roads.length) { holder.innerHTML = nothing; return; }
    let html = "";
    roads.forEach((c, i) => {
      if (roads.length > 1) html += `<div class="c-section">${esc(t("Chain {i}", { i: i + 1 }))}</div>`;
      html += `<div class="hp-years">${yearsSvg(yearPoints(c))}</div>`;
    });
    html += `<div class="caption">${esc(t("Each narrator at the year he died (AH); ~ a year not known, set between the two around it. Click one to open him."))}</div>`;
    holder.innerHTML = html;
  } else {
    let html = "";
    if (d.strength && d.strength.reaches) html += strengthCard(d.strength);
    if (d.turuq && (d.turuq.mutawatir || d.turuq.kind)) html += turuqCard(d.turuq);
    if (d.common_link && d.common_link.chains >= 2) html += commonLinkCard(d.common_link);
    holder.innerHTML = html || `<div class="lead">${esc(t("No road of this hadith reaches the Prophet ﷺ in the books here, so there is nothing to weigh."))}</div>`;
    const tree = holder.querySelector("#c-tree");
    if (tree) tree.onclick = () => saveIsnadTree(tree);
  }
  holder.onclick = chainsClick;
}

// from whom the words are (the Prophet ﷺ at 11 AH) down to the compiler's teacher, each at the year he died; a death not
// known halfway between the two around it, marked as a guess (hadith_panes.year_points)
function yearPoints(c) {
  const pts = [];
  if (c.reaches_prophet && (c.ends_with || "prophet") === "prophet") pts.push({ name: t("the Prophet ﷺ"), year: 11, prophet: true, person: null });
  for (let i = c.links.length - 1; i >= 0; i--) {
    const l = c.links[i], p = l.person;
    let name = isRtl() ? l.short : (l.name ? l.name.charAt(0).toUpperCase() + l.name.slice(1) : l.short);
    if (p && p.reading) name = p.reading;
    pts.push({ name, year: p && p.death ? Number(p.death) : null, person: p, guess: false });
  }
  for (let k = 0; k < pts.length; k++) {
    if (pts[k].year !== null) continue;
    let a = k - 1; while (a >= 0 && pts[a].year === null) a--;
    let b = k + 1; while (b < pts.length && pts[b].year === null) b++;
    const ya = a >= 0 ? pts[a].year : 11, yb = b < pts.length ? pts[b].year : ya + 40;
    pts[k].year = Math.round(ya + (yb - ya) * (k - a) / (b - a));
    pts[k].guess = true;
  }
  return pts;
}

// the chain on the years (hadith_panes.Timeline): from the start the order of the chain, the height the year each died,
// the years between each two over the line; a narrator opens on a click
function yearsSvg(pts) {
  const STEP = 124, TOP = 62, SPAN = 150;
  const W = 140 + Math.max(1, pts.length - 1) * STEP, H = TOP + SPAN + 64;
  const ys = pts.map((p) => p.year), y0 = Math.min(...ys), span = Math.max(1, Math.max(...ys) - y0);
  const rtl = isRtl();
  const xy = pts.map((p, k) => [rtl ? W - (70 + k * STEP) : 70 + k * STEP, TOP + (p.year - y0) / span * SPAN]);
  const dot = (p) => {
    if (p.prophet) return "var(--gold)";
    const v = p.person && p.person.verdict;
    if (!v || !v.rank) return "var(--muted)";
    return rankColor(v.shia ? SHIA_COLOR[v.rank] : v.rank);
  };
  let svg = `<svg class="hp-timeline" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><path class="hp-line" d="${xy.map(([x, y], k) => `${k ? "L" : "M"}${x},${y}`).join(" ")}"/>`;
  for (let k = 1; k < pts.length; k++) {
    const d = pts[k].year - pts[k - 1].year;
    if (d > 0) svg += `<text class="hp-gap" x="${(xy[k - 1][0] + xy[k][0]) / 2}" y="${(xy[k - 1][1] + xy[k][1]) / 2 - 10}">${esc(t("{n} years", { n: d }))}</text>`;
  }
  pts.forEach((p, k) => {
    const [x, y] = xy[k], r = p.prophet ? 11 : 9, color = dot(p);
    const words = String(p.name).split(/\s+/).slice(0, 4).join(" ");
    svg += `<g class="hp-dot${p.person ? " click" : ""}"${p.person ? ` data-go="narrator:${p.person.id}" data-tip="${esc(t("Click to open this narrator."))}"` : ""}>
      <circle cx="${x}" cy="${y}" r="${r}" style="fill:${p.guess ? "var(--surface)" : color};stroke:${color}"${p.guess ? ' stroke-dasharray="3 3"' : ""}/>
      <text class="hp-year" x="${x}" y="${y - r - 10}">${esc((p.guess ? "~" : "") + t("{year} AH", { year: p.year }))}</text>
      <foreignObject x="${x - STEP / 2 + 4}" y="${y + r + 4}" width="${STEP - 8}" height="44"><div class="hp-name" dir="auto">${esc(words)}</div></foreignObject></g>`;
  });
  return svg + "</svg>";
}
