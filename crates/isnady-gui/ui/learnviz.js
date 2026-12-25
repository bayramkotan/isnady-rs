/* isnady — learnviz.js (0.8.52 · isnady.net 0.0.65): the interactive plates of Learn. One file for isnady.net,
   isnady-rs and the phone (isnady's tools/build_learn_viz.py copies it): plain JavaScript, no library.
   LV.mount(root, data) fills every <div data-lv="kind" data-preset="…"> under root; LV.load(base, lang) reads data
   from <base>/viz/<lang>.json: { lang, T: the strings of the language, terms: {id: {name, ar, short}}, timeline }.
   LV.PLATES (an article's section → plate) and LV.TERM_PLATE (a term → plate) are the same in every window.
   The rules are the books' (Ibn al-Salah, Muqaddima; Ibn Hajar, Nukhbat al-Fikar and Nuzhat al-Nazar), and the
   numbers of the road are isnady's own model (the weighing article). */
(function () {
  "use strict";
  const LV = (window.LV = window.LV || {});
  let D = { T: {}, terms: {}, timeline: [], diagrams: {} };
  const t = (k) => (D.T[k] !== undefined ? D.T[k] : k);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const NS = "http://www.w3.org/2000/svg";
  let host = null;                                  // the root of the last mount: its colours (a .lvhost carries its own)
  const css = (name) => getComputedStyle(host || document.documentElement).getPropertyValue(name).trim();
  const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const hand = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V5a2 2 0 0 1 4 0v6M13 10V4a2 2 0 0 1 4 0v8M17 9a2 2 0 0 1 4 0v5a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L4 14a2 2 0 0 1 3.4-2L9 14V8a2 2 0 0 1 4 0"/></svg>';

  function plate(el, title, hint) {
    el.classList.add("lv");
    el.innerHTML = `<div class="lv-top"><div class="hand">${hand}</div><b>${esc(title)}</b><span>${esc(hint)}</span></div><div class="lv-in"></div>`;
    return el.querySelector(".lv-in");
  }
  function out(box, colour, name, sub, text, termId) {
    let o = box.querySelector(".lv-out");
    if (!o) { o = document.createElement("div"); o.className = "lv-out"; o.setAttribute("aria-live", "polite"); box.appendChild(o); }
    o.style.setProperty("--oc", colour);
    const link = termId && termId !== LV.here && D.terms[termId] ? " " + termLink(termId) : "";
    o.innerHTML = `<div class="nm">${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ""}</div><p>${esc(text)}${link}</p>`;
  }
  // a link to a term: a page of its own on the site (LV.termHref), the window's own term in the apps (LV.onTerm)
  function termLink(id, attrs) {
    if (LV.onTerm) return `<a href="#" data-lvterm="${esc(id)}" ${attrs || ""}>${esc(t("more_term"))}</a>`;
    return LV.termHref ? `<a href="${LV.termHref(id)}" ${attrs || ""}>${esc(t("more_term"))}</a>` : "";
  }
  const termName = (id) => (D.terms[id] ? D.terms[id].name : id);
  const termShort = (id) => (D.terms[id] ? D.terms[id].short : "");
  const cap = (s) => s.charAt(0).toLocaleUpperCase(D.lang || undefined) + s.slice(1);
  const LVL = () => [css("--weak") || "#b3261e", css("--fair") || "#a35a06", css("--brand") || "#0d5c50", css("--good") || "#1d7a3e"];

  // ------------------------------------------------------------- 1. where the chain breaks
  // nodes 0 (the Prophet ﷺ) … 5 (the compiler); 1–4 can be dropped. A run of dropped links at the compiler's end is
  // mu'allaq; the Companion alone, mursal; two or more in a row elsewhere, mu'dal; one, munqati' (Nukhba).
  function breaks(el, preset) {
    const box = plate(el, t("br_title"), t("br_hint"));
    const nodes = t("br_nodes");
    const gone = new Set((preset.gaps || []));
    let hidden = !!preset.tadlis;
    box.innerHTML = `<div class="lv-presets"></div><div class="lv-chain" role="group"></div>
      <label class="lv-tog"><input type="checkbox"> ${esc(t("br_tadlis"))}</label>`;
    const pre = box.querySelector(".lv-presets");
    for (const [label, gaps, tad] of t("br_presets")) {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = () => { gone.clear(); gaps.forEach((g) => gone.add(g)); hidden = !!tad; draw(); };
      pre.appendChild(b);
    }
    const chain = box.querySelector(".lv-chain"), tog = box.querySelector("input");
    tog.onchange = () => { hidden = tog.checked; draw(); };
    function name() {
      const g = [...gone].sort();
      if (!g.length) return hidden ? ["mudallas"] : ["muttasil"];
      const runs = [];
      for (const i of g) { const r = runs[runs.length - 1]; if (r && r[r.length - 1] === i - 1) r.push(i); else runs.push([i]); }
      const names = runs.map((r) => (r.includes(4) ? "muallaq" : r.length === 1 && r[0] === 1 ? "mursal" : r.length > 1 ? "mudal" : "munqati"));
      return [...new Set(names)];
    }
    function draw() {
      tog.checked = hidden;
      let h = "";
      nodes.forEach((n, i) => {
        const fixed = i === 0 || i === 5;
        const st = gone.has(i) ? " gone" : "";
        if (i) {
          const br = gone.has(i) || gone.has(i - 1);
          const hid = !br && hidden && !gone.size && i === 3;
          h += `<div class="lv-link${br ? " br" : hid ? " hid" : ""}"></div>`;
        }
        const sign = i === 0 ? "ﷺ" : gone.has(i) ? "✗" : hidden && !gone.size && i === 2 ? "?" : i;
        h += `<button class="lv-node${fixed ? " fixed" : ""}${i === 0 ? " top" : ""}${st}${hidden && !gone.size && i === 2 ? " hid" : ""}" data-i="${i}" ${fixed ? 'tabindex="-1" aria-disabled="true"' : `aria-pressed="${gone.has(i)}"`}><span class="dot">${sign}</span><small>${esc(n)}</small></button>`;
      });
      chain.innerHTML = h;
      chain.querySelectorAll(".lv-node:not(.fixed)").forEach((b) => (b.onclick = () => { const i = +b.dataset.i; gone.has(i) ? gone.delete(i) : gone.add(i); draw(); }));
      const ns = name();
      const ok = ns[0] === "muttasil";
      const col = ok ? LVL()[3] : ns[0] === "mudallas" ? LVL()[1] : LVL()[0];
      const text = ns.map((id) => t("br_why")[id]).join(" ");
      out(box, col, ns.map((id) => cap(termName(id))).join(" + "), ok ? t("br_ok") : t("br_bad"), text, ns.length === 1 ? ns[0] : null);
    }
    draw();
  }

  // ------------------------------------------------------------- 2. how many carry it, at every place of the chain
  // The narrowest place names it (Nukhba): one, gharib; two, 'aziz; more, mashhur. Mutawatir has no number of its own.
  function count(el, preset) {
    const box = plate(el, t("ct_title"), t("ct_hint"));
    const rows = t("ct_rows");
    const n = (preset.n || [3, 3, 4, 5]).slice();
    box.innerHTML = `<div class="lv-presets"></div><div class="lv-count"></div>`;
    const pre = box.querySelector(".lv-presets");
    for (const [label, v] of t("ct_presets")) {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = () => { v.forEach((x, i) => (n[i] = x)); draw(); };
      pre.appendChild(b);
    }
    const grid = box.querySelector(".lv-count");
    function dots(k, colour) {
      let s = `<svg viewBox="0 0 300 40" preserveAspectRatio="xMinYMid meet" aria-hidden="true">`;
      for (let i = 0; i < k; i++) {
        const x = 14 + i * 23;
        s += `<circle cx="${x}" cy="20" r="9" fill="${colour}" opacity="${0.55 + 0.45 * ((i % 3) / 2)}"/><circle cx="${x}" cy="17" r="3" fill="#fff" opacity=".85"/><path d="M${x - 5} 25 q5 -5 10 0" stroke="#fff" stroke-width="1.6" fill="none" opacity=".85"/>`;
      }
      return s + "</svg>";
    }
    function draw() {
      const m = Math.min(...n);
      const id = m === 1 ? "gharib" : m === 2 ? "aziz" : "mashhur";
      const col = m === 1 ? LVL()[1] : m === 2 ? LVL()[2] : LVL()[3];
      let h = "";
      rows.forEach(([label, sub], i) => {
        const narrow = n[i] === m;
        h += `<div class="lv-crow"><div class="lbl" ${narrow ? `style="color:${col}"` : ""}>${esc(label)}<small>${esc(sub)}</small></div>
          ${dots(n[i], narrow ? col : "var(--muted)")}
          <div class="lv-step"><button data-i="${i}" data-d="-1" aria-label="−">−</button><output>${n[i]}</output><button data-i="${i}" data-d="1" aria-label="+">+</button></div></div>`;
      });
      grid.innerHTML = h;
      grid.querySelectorAll("button").forEach((b) => (b.onclick = () => { const i = +b.dataset.i; n[i] = Math.max(1, Math.min(12, n[i] + +b.dataset.d)); draw(); }));
      const where = rows[n.indexOf(m)][0];
      let text = t("ct_why")[id].replace("{where}", where).replace("{m}", m);
      if (m >= 10) text += " " + t("ct_mutawatir");
      out(box, col, cap(termName(id)), t("ct_narrow").replace("{m}", m), text, id);
    }
    draw();
  }

  // ------------------------------------------------------------- 3. the five conditions of the sahih
  function gates(el, preset) {
    const box = plate(el, t("gt_title"), t("gt_hint"));
    const steps = t("gt_steps");                    // [label, note]
    const st = preset.st ? preset.st.slice() : [1, 1, 2, 1, 1];   // zabt: 2 complete, 1 light, 0 poor; others 1 / 0
    let support = !!preset.support;
    box.innerHTML = `<div class="lv-gates"></div><label class="lv-tog" style="margin-top:12px"><input type="checkbox"> ${esc(t("gt_support"))}</label>`;
    const list = box.querySelector(".lv-gates"), tog = box.querySelector("input");
    tog.onchange = () => { support = tog.checked; draw(); };
    function draw() {
      tog.checked = support;
      let h = "";
      steps.forEach(([label, note], i) => {
        const v = st[i], zabt = i === 2;
        const cls = v === 0 ? " off" : zabt && v === 1 ? " half" : "";
        const opts = zabt ? [[2, t("gt_full")], [1, t("gt_light")], [0, t("gt_poor")]] : [[1, t("gt_yes")], [0, t("gt_no")]];
        h += `<div class="lv-gate${cls}"><i>${v === 0 ? "✗" : zabt && v === 1 ? "½" : "✓"}</i><div><b>${esc(label)}</b><span>${esc(note)}</span></div>
          <div class="lv-seg">${opts.map(([k, l]) => `<button data-i="${i}" data-v="${k}" aria-pressed="${v === k}">${esc(l)}</button>`).join("")}</div></div>`;
      });
      list.innerHTML = h;
      list.querySelectorAll("button").forEach((b) => (b.onclick = () => { st[+b.dataset.i] = +b.dataset.v; draw(); }));
      const L = LVL();
      let id, col, sub, text;
      const fails = st.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
      if (!fails.length && st[2] === 2) { id = "sahih"; col = L[3]; sub = t("gt_lizatihi"); text = t("gt_why").sahih; }
      else if (!fails.length) {
        if (support) { id = "sahih"; col = L[3]; sub = t("gt_ligayrihi"); text = t("gt_why").sahih2; }
        else { id = "hasan"; col = L[2]; sub = t("gt_lizatihi"); text = t("gt_why").hasan; }
      } else if (fails.includes(1)) { id = "daif"; col = L[0]; sub = ""; text = t("gt_why").adala; }
      else if (fails.length === 1 && fails[0] === 3) { id = "shadhdh"; col = L[0]; sub = ""; text = t("gt_why").shadhdh; }
      else if (fails.length === 1 && fails[0] === 4) { id = "muallal"; col = L[0]; sub = ""; text = t("gt_why").muallal; }
      else if (fails.every((i) => i === 0 || i === 2)) {
        if (support) { id = "hasan"; col = L[2]; sub = t("gt_ligayrihi"); text = t("gt_why").hasan2; }
        else { id = "daif"; col = L[1]; sub = ""; text = fails.includes(0) ? t("gt_why").ittisal : t("gt_why").zabt; }
      } else { id = "daif"; col = L[0]; sub = ""; text = t("gt_why").many; }
      if (support && fails.includes(1)) text += " " + t("gt_why").nosupport;
      out(box, col, cap(termName(id)), sub, text, id);
    }
    draw();
  }

  // ------------------------------------------------------------- 4. whose word it reaches
  function whose(el, preset) {
    const box = plate(el, t("wh_title"), t("wh_hint"));
    const nodes = t("wh_nodes");                    // compiler … Prophet
    let end = preset.end == null ? 0 : preset.end;  // 0 Prophet, 1 Companion, 2 Successor
    box.innerHTML = `<div class="lv-seg" role="group"></div><div class="lv-chain"></div>`;
    const seg = box.querySelector(".lv-seg"), chain = box.querySelector(".lv-chain");
    const ids = ["marfu", "mawquf", "maqtu"];
    function draw() {
      const L = LVL(), col = [L[3], L[2], L[1]][end];
      seg.innerHTML = t("wh_ends").map((l, i) => `<button data-i="${i}" aria-pressed="${end === i}">${esc(l)}</button>`).join("");
      seg.querySelectorAll("button").forEach((b) => (b.onclick = () => { end = +b.dataset.i; draw(); }));
      chain.style.setProperty("--oc", col);
      let h = "";
      nodes.forEach((n, i) => {
        const stop = i === end;                     // index in nodes: 0 Prophet, 1 Companion, 2 Successor, 3 …
        const dim = i < end;
        if (i) h += `<div class="lv-link${i <= end ? " dim" : ""}"></div>`;
        h += `<div class="lv-node fixed${i === 0 && !dim ? " top" : ""}${stop ? " end" : ""}${dim ? " dim" : ""}"><span class="dot">${i === 0 ? "ﷺ" : i}</span><small>${esc(n)}</small></div>`;
      });
      chain.innerHTML = h;
      out(box, col, cap(termName(ids[end])), t("wh_sub")[end], termShort(ids[end]) + " " + t("wh_why")[end], ids[end]);
    }
    draw();
  }

  // ------------------------------------------------------------- 5. one road, link by link; two roads together
  // R = r1 · r2 · … · rn (a link can only take away); two roads: 1 − (1 − R1)(1 − R2). The r of each rank is the
  // middle of its range in isnady's table (the weighing article, "A narrator's reliability").
  const RANKS = [null, 0.995, 0.99, 0.985, 0.96, 0.92, 0.85, 0.75, 0.6, 0.55, 0.3, 0.1, 0.02];
  function word(R) { const p = R * 100; return p >= 90 ? 3 : p >= 75 ? 2 : p >= 50 ? 1 : 0; }
  function serial(el, preset) {
    const two = !!preset.two;
    const box = plate(el, t(two ? "rd_title" : "se_title"), t(two ? "rd_hint" : "se_hint"));
    const roads = [(preset.a || [1, 3, 3, 3, 3]).slice()];
    if (two) roads.push((preset.b || [1, 3, 4, 6, 4]).slice());
    const names = t("se_links");
    box.innerHTML = `<div class="lv-presets"></div><div class="lv-roads"></div><div class="lv-gauge"></div>`;
    const pre = box.querySelector(".lv-presets");
    for (const [label, a, b] of t(two ? "rd_presets" : "se_presets")) {
      const btn = document.createElement("button");
      btn.textContent = label;
      btn.onclick = () => { roads[0] = a.slice(); if (two) roads[1] = b.slice(); draw(); };
      pre.appendChild(btn);
    }
    const wrap = box.querySelector(".lv-roads"), gauge = box.querySelector(".lv-gauge");
    const pcf = new Intl.NumberFormat(D.lang || undefined, { style: "percent", maximumFractionDigits: 1 });
    const pc = (x) => pcf.format(Math.round(x * 1000) / 1000);
    function draw() {
      const L = LVL();
      let h = "";
      const Rs = roads.map((road, k) => {
        let R = 1;
        if (two) h += `<div class="lv-roadhead"><span>${esc(t("rd_road"))} ${k + 1}</span></div>`;
        h += `<div class="lv-road">`;
        road.forEach((rank, i) => {
          R *= RANKS[rank];
          const c = L[word(R)];
          h += `<div class="lv-link-row" style="--c:${c}"><i>${i + 1}</i><select data-k="${k}" data-i="${i}" aria-label="${esc(names[i])}">`
            + t("se_ranks").map((nm, j) => `<option value="${j + 1}"${j + 1 === rank ? " selected" : ""}>${j + 1}. ${esc(nm)} (${RANKS[j + 1]})</option>`).join("")
            + `</select><div class="lv-bar"><b style="width:${(R * 100).toFixed(1)}%"></b></div><output>${pc(R)}</output></div>`;
        });
        h += `</div>`;
        return R;
      });
      wrap.innerHTML = h;
      wrap.querySelectorAll("select").forEach((s) => (s.onchange = () => { roads[+s.dataset.k][+s.dataset.i] = +s.value; draw(); }));
      const R = two ? 1 - (1 - Rs[0]) * (1 - Rs[1]) : Rs[0];
      const w = word(R);
      const words = t("words");
      gauge.innerHTML = [[0, 50], [1, 25], [2, 15], [3, 10]].map(([lv, wd]) => `<span style="--w:${wd};--c:${L[lv]}">${esc(words[lv])}</span>`).join("")
        + `<div class="pin" style="inset-inline-start:calc(${(R * 100).toFixed(1)}% - 1px)"></div>`;
      const text = two ? t("rd_why").replace("{a}", pc(Rs[0])).replace("{b}", pc(Rs[1])).replace("{r}", pc(R))
                       : t("se_why").replace("{r}", pc(R)).replace("{n}", roads[0].length);
      out(box, L[w], pc(R), words[w], text, null);
    }
    draw();
  }

  // ------------------------------------------------------------- 6. the ways of receiving a report
  function ways(el, preset) {
    const box = plate(el, t("wy_title"), t("wy_hint"));
    const W = t("wy_items");                        // [id|null, name, arabic, strength 0–1, text, [sayings]]
    let on = preset.on || 0;
    box.innerHTML = `<div class="lv-ways"><ol></ol><div class="lv-wayd" aria-live="polite"></div></div>`;
    const ol = box.querySelector("ol"), det = box.querySelector(".lv-wayd");
    function scene(i) {
      // teacher and student, and what passes between them: the voice, the book read back, a sheet, a letter, a found book
      const g = css("--gold-l") || "#d8b25b", b = css("--brand") || "#0d5c50", m = css("--muted") || "#53625c";
      const person = (x, c, lab) => `<circle cx="${x}" cy="44" r="11" fill="${c}"/><path d="M${x - 19} 86 q0 -28 19 -28 q19 0 19 28z" fill="${c}"/><text x="${x}" y="104" text-anchor="middle" font-size="11" font-weight="600" fill="${m}" font-family="inherit">${esc(lab)}</text>`;
      const [tl, sl] = t("wy_people");
      let mid = "";
      const book = (x, y, c) => `<rect x="${x - 15}" y="${y - 10}" width="30" height="20" rx="3" fill="none" stroke="${c}" stroke-width="2"/><path d="M${x} ${y - 10} v20" stroke="${c}" stroke-width="2"/>`;
      if (i === 0) mid = [0, 1, 2].map((k) => `<path d="M${165 + k * 22} ${54 - k * 8} q14 ${12 + k * 8} 0 ${24 + k * 16}" stroke="${g}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="${1 - k * 0.25}"/>`).join("") + `<text x="200" y="22" text-anchor="middle" font-size="12" fill="${g}" font-weight="700">${esc(t("wy_voice"))}</text>`;
      if (i === 1) mid = book(200, 62, g) + `<path d="M232 50 q-30 -26 -64 0" stroke="${g}" stroke-width="2" fill="none" marker-end="url(#lvA)"/>`;
      if (i === 2) mid = `<rect x="178" y="44" width="44" height="34" rx="4" fill="none" stroke="${g}" stroke-width="2"/><path d="M186 56h28M186 64h20" stroke="${g}" stroke-width="2"/><circle cx="214" cy="72" r="5" fill="${g}"/>`;
      if (i === 3) mid = book(200, 62, g) + `<path d="M160 72 h70" stroke="${g}" stroke-width="2" marker-end="url(#lvA)"/>`;
      if (i === 4) mid = `<rect x="176" y="48" width="48" height="30" rx="3" fill="none" stroke="${g}" stroke-width="2"/><path d="M176 48 l24 17 l24 -17" stroke="${g}" stroke-width="2" fill="none"/><path d="M150 40 q50 -30 100 0" stroke="${g}" stroke-width="1.6" stroke-dasharray="4 4" fill="none"/>`;
      if (i === 5) mid = `<path d="M170 62 h60" stroke="${g}" stroke-width="2" stroke-dasharray="5 5"/><text x="200" y="52" text-anchor="middle" font-size="12" fill="${g}" font-weight="700">“…”</text>`;
      if (i === 6) mid = book(200, 62, g) + `<path d="M200 40 v-14" stroke="${g}" stroke-width="2"/><text x="200" y="20" text-anchor="middle" font-size="11" fill="${g}">✎</text>`;
      if (i === 7) mid = book(200, 62, g) + `<text x="200" y="36" text-anchor="middle" font-size="13" fill="${m}">?</text>`;
      const teacher = i === 7 ? `<g opacity=".25">${person(90, b, tl)}</g>` : person(90, b, tl);
      return `<svg class="lv-scene" viewBox="0 0 400 112" aria-hidden="true"><defs><marker id="lvA" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${g}"/></marker></defs>${teacher}${mid}${person(310, m, sl)}</svg>`;
    }
    function draw() {
      ol.innerHTML = W.map(([id, nm, ar, s], i) => `<li><button data-i="${i}" aria-pressed="${i === on}"><i>${i + 1}</i><b>${esc(nm)}</b><span class="ar" lang="ar">${esc(ar)}</span><span class="meter"><u style="width:${s * 100}%"></u></span></button></li>`).join("");
      ol.querySelectorAll("button").forEach((b) => (b.onclick = () => { on = +b.dataset.i; draw(); }));
      const [id, nm, ar, , text, says] = W[on];
      const link = id && id !== LV.here ? `<p>${termLink(id, 'style="color:var(--brand);font-weight:600;text-decoration:none"')}</p>` : "";
      det.innerHTML = `<h4>${esc(nm)} <span class="ar" lang="ar">${esc(ar)}</span></h4>${scene(on)}<p>${esc(text)}</p>
        <div class="lv-say">${says.map(([a, l]) => `<span><span class="ar" lang="ar">${esc(a)}</span>${esc(l)}</span>`).join("")}</div>${link}`;
    }
    draw();
  }

  // ------------------------------------------------------------- 7. the timeline of tadwin
  function timeline(el) {
    const box = plate(el, t("tl_title"), t("tl_hint"));
    const ev = D.timeline;
    let on = 0;
    box.innerHTML = `<div class="lv-tl"></div><div class="lv-tl-card" aria-live="polite"></div><div class="lv-tl-nav"><button aria-label="‹">‹</button><button aria-label="›">›</button></div>`;
    const tl = box.querySelector(".lv-tl"), card = box.querySelector(".lv-tl-card");
    const [prev, next] = box.querySelectorAll(".lv-tl-nav button");
    const rtl = getComputedStyle(el).direction === "rtl";
    prev.onclick = () => { on = Math.max(0, on - 1); draw(); };
    next.onclick = () => { on = Math.min(ev.length - 1, on + 1); draw(); };
    if (rtl) { prev.textContent = "›"; next.textContent = "‹"; }
    const year = (s) => { const m = String(s).match(/\d+/g) || ["0"]; return [+m[0], +m[m.length - 1]]; };
    function draw() {
      const W = 760, x0 = 24, x1 = W - 24, max = 900;
      const X = (y) => { const f = x0 + (x1 - x0) * y / max; return rtl ? W - f : f; };
      const g = css("--gold-l") || "#d8b25b", ink = css("--ink"), m = css("--muted"), line = css("--line"), b = css("--brand");
      const AX = 92;
      let s = `<svg viewBox="0 0 ${W} 184" role="img" aria-label="${esc(t("tl_title"))}">`;
      for (let c = 0; c < 9; c++) {
        const a = X(c * 100), z = X(c * 100 + 100);
        s += `<rect x="${Math.min(a, z)}" y="${AX - 5}" width="${Math.abs(z - a)}" height="10" fill="${c % 2 ? line : "transparent"}" opacity=".6"/>`;
        s += `<text x="${(a + z) / 2}" y="${AX + 24}" text-anchor="middle" font-size="11" fill="${m}">${esc(t("tl_century").replace("{c}", c + 1))}</text>`;
      }
      s += `<line x1="${X(0)}" y1="${AX}" x2="${X(max)}" y2="${AX}" stroke="${ink}" stroke-opacity=".35"/>`;
      const last = [[-999, -999], [-999, -999]];
      ev.forEach((e, i) => {
        const [a, z] = year(e.ah);
        const side = i % 2, x = X(a);
        const lvl = Math.abs(x - last[side][0]) < 74 ? (last[side][1] === 0 ? 1 : 0) : 0;
        last[side] = [x, lvl];
        const y = side ? AX + 44 + lvl * 28 : AX - 40 - lvl * 28;
        s += `<g class="ev${i === on ? " on" : ""}" data-i="${i}" tabindex="0" role="button" aria-label="${esc(e.ah)}">`;
        if (z > a) s += `<rect x="${Math.min(X(a), X(z))}" y="${AX - 4}" width="${Math.max(3, Math.abs(X(z) - X(a)))}" height="8" rx="4" fill="${i === on ? g : b}" opacity="${i === on ? 1 : 0.45}"/>`;
        s += `<line x1="${x}" y1="${AX}" x2="${x}" y2="${y}" stroke="${i === on ? g : m}" stroke-opacity=".6"/>`;
        s += `<circle cx="${x}" cy="${y}" r="6" fill="${i === on ? g : b}"/>`;
        s += `<text x="${x}" y="${side ? y + 20 : y - 11}" text-anchor="middle" font-size="11.5" font-weight="${i === on ? 700 : 500}" fill="${i === on ? ink : m}">${esc(e.ah)}</text></g>`;
      });
      tl.innerHTML = s + "</svg>";
      tl.querySelectorAll(".ev").forEach((n) => {
        n.onclick = () => { on = +n.dataset.i; draw(); };
        n.onkeydown = (k) => { if (k.key === "Enter" || k.key === " ") { on = +n.dataset.i; draw(); } };
      });
      const e = ev[on];
      card.innerHTML = `<div class="yr">${esc(t("tl_ah").replace("{y}", e.ah))}<small>${esc(t("tl_ce").replace("{y}", e.ce))}</small></div><p>${esc(e.what)}</p>`;
      prev.disabled = on === 0; next.disabled = on === ev.length - 1;
    }
    draw();
  }

  // ------------------------------------------------------------- the hero: a few known roads, grown once
  // Each road is a well-known pair of teacher and student (Malik–Nafi'–Ibn 'Umar, Ma'mar–Hammam–Abu Hurayra …);
  // the dotted lines to the books stand for the teachers of the compilers, left out.
  LV.tree = function (svg, data) {
    if (data) D = data;
    const T = t("tree");
    const W = 720, H = 400;
    const rows = [36, 116, 196, 276, 360];
    const P = T.nodes;                              // [[id, label, row, x], …]
    const E = T.edges;                              // [[from, to, thin?], …]
    const pos = {};
    P.forEach(([id, , r, x]) => (pos[id] = [x, rows[r]]));
    const width = (l) => Math.max(66, l.length * 8.1 + 24);
    let s = `<defs><linearGradient id="lxGilt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6de95"/><stop offset=".55" stop-color="#d8b25b"/><stop offset="1" stop-color="#a47b2a"/></linearGradient></defs>`;
    T.rows.forEach((l, i) => (s += `<text class="row-l" x="0" y="${rows[i] + 4}">${esc(l)}</text>`));
    E.forEach(([a, b, thin], k) => {
      const [x1, y1] = pos[a], [x2, y2] = pos[b];
      const my = (y1 + y2) / 2;
      const len = Math.hypot(x2 - x1, y2 - y1) * 1.15 + 10;
      s += `<path class="ed${thin ? " thin" : ""}" data-a="${a}" data-b="${b}" d="M${x1} ${y1 + 13} C${x1} ${my}, ${x2} ${my}, ${x2} ${y2 - 13}" style="--len:${len.toFixed(0)};--d:${(0.15 + rows.indexOf(y1) * 0.38 + k * 0.012).toFixed(2)}s"/>`;
    });
    P.forEach(([id, label, r, x]) => {
      const w = width(label);
      const cls = r === 0 ? " top" : r === 4 ? " book" : "";
      s += `<g class="nd${cls}" data-id="${id}" style="--d:${(r * 0.38).toFixed(2)}s" ${r === 4 ? 'tabindex="0" role="button"' : ""}><rect x="${x - w / 2}" y="${rows[r] - 15}" width="${w}" height="30" rx="15"/><text x="${x}" y="${rows[r] + 5}" text-anchor="middle">${esc(label)}</text></g>`;
    });
    svg.setAttribute("viewBox", `-4 0 ${W + 8} ${H}`);
    svg.innerHTML = s;
    if (!reduced()) { svg.classList.add("grow"); setTimeout(() => svg.classList.remove("grow"), 3200); }
    const up = {};
    E.forEach(([a, b]) => (up[b] = (up[b] || []).concat(a)));
    function focus(id) {
      svg.querySelectorAll(".on").forEach((n) => n.classList.remove("on"));
      if (!id) { svg.classList.remove("focus"); return; }
      svg.classList.add("focus");
      const seen = new Set([id]), stack = [id];
      while (stack.length) { const c = stack.pop(); for (const p of up[c] || []) { if (!seen.has(p)) { seen.add(p); stack.push(p); } svg.querySelector(`.ed[data-a="${p}"][data-b="${c}"]`).classList.add("on"); } }
      seen.forEach((n) => svg.querySelector(`.nd[data-id="${n}"]`).classList.add("on"));
    }
    svg.querySelectorAll(".nd.book").forEach((g) => {
      g.onmouseenter = g.onfocus = () => focus(g.dataset.id);
      g.onmouseleave = g.onblur = () => focus(null);
      g.onclick = () => focus(g.dataset.id);
    });
  };

  const KINDS = { breaks, count, gates, whose, serial, ways, timeline };
  LV.mount = function (root, data) {
    if (data) D = data;
    host = root;
    if (LV.onTerm && !root.lvWired) {
      root.lvWired = true;
      root.addEventListener("click", (e) => {
        const a = e.target.closest && e.target.closest("a[data-lvterm]");
        if (a) { e.preventDefault(); LV.onTerm(a.dataset.lvterm); }
      });
    }
    root.querySelectorAll("[data-lv]").forEach((el) => {
      const f = KINDS[el.dataset.lv];
      let preset = {};
      try { preset = el.dataset.preset ? JSON.parse(el.dataset.preset) : {}; } catch (e) { preset = {}; }
      if (f) f(el, preset);
    });
  };
  LV.kinds = Object.keys(KINDS);

  // the plates of each article: its section's index → [kind, preset] (the sections of assets/learn/articles.json)
  LV.PLATES = {
    preservation: { 2: ["timeline", {}] },
    kinds: { 0: ["count", {}], 1: ["gates", {}], 2: ["breaks", { gaps: [1] }], 3: ["whose", {}] },
    booktypes: { 4: ["whose", { end: 1 }] },
    weighing: { 3: ["serial", {}], 4: ["serial", { two: 1 }], 12: ["count", { n: [1, 1, 2, 5] }], 13: ["count", { n: [2, 4, 4, 5] }], 14: ["count", { n: [3, 3, 4, 6] }] },
    tadwin: { 6: ["timeline", {}] },
    writing: { 0: ["ways", {}] },
    method: { 1: ["gates", {}], 3: ["count", { n: [10, 11, 12, 12] }] },
  };
  // the plate of a term, set to show it
  LV.TERM_PLATE = {
    muttasil: ["breaks", {}], musnad: ["breaks", {}], isnad: ["breaks", {}], sanad: ["breaks", {}], muallaq: ["breaks", { gaps: [4] }],
    mursal: ["breaks", { gaps: [1] }], munqati: ["breaks", { gaps: [3] }], mudal: ["breaks", { gaps: [2, 3] }],
    mudallas: ["breaks", { tadlis: 1 }], mudallis: ["breaks", { tadlis: 1 }], an: ["breaks", { tadlis: 1 }],
    gharib: ["count", { n: [1, 1, 1, 6] }], aziz: ["count", { n: [2, 2, 3, 4] }], mashhur: ["count", { n: [3, 4, 5, 6] }],
    mutawatir: ["count", { n: [10, 11, 12, 12] }], ahad: ["count", { n: [2, 3, 3, 4] }], tabaqa: ["count", {}],
    sahih: ["gates", {}], hasan: ["gates", { st: [1, 1, 1, 1, 1] }], daif: ["gates", { st: [0, 1, 2, 1, 1] }],
    shadhdh: ["gates", { st: [1, 1, 2, 0, 1] }], muallal: ["gates", { st: [1, 1, 2, 1, 0] }], mawdu: ["gates", { st: [1, 0, 2, 1, 1] }],
    adala: ["gates", { st: [1, 0, 2, 1, 1] }], dabt: ["gates", { st: [1, 1, 0, 1, 1] }],
    marfu: ["whose", { end: 0 }], mawquf: ["whose", { end: 1 }], maqtu: ["whose", { end: 2 }], sahabi: ["whose", { end: 1 }], tabii: ["whose", { end: 2 }],
    thiqa: ["serial", {}], thabt: ["serial", {}], hafiz: ["serial", { a: [1, 2, 2, 3, 3] }], rank: ["serial", {}], jarh_tadil: ["serial", { a: [1, 3, 5, 3, 3] }],
    saduq: ["serial", { a: [1, 3, 4, 4, 3] }], maqbul: ["serial", { a: [1, 3, 6, 3, 3] }], mastur: ["serial", { a: [1, 3, 7, 3, 3] }],
    majhul: ["serial", { a: [1, 3, 9, 3, 3] }], daif_narrator: ["serial", { a: [1, 3, 8, 3, 3] }], matruk: ["serial", { a: [1, 3, 3, 10, 3] }],
    kadhdhab: ["serial", { a: [1, 3, 12, 3, 3] }], tariq: ["serial", { two: 1 }], mutabaa: ["serial", { two: 1 }], shahid: ["serial", { two: 1 }],
    itibar: ["serial", { two: 1 }],
    sama: ["ways", { on: 0 }], haddathana: ["ways", { on: 0 }], qiraa: ["ways", { on: 1 }], akhbarana: ["ways", { on: 1 }],
    ijaza: ["ways", { on: 2 }], munawala: ["ways", { on: 3 }], mukataba: ["ways", { on: 4 }], wijada: ["ways", { on: 7 }],
  };
  // a plate's place: the div that LV.mount fills
  LV.html = (kind, preset) => `<div data-lv="${kind}" data-preset='${esc(JSON.stringify(preset || {}))}'></div>`;

  // the data of a language, read once: <base>/viz/<lang>.json, English when the language has none
  const loaded = {};
  LV.load = function (base, lang) {
    const key = base + "|" + lang;
    if (!loaded[key]) {
      loaded[key] = fetch(`${base}/viz/${lang}.json`).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
        .catch(() => (lang === "en" ? null : LV.load(base, "en")));
    }
    return loaded[key];
  };
})();
