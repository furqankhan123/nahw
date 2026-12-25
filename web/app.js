const { createApp, ref, reactive, computed, watch, onMounted, nextTick, markRaw } = Vue;
const load = (k, d) => JSON.parse(localStorage.getItem(k) || JSON.stringify(d));
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const strip = s => s.replace(/[ً-ٰٟۖ-ۭـ]/g, "").replace(/\s+/g, " ").trim();
const AR = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿](?:[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿‌‍\s:()\-]*[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿])?/g;
const NC = { cache: "no-cache" }; // always revalidate: lessons/quizzes change while editing
const quizCache = {};
const BOOKS = { hidayah: "Hidāyat al-Naḥw" };
let mmSeq = 0;
// Turn ```mermaid code blocks into rendered diagrams (theme-aware).
// Labels use the body font, Arabic runs .mm-ar (Amiri, larger); fonts load before layout so labels are not clipped.
const MM_FONT = "Roboto,sans-serif";
function mmInit(dark) {
  mermaid.initialize({ startOnLoad: false, theme: dark ? "dark" : "default", securityLevel: "loose",
    fontFamily: MM_FONT, themeVariables: { fontFamily: MM_FONT, fontSize: "16px" },
    flowchart: { useMaxWidth: false, htmlLabels: true, wrappingWidth: 180 } });
}
// "translit — عربي" labels -> two lines (nodes about half as wide); Arabic set larger.
const mmSrc = s => s.replace(/\["([^"]*)"\]/g, (m, t) => '["' +
  t.replace(/\s+—\s+/g, "<br>").replace(AR, a => "<span class='mm-ar'>" + a + "</span>") + '"]');
const TD = /^(\s*(?:flowchart|graph)\s+)(TD|TB)\b/m;
async function mmDraw(d, src) {
  const { svg } = await mermaid.render("mm" + (++mmSeq), src); d.innerHTML = svg;
  return d.querySelector("svg").getBoundingClientRect().width;
}
async function renderDiagrams(root, dark) {
  const blocks = [...root.querySelectorAll("pre > code.language-mermaid")];
  if (!blocks.length || !window.mermaid) return;
  for (const code of blocks) {
    const pre = code.parentElement, div = document.createElement("div");
    div.className = "diagram"; div.dataset.src = code.textContent;
    pre.replaceWith(div);
  }
  await drawAll(root, dark);
}
async function drawAll(root, dark) {
  try { await document.fonts.load('16px "Amiri"', "ا"); await document.fonts.ready; } catch {}
  mmInit(dark);
  for (const d of root.querySelectorAll(".diagram[data-src]")) {
    // Keep top-down if it fits after a slight shrink; otherwise try left-to-right and keep the narrower.
    try {
      const src = mmSrc(d.dataset.src), avail = d.clientWidth, MAXS = 1.2;
      const w = await mmDraw(d, src);
      if (w > avail * MAXS && TD.test(src)) {
        const tdSvg = d.querySelector("svg");
        if ((await mmDraw(d, src.replace(TD, "$1LR"))) > w) d.replaceChildren(tdSvg);
      }
      // Slightly too wide: shrink a little (text stays readable). Much too wide: scroll.
      const svgEl = d.querySelector("svg"), fw = svgEl.getBoundingClientRect().width;
      if (fw > avail && fw <= avail * MAXS) svgEl.style.width = avail + "px";
      d.classList.toggle("wide", fw > avail * MAXS);
    }
    catch (e) { d.textContent = "Diagram error: " + e.message; console.error("mermaid", e); }
  }
}
// Matn reader: markers (flag/alt/note), bidi isolation for Arabic inside English notes.
const ARR = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]+(?:[ ][؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]+)*/g;
const bidiWrap = t => t ? String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(ARR, m => `<bdi dir="rtl" translate="no" class="notranslate">${m}</bdi>`) : "";
const MARKS = [
  { key: "flag", sym: "⚑", cls: "mk-flag", title: "Uncertain reading", body: w => bidiWrap(w.flag) + '<div class="mbox-foot">Verify against the printed edition.</div>' },
  { key: "alt", sym: "◇", cls: "mk-alt", title: "Also possible", body: w => bidiWrap(w.alt) },
  { key: "note", sym: "✎", cls: "mk-note", title: "Text note", body: w => (w.note || []).map(n => "<div>" + bidiWrap(n.msg) + "</div>").join("") },
];
const hasMark = (w, m) => m.key === "note" ? Array.isArray(w.note) && w.note.length > 0 : !!w[m.key];
const marks = w => MARKS.filter(m => hasMark(w, m));
const markerBoxes = w => marks(w).map(m => `<div class="mbox ${m.cls}"><div class="mbox-title">${m.sym} ${m.title}</div><div class="mbox-body">${m.body(w)}</div></div>`).join("");
const arCell = w => w.ar + marks(w).map(m => '<sup class="mk ' + m.cls + '">' + m.sym + '</sup>').join('');
const noteHtml = t => bidiWrap(t).replace(/&lt;i&gt;/g, "<i>").replace(/&lt;\/i&gt;/g, "</i>");
// punctuation tokens attach to the previous word
function tokens(words) {
  const t = []; let lead = "";
  const OPEN = /^[(\[{«﴿“]+$/;
  for (const w of words) {
    if (w.punct) { if (OPEN.test(w.ar) || !t.length) lead += w.ar; else t[t.length - 1].p += w.ar; }
    else { t.push({ w, p: "", lead }); lead = ""; }
  }
  if (lead && t.length) t[t.length - 1].p += lead;
  return t;
}
let glossary = {}, glossByPlain = {};
// Glossary lookup for an Arabic run. Terms that differ only in vowels (مُعَرِّف / مُعَرَّف, عِلْم / عَلَم) share a
// stripped key, so pick the entry whose vowels the text agrees with: every mark the text puts on a letter must be on
// that letter in the entry (end-of-word case vowels are ignored). Unvowelled ambiguous text gets no tooltip.
const MARK = /[\u064B-\u0670\u065F\u06D6-\u06ED]/;
function marksOf(s) {
  const out = []; // [{marks: Set, end: bool}] per base letter
  for (const c of s.replace(/ـ/g, "").replace(/\s+/g, " ").trim()) {
    if (MARK.test(c)) { out.length && out[out.length - 1].m.add(c); continue; }
    if (c === " ") { if (out.length) out[out.length - 1].end = true; continue; }
    out.push({ m: new Set(), end: false });
  }
  if (out.length) out[out.length - 1].end = true;
  return out;
}
const CASE = new Set(["\u064B", "\u064C", "\u064D", "\u064E", "\u064F", "\u0650", "\u0652"]);
function vowelsFit(txt, term) {
  const a = marksOf(txt), b = marksOf(term);
  if (a.length !== b.length) return false;
  return a.every((x, i) => [...x.m].every(c => b[i].m.has(c) || (x.end && CASE.has(c))));
}
function glossFor(txt) {
  const c = glossByPlain[strip(txt)]; if (!c) return null;
  if (c.length === 1) return c[0];
  const norm = s => s.replace(/ـ/g, "").replace(/\s+/g, " ").trim();
  const exact = c.find(g => norm(g.arabic) === norm(txt)); if (exact) return exact;
  const fit = c.filter(g => vowelsFit(txt, g.arabic));
  return fit.length && fit.every(g => g.translit === fit[0].translit) ? fit[0] : null; // spelling variants of one term are fine
}

// :::note / :::rule / :::question / :::summary callouts -> alert-style boxes
const CALL = { note: ["#009688", "mdi-information"], rule: ["#6200EE", "mdi-head-snowflake"], question: ["#795548", "mdi-head-question"], summary: ["#1976D2", "mdi-text-box-check"] };
function callouts(md) {
  return md.replace(/^:::(\w+)[ \t]*\n([\s\S]*?)^:::[ \t]*$/gm, (_, k, body) => {
    const [c, ic] = CALL[k] || CALL.note, inner = marked.parse(body);
    let html = inner;
    if (k === "question") { // first paragraph = the question (visible), the rest = the answer (hidden)
      const [q, ...rest] = body.trim().split(/\n\s*\n/);
      html = marked.parse(q) + (rest.length ? `<details class="reveal"><summary>Show answer</summary>${marked.parse(rest.join("\n\n"))}</details>` : "");
    }
    return `\n<div class="my-5" style="border-left:4px solid ${c};background:${c}18;padding:12px 16px;border-radius:6px;overflow:hidden"><i class="mdi ${ic}" style="color:${c};float:left;margin-right:10px;font-size:1.5em"></i>${html}</div>\n`;
  });
}
// ^[note] inline footnotes -> superscript number (hover shows the note) + numbered Notes list at the end.
const FN = /\^\[((?:[^\[\]]|\[[^\]]*\])*)\]/g;
function footnotes(md) {
  const notes = [];
  md = md.replace(FN, (_, t) => {
    const n = notes.push(t.trim()), plain = t.replace(/[*_`]/g, "").replace(/"/g, "&quot;").trim();
    return `<sup class="fn"><a id="fnref-${n}" data-fn="${n}" title="${plain}">${n}</a></sup>`;
  });
  return { md, notes };
}
function renderLesson(raw) {
  const { md, notes } = footnotes(raw);
  let html = marked.parse(callouts(md));
  html = html.replace(/<p><strong>Objective:<\/strong>([\s\S]*?)<\/p>/, '<div class="objective"><strong>Objective:</strong>$1</div>');
  html = html.replace(/(<h2[^>]*>Sources<\/h2>)([\s\S]*)$/, '$1<div class="sources">$2</div>');
  html = html.replace(/(<h2[^>]*>(?:Matn|Khul[^<]*)<\/h2>)([\s\S]*?)(?=<h2|$)/g, '$1<div class="rtl-block" dir="rtl" lang="ar">$2</div>');
  if (notes.length) html += `<h2 id="notes">Notes</h2><ol class="notes" dir="ltr">${notes.map((t, i) =>
    `<li id="fn-${i + 1}">${marked.parseInline(t)} <a class="fnback" data-fnref="${i + 1}" title="Back to text">↩</a></li>`).join("")}</ol>`;
  return html;
}
// Footnote links: scroll instead of using #hash (the app routes on location.hash).
function fnClick(e) {
  const a = e.target.closest?.("a[data-fn],a[data-fnref]"); if (!a) return;
  e.preventDefault();
  const el = document.getElementById(a.dataset.fn ? "fn-" + a.dataset.fn : "fnref-" + a.dataset.fnref);
  if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("fn-hit"); setTimeout(() => el.classList.remove("fn-hit"), 1500); }
}
// A run like "مُسْلِمُونَ، مُسْلِمِينَ" in English text is a list of terms, not a sentence: split it so each item
// is isolated and the items read left to right. Clauses starting with وَ/فَ mean a sentence, which stays whole.
const LSEP = /\s*،\s*/;
function listItems(s) {
  const it = s.split(LSEP);
  // A وَ/فَ start marks a clause only in a multi-word item: single words like فَرَس are list items.
  return it.length > 1 && it.every(x => { const w = x.split(/\s+/).length; return x && w <= 3 && !(w > 1 && /^[وف]/.test(x)); }) ? it : null;
}
// In English text, a run with unbalanced parens (e.g. "لَمْ (قَامَ ... يَرْكَبْ" before a ")" outside it) is two
// phrases joined by a paren: split it so the parens stay in the LTR text and each phrase gets its own RTL span.
function parenPieces(s) {
  if ((s.match(/\(/g) || []).length === (s.match(/\)/g) || []).length) return null;
  return s.split(/(\s*[()]\s*)/).filter(Boolean);
}
// Wrap Arabic runs in .ar spans; those matching a glossary term get tooltip data.
// Inside RTL blocks, isolate runs of Latin/digits (refs like "(Bu p.18)") so they keep LTR order.
function ltr(f, t, rtl) {
  if (!t) return;
  if (!rtl || !/[A-Za-z0-9]/.test(t)) return f.append(t);
  const m = t.match(/^(\s*)([\s\S]*?)(\s*)$/), s = document.createElement("span");
  s.dir = "ltr"; s.className = "lt"; s.textContent = m[2]; f.append(m[1], s, m[3]);
}
function styleArabic(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n =>
    n.parentElement.closest(".ar,.diagram,svg,textarea,script,style") || !(AR.lastIndex = 0, AR.test(n.data)) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  for (const n of nodes) {
    AR.lastIndex = 0; const rtl = !!n.parentElement.closest(".rtl-block");
    const f = document.createDocumentFragment(); let last = 0, m;
    while ((m = AR.exec(n.data))) {
      ltr(f, n.data.slice(last, m.index), rtl);
      const pieces = (!rtl && parenPieces(m[0])) || [m[0]];
      for (const p of pieces) {
        if (/^\s*[()]\s*$/.test(p)) { f.append(p); continue; }
        const items = (!rtl && listItems(p)) || [p];
        items.forEach((txt, i) => {
          if (i) f.append("، ");
          const s = document.createElement("span"); s.className = "ar"; s.lang = "ar"; s.dir = "rtl"; s.textContent = txt;
          if (!rtl && txt.split(/\s+/).length <= 4) s.classList.add("ar-short");
          const g = glossFor(txt); if (g) { s.classList.add("gl"); s.dataset.g = g.arabic; }
          f.append(s);
        });
      }
      last = m.index + m[0].length;
    }
    ltr(f, n.data.slice(last), rtl); n.replaceWith(f);
  }
  root.querySelectorAll("td,th").forEach(c => c.classList.toggle("ar-only", !!c.querySelector(".ar") && !/[A-Za-z]/.test(c.textContent)));
}

createApp({
  setup() {
    const manifest = ref([]), route = ref(location.hash), drawer = ref(null);
    const progress = ref(load("nahw.progress", {})), missed = ref(load("nahw.missed", {}));
    const rd = ref(null), rdFull = ref(false), sel = ref(null), lessonHtml = ref(""), quiz = ref(null), title = ref("Nahw Made Easy");
    const ans = reactive({}), checked = ref(false), shortSelf = reactive({}), tip = reactive({ show: false, x: 0, y: 0, g: null });
    const dark = ref(load("nahw.dark", matchMedia("(prefers-color-scheme: dark)").matches));
    const parts = computed(() => route.value.split("/")), kind = computed(() => parts.value[1] || "home"), id = computed(() => parts.value[2]);
    const cur = computed(() => manifest.value.find(x => x.id === id.value));
    const missedCount = computed(() => Object.keys(missed.value).length);
    // Search (web/search.js): #/search/<q>; results link to #/lesson/<id>/<q> and #/read/<id>/<q>, which highlight q.
    const dec = s => { try { return decodeURIComponent(s || ""); } catch { return s || ""; } };
    const sq = ref(""), sqD = ref(""), sKind = ref("all"), sIdx = ref(null), sProg = ref(0), hlN = ref(0), hlI = ref(0);
    const sRes = computed(() => sIdx.value && SEARCH.run(sIdx.value, sqD.value, sKind.value));
    const qEnc = computed(() => encodeURIComponent(sqD.value.trim()));
    const hlQ = computed(() => (kind.value === "lesson" || kind.value === "read") ? dec(parts.value[3]) : "");
    const hlTs = computed(() => SEARCH.terms(hlQ.value));
    const hasReaders = computed(() => manifest.value.some(l => l.reader));
    const hlt = t => SEARCH.hl(t, hlTs.value);
    let sTimer;
    watch(sq, v => {
      clearTimeout(sTimer);
      sTimer = setTimeout(() => {
        sqD.value = v || "";
        const h = "#/search/" + encodeURIComponent((v || "").trim());
        if (kind.value === "search" && location.hash !== h) { history.replaceState(null, "", h); }
      }, 200);
    });
    async function ensureIdx() {
      if (!sIdx.value) sIdx.value = markRaw(await SEARCH.index(manifest.value, glossary, (d, t) => { sProg.value = Math.round(100 * d / t); }));
    }
    function hlGo(d) {
      const els = [...document.querySelectorAll(".hl-t")]; hlN.value = els.length; if (!els.length) return;
      hlI.value = d === null ? 0 : (hlI.value + d + els.length) % els.length;
      els.forEach(e => e.classList.remove("hl-cur")); const e = els[hlI.value]; e.classList.add("hl-cur");
      e.scrollIntoView({ block: "center", behavior: d === null ? "auto" : "smooth" });
    }
    const hlClear = () => { location.hash = "#/" + kind.value + "/" + id.value; };
    const groups = computed(() => { const g = {}; manifest.value.forEach(l => (g[l.lesson.split("/")[1]] ??= []).push(l)); return g; });
    const bookName = b => BOOKS[b] || b;
    const bookDone = ls => ls.filter(l => progress.value[l.id]).length;
    const key = it => `${it._id}|${it._i}`;
    function isOk(it) {
      if (it.type === "mcq" || it.type === "truefalse") return ans[key(it)] === it.answer;
      if (it.type === "classify") return it.items.every((s, j) => ans[key(it) + "|" + j] === s.category);
      return shortSelf[key(it)] === true;
    }
    const score = computed(() => {
      if (!checked.value || !quiz.value) return null;
      const g = quiz.value.filter(it => it.type !== "short"); return { c: g.filter(isOk).length, n: g.length, s: quiz.value.length - g.length };
    });

    const getQuiz = async l => quizCache[l.id] ??= await (await fetch("../" + l.quiz, NC)).json();
    function reset() { Object.keys(ans).forEach(k => delete ans[k]); Object.keys(shortSelf).forEach(k => delete shortSelf[k]); checked.value = false; }
    let goSeq = 0;
    async function go() {
      const seq = ++goSeq, stale = () => seq !== goSeq; // a slower fetch from an earlier route must not overwrite this one
      reset(); quiz.value = null; rd.value = null; lessonHtml.value = "";
      if (!manifest.value.length) return;
      if (kind.value === "lesson" && cur.value) {
        title.value = cur.value.title;
        const md = await (await fetch("../" + cur.value.lesson, NC)).text(); if (stale()) return;
        lessonHtml.value = renderLesson(md.replace(/\r\n/g, "\n"));
      } else if (kind.value === "read" && cur.value && cur.value.reader) {
        title.value = "Matn: " + cur.value.title; sel.value = null; rdFoc.value = null;
        const d = await (await fetch("../" + cur.value.reader, NC)).json(); if (stale()) return;
        d.sections.forEach(sc => { sc.toks = tokens(sc.words); sc.words.forEach(w => w._hit = SEARCH.wordHit(w, hlTs.value)); });
        rd.value = d;
      } else if (kind.value === "quiz" && cur.value) {
        title.value = "Quiz: " + cur.value.title;
        const l = cur.value, q = await getQuiz(l); if (stale()) return;
        quiz.value = q.items.map((it, i) => ({ ...it, _id: l.id, _i: i }));
      } else if (kind.value === "search") {
        title.value = "Search";
        const q = dec(parts.value[2]);
        if (q) { if (q !== sq.value) { sq.value = q; sqD.value = q; } }
        else if (sq.value) history.replaceState(null, "", "#/search/" + encodeURIComponent(sq.value.trim()));
        ensureIdx();
      } else if (kind.value === "review") {
        title.value = "Review missed"; const items = [];
        for (const k of Object.keys(missed.value)) {
          const [lid, i] = k.split("|"), l = manifest.value.find(x => x.id === lid);
          if (l) { const q = await getQuiz(l); if (q.items[i]) items.push({ ...q.items[i], _id: lid, _i: +i }); }
        }
        if (stale()) return;
        quiz.value = items;
      } else title.value = "Nahw Made Easy";
      await nextTick(); if (stale()) return;
      const el = document.querySelector(".lesson");
      if (el && kind.value !== "search") { if (kind.value === "lesson" && cur.value) fixLinks(el, cur.value.lesson); await renderDiagrams(el, dark.value); if (stale()) return; styleArabic(el); }
      if (el && kind.value === "lesson" && hlTs.value.length) SEARCH.mark(el, hlTs.value);
      await styleRd(); scrollTo(0, 0);
      hlN.value = 0; if (hlTs.value.length) hlGo(null);
    }
    // Relative links to other lessons' .md files -> in-app routes
    function fixLinks(root, base) {
      for (const a of root.querySelectorAll('a[href$=".md"]')) {
        const path = new URL(a.getAttribute("href"), "http://x/" + base).pathname.slice(1);
        const l = manifest.value.find(x => x.lesson === path);
        if (l) a.setAttribute("href", "#/lesson/" + l.id);
      }
    }
    async function styleRd() { await nextTick(); document.querySelectorAll(".rd-style").forEach(styleArabic); }
    watch([rdFull, sel], styleRd, { flush: "post" });
    watch(rdFull, async () => { await styleRd(); if (hlTs.value.length) hlGo(null); });
    // Style Arabic first, then highlight inside the styled spans (marks must not split an Arabic run).
    watch(sRes, async v => { await nextTick(); document.querySelectorAll(".s-res .s-html").forEach(e => { styleArabic(e); if (v) SEARCH.mark(e, v.ts); }); }, { flush: "post" });
    const readers = computed(() => manifest.value.filter(l => l.reader));
    const rdNav = computed(() => { const i = readers.value.findIndex(l => l.id === id.value); return { prev: readers.value[i - 1], next: readers.value[i + 1] }; });
    const rdFlags = computed(() => rd.value ? rd.value.sections.reduce((n, s) => n + s.words.filter(w => w.flag).length, 0) : 0);
    const rdOpen = computed({ get: () => !!sel.value, set: v => { if (!v) sel.value = null; } });
    // Reader words by keyboard: one Tab stop, arrows move (left = next, the text is right to left), Enter/Space open, Esc closes.
    const rdFoc = ref(null), rdTab = computed(() => rdFoc.value || rd.value?.sections.find(sc => sc.toks.length)?.toks[0].w);
    function rdPick(w) { rdFoc.value = w; sel.value = w; }
    function rdKey(e, w) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const step = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
      if (step) {
        const els = [...document.querySelectorAll(".rd-w")], ws = rd.value.sections.flatMap(sc => sc.toks.map(t => t.w));
        const i = els.indexOf(e.currentTarget) + step;
        if (els[i]) { rdFoc.value = ws[i]; if (sel.value) sel.value = ws[i]; els[i].focus(); }
      } else if (e.key === "Enter" || e.key === " ") rdPick(w);
      else if (e.key === "Escape") sel.value = null;
      else return;
      e.preventDefault();
    }
    addEventListener("hashchange", () => { route.value = location.hash; });
    // "/" opens search (or focuses its box) unless typing somewhere.
    addEventListener("keydown", e => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
      e.preventDefault();
      if (kind.value === "search") document.querySelector(".search-page input")?.focus(); else location.hash = "#/search/";
    });
    watch(route, go);
    onMounted(async () => {
      manifest.value = (await (await fetch("../quizzes/manifest.json", NC)).json()).lessons;
      try { glossary = await (await fetch("../glossary.json", NC)).json(); Object.values(glossary).forEach(g => (glossByPlain[strip(g.arabic)] ??= []).push(g)); } catch {}
      go();
    });
    watch(dark, async v => { save("nahw.dark", v); await nextTick(); const el = document.querySelector(".lesson"); if (el && window.mermaid) { await drawAll(el, v); styleArabic(el); } });
    watch([quiz, checked], async () => { await nextTick(); const el = document.querySelector(".quiz"); if (el) styleArabic(el); });

    function check() {
      checked.value = true; const m = { ...missed.value }; let c = 0, n = 0;
      quiz.value.forEach(it => { if (it.type === "short") return; n++; if (isOk(it)) { c++; delete m[key(it)]; } else m[key(it)] = 1; });
      missed.value = m; save("nahw.missed", m);
      if (kind.value === "quiz") {
        const p = { ...progress.value }, r = p[id.value] || { best: 0, attempts: 0 }, pct = n ? Math.round(100 * c / n) : 100;
        p[id.value] = { best: Math.max(r.best, pct), last: pct, attempts: r.attempts + 1 }; progress.value = p; save("nahw.progress", p);
      }
      scrollTo({ top: 0, behavior: "smooth" });
    }
    function selfGrade(it, v) { shortSelf[key(it)] = v; const m = { ...missed.value }; v ? delete m[key(it)] : (m[key(it)] = 1); missed.value = m; save("nahw.missed", m); }
    function hover(e) {
      const t = e.target.closest?.(".gl"); if (!t) { tip.show = false; return; }
      const r = t.getBoundingClientRect(); tip.g = glossary[t.dataset.g]; tip.x = Math.min(r.left, innerWidth - 280); tip.y = r.bottom + 6; tip.show = !!tip.g;
    }
    return { manifest, drawer, progress, missedCount, lessonHtml, quiz, title, ans, checked, shortSelf, tip, dark, kind, id, cur, groups, score, rd, rdFull, sel, rdOpen, rdTab, rdPick, rdKey, rdNav, rdFlags, marks, arCell, markerBoxes, bidiWrap, noteHtml, check, selfGrade, isOk, key, hover, bookName, bookDone, fnClick, sq, sqD, sKind, sIdx, sProg, sRes, qEnc, hlTs, hlQ, hlN, hlI, hlGo, hlClear, hlt, hasReaders };
  },
  template: `
<v-app :theme="dark ? 'dark' : 'light'">
  <v-app-bar color="primary" density="comfortable">
    <v-app-bar-nav-icon @click="drawer = !drawer"></v-app-bar-nav-icon>
    <v-app-bar-title class="app-title"><a href="#/" style="color:inherit;text-decoration:none">Nahw Made Easy</a></v-app-bar-title>
    <v-chip v-if="missedCount" size="small" class="mr-2" href="#/review" prepend-icon="mdi-history">{{ missedCount }}<span class="d-none d-sm-inline">&nbsp;to review</span></v-chip>
    <v-btn icon href="#/search/" title="Search (/)"><v-icon>mdi-magnify</v-icon></v-btn>
    <v-btn icon @click="dark = !dark"><v-icon>{{ dark ? 'mdi-weather-sunny' : 'mdi-weather-night' }}</v-icon></v-btn>
  </v-app-bar>
  <v-navigation-drawer v-model="drawer" width="320">
    <v-list density="compact" nav>
      <v-list-item prepend-icon="mdi-home" title="Home" href="#/"></v-list-item>
      <v-list-item prepend-icon="mdi-magnify" title="Search" href="#/search/" :active="kind === 'search'"></v-list-item>
      <v-list-item prepend-icon="mdi-history" :title="'Review missed (' + missedCount + ')'" href="#/review" :disabled="!missedCount"></v-list-item>
      <template v-for="(ls, book) in groups" :key="book">
        <v-list-subheader class="text-uppercase">{{ bookName(book) }}</v-list-subheader>
        <v-list-item v-for="l in ls" :key="l.id" :href="'#/lesson/' + l.id" :active="id === l.id" :title="l.title">
          <template #prepend><v-icon :color="progress[l.id] ? 'success' : undefined">{{ progress[l.id] ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon></template>
        </v-list-item>
      </template>
    </v-list>
  </v-navigation-drawer>
  <v-navigation-drawer v-if="kind === 'read'" v-model="rdOpen" :location="$vuetify.display.smAndDown ? 'bottom' : 'end'" width="360" :temporary="$vuetify.display.smAndDown" :scrim="false" class="rd-sheet">
    <div v-if="sel" class="rd-drawer rd-style pa-4">
      <v-btn icon="mdi-close" variant="text" size="small" class="float-right" @click="sel = null"></v-btn>
      <div class="rd-big notranslate" translate="no" v-html="sel.ar"></div>
      <div class="rd-gloss" v-html="bidiWrap(sel.gloss || '—')"></div>
      <div v-html="markerBoxes(sel)"></div>
      <div class="text-overline mt-3">Iʿrāb</div>
      <div v-html="bidiWrap(sel.irab || 'No analysis available.')"></div>
    </div>
  </v-navigation-drawer>
  <v-main @mouseover="hover" @click="hover" @mouseleave="tip.show=false">
    <v-container>
      <div v-if="kind === 'home' || !manifest.length" class="lesson">
        <h1>Nahw Made Easy</h1>
        <p class="text-medium-emphasis">Read a lesson, take its quiz, then review what you missed.</p>
        <section v-for="(ls, book) in groups" :key="book" class="mb-6">
          <h2 class="mb-1">{{ bookName(book) }}</h2>
          <div class="text-medium-emphasis mb-2">{{ bookDone(ls) }} / {{ ls.length }} quizzes taken</div>
          <v-progress-linear :model-value="100 * bookDone(ls) / ls.length" height="8" rounded color="success" class="mb-4"></v-progress-linear>
          <v-card v-for="l in ls" :key="l.id" class="mb-3" variant="outlined">
            <v-card-item>
              <template #prepend><v-icon :color="progress[l.id] ? 'success' : undefined">{{ progress[l.id] ? 'mdi-check-circle' : 'mdi-circle-outline' }}</v-icon></template>
              <v-card-title class="text-wrap">{{ l.title }}</v-card-title>
              <v-card-subtitle>{{ progress[l.id] ? 'best ' + progress[l.id].best + '% · ' + progress[l.id].attempts + ' attempt(s)' : 'not attempted' }}</v-card-subtitle>
            </v-card-item>
            <v-card-actions><v-btn :href="'#/lesson/' + l.id" color="primary" variant="tonal">Lesson</v-btn><v-btn :href="'#/quiz/' + l.id" variant="text">Quiz</v-btn><v-btn v-if="l.reader" :href="'#/read/' + l.id" variant="text" prepend-icon="mdi-book-open-page-variant">Matn</v-btn></v-card-actions>
          </v-card>
        </section>
      </div>
      <div v-else-if="kind === 'search'" class="lesson search-page">
        <h1>Search</h1>
        <v-text-field v-model="sq" autofocus clearable prepend-inner-icon="mdi-magnify" variant="outlined" density="comfortable" hide-details
          placeholder="Arabic or English, e.g. كلمة, iʿrāb, predicate" class="mb-2" @click:clear="sq = ''"></v-text-field>
        <v-chip-group v-model="sKind" mandatory selected-class="text-primary" class="mb-1">
          <v-chip value="all" filter variant="outlined">All</v-chip><v-chip value="lesson" filter variant="outlined">Lessons</v-chip>
          <v-chip v-if="hasReaders" value="matn" filter variant="outlined">Matn</v-chip>
        </v-chip-group>
        <template v-if="!sIdx"><v-progress-linear :model-value="sProg" color="primary" rounded class="my-2"></v-progress-linear><p class="text-medium-emphasis">Loading lessons…</p></template>
        <p v-else-if="!sRes" class="text-medium-emphasis text-body-2">Type a word of two letters or more. Ḥarakāt, hamza seats and transliteration marks are ignored (كلمة finds الكَلِمَةُ, irab finds iʿrāb). With several words, a section must contain all of them.</p>
        <div v-else class="s-res" :key="sRes.ts.join(' ') + '|' + sKind">
          <p class="text-medium-emphasis mb-3">{{ sRes.n ? sRes.n + ' matching section' + (sRes.n > 1 ? 's' : '') + ' in ' + sRes.m + ' lesson' + (sRes.m > 1 ? 's' : '') : (sRes.gloss.length ? 'No matches in lessons.' : 'No matches.') }}</p>
          <v-card v-if="sRes.gloss.length" variant="tonal" class="mb-4">
            <v-card-title class="text-subtitle-1">Glossary</v-card-title>
            <v-card-text><component :is="x.lid ? 'a' : 'div'" v-for="x in sRes.gloss" :key="x.g.arabic" class="s-gl s-html" :href="x.lid ? '#/lesson/' + x.lid + '/' + qEnc : undefined" v-html="x.html"></component></v-card-text>
          </v-card>
          <v-card v-for="r in sRes.lessons" :key="r.l.id" variant="outlined" class="mb-3">
            <v-card-item>
              <v-card-title class="text-wrap"><a :href="'#/lesson/' + r.l.id + '/' + qEnc" class="s-title s-html" v-html="r.title"></a></v-card-title>
              <v-card-subtitle>{{ bookName(r.l.book) }}<template v-if="r.nl"> · {{ r.nl }} in lesson</template><template v-if="r.nm"> · {{ r.nm }} in matn</template></v-card-subtitle>
            </v-card-item>
            <v-card-text class="pt-0">
              <a v-for="(s, i) in r.lesson" :key="'l' + i" class="s-hit" :href="'#/lesson/' + r.l.id + '/' + qEnc"><span class="s-head s-html" v-html="s.head"></span><span class="s-html" v-html="s.html"></span></a>
              <a v-for="(s, i) in r.matn" :key="'m' + i" class="s-hit" :href="'#/read/' + r.l.id + '/' + qEnc"><span class="s-head">Matn</span>
                <span v-if="s.ar" class="s-html s-mar rtl-block notranslate" translate="no" dir="rtl" lang="ar" v-html="s.ar"></span>
                <span v-if="s.tr" class="s-html s-blk" v-html="s.tr"></span>
                <span v-for="(w, j) in s.words" :key="j" class="s-html s-blk" v-html="w.ar + ' — ' + w.gloss"></span></a>
              <a v-if="r.nl > r.lesson.length" class="s-more" :href="'#/lesson/' + r.l.id + '/' + qEnc">+{{ r.nl - r.lesson.length }} more in the lesson</a>
              <a v-if="r.nm > r.matn.length" class="s-more" :href="'#/read/' + r.l.id + '/' + qEnc">+{{ r.nm - r.matn.length }} more in the matn</a>
            </v-card-text>
          </v-card>
        </div>
      </div>
      <div v-else-if="kind === 'lesson'" class="lesson">
        <div v-html="lessonHtml" @click="fnClick"></div>
        <v-btn v-if="cur" :href="'#/quiz/' + cur.id" color="primary" size="large" class="mt-6" prepend-icon="mdi-pencil">Test yourself</v-btn>
        <v-btn v-if="cur && cur.reader" :href="'#/read/' + cur.id" size="large" variant="tonal" class="mt-6 ml-2" prepend-icon="mdi-book-open-page-variant">Read the matn</v-btn>
      </div>
      <div v-else-if="kind === 'read'" class="lesson reader">
        <template v-if="rd">
          <h1>{{ rd.title }}</h1>
          <div v-if="rd.eyebrow || rd.subtitle" class="text-medium-emphasis">{{ rd.eyebrow }} {{ rd.subtitle }}</div>
          <div class="d-flex align-center flex-wrap ga-3 my-3">
            <span class="text-subtitle-1">Matn reader</span>
            <v-chip v-if="rdFlags" size="small" color="warning" variant="tonal">⚑ {{ rdFlags }} uncertain</v-chip>
            <v-btn-toggle v-model="rdFull" mandatory density="compact" color="primary" variant="outlined" divided>
              <v-btn :value="false">Manuscript</v-btn><v-btn :value="true">Full iʿrāb</v-btn>
            </v-btn-toggle>
            <v-btn :href="'#/lesson/' + id" variant="text" size="small" prepend-icon="mdi-arrow-left">Lesson</v-btn>
          </div>
          <div v-if="!rdFull" class="rd-ms rd-style">
            <p class="text-medium-emphasis text-body-2"><span class="rd-hint-touch">Tap a word for its meaning and iʿrāb.</span><span class="rd-hint-mouse">Click a word for its meaning and iʿrāb. Keyboard: Tab to the text, ← → to move, Enter to open.</span></p>
            <div v-for="(sc, i) in rd.sections" :key="i" class="rd-sec">
              <div class="rd-line notranslate" translate="no" dir="rtl" lang="ar"><template v-for="(t, j) in sc.toks" :key="j">{{ t.lead }}<span class="rd-w" :class="{ active: sel === t.w, 'hit hl-t': t.w._hit }" role="button" :tabindex="rdTab === t.w ? 0 : -1" @click="rdPick(t.w)" @keydown="rdKey($event, t.w)">{{ t.w.ar }}<sup v-for="m in marks(t.w)" :key="m.key" class="mk" :class="m.cls">{{ m.sym }}</sup></span>{{ t.p }}{{ ' ' }}</template></div>
              <div class="rd-tr text-medium-emphasis" v-html="hlt(sc.translation)"></div>
            </div>
          </div>
          <div v-else class="rd-full rd-style">
            <div v-for="(sc, i) in rd.sections" :key="i" class="rd-sec">
              <div class="rd-tr text-medium-emphasis mb-2" v-html="hlt(sc.translation)"></div>
              <table class="rd-tbl"><thead><tr><th>Word</th><th>Gloss</th><th>Iʿrāb</th></tr></thead><tbody>
                <tr v-for="(w, j) in sc.words.filter(x => !x.punct)" :key="j" :class="{ 'hit hl-t': w._hit }">
                  <td class="rd-ar-cell notranslate" translate="no"><span class="ar-raw" v-html="arCell(w)"></span></td>
                  <td class="rd-gl" v-html="bidiWrap(w.gloss || '—')"></td>
                  <td class="rd-ir" v-html="bidiWrap(w.irab || '') + markerBoxes(w)"></td>
                </tr></tbody></table>
            </div>
          </div>
          <div v-if="rd.vocab && rd.vocab.length" class="rd-style mt-6"><h2>Vocabulary</h2>
            <div v-for="(v, i) in rd.vocab" :key="i" class="d-flex ga-3 mb-1"><span v-html="v.ar" style="min-width:90px"></span><span v-html="noteHtml(v.note)"></span></div></div>
          <div class="rd-navrow mt-8">
            <v-btn v-if="rdNav.prev" :href="'#/read/' + rdNav.prev.id" variant="tonal" prepend-icon="mdi-chevron-left" class="rd-navbtn rd-prev"><span dir="ltr" class="notranslate" v-html="bidiWrap(rdNav.prev.title)"></span></v-btn>
            <v-btn v-if="rdNav.next" :href="'#/read/' + rdNav.next.id" variant="tonal" append-icon="mdi-chevron-right" class="rd-navbtn rd-next"><span dir="ltr" class="notranslate" v-html="bidiWrap(rdNav.next.title)"></span></v-btn>
          </div>
        </template>
        <p v-else-if="cur && !cur.reader">No reader for this lesson.</p>
      </div>
      <div v-else class="lesson quiz">
        <h1>{{ title }}</h1>
        <p v-if="quiz && !quiz.length">Nothing to review.</p>
        <v-alert v-if="score" type="info" variant="tonal" class="my-4" prominent>
          Score: <b>{{ score.c }}/{{ score.n }}</b> ({{ score.n ? Math.round(100*score.c/score.n) : 100 }}%)<span v-if="score.s"> + {{ score.s }} self-graded</span>
          <template #append><v-btn href="#/" variant="text">Home</v-btn></template>
        </v-alert>
        <v-card v-for="(it, n) in quiz" :key="key(it)" class="mb-4" variant="outlined" :color="checked && it.type !== 'short' ? (isOk(it) ? 'success' : 'error') : undefined">
          <v-card-text class="text-high-emphasis">
            <div class="text-subtitle-1 mb-2"><b>{{ n + 1 }}.</b> {{ it.q }}</div>
            <v-radio-group v-if="it.type === 'mcq'" v-model="ans[key(it)]" :disabled="checked" hide-details>
              <v-radio v-for="(c, i) in it.choices" :key="i" :value="i" :label="(checked && i === it.answer ? '✓ ' : '') + c" :class="checked && i === it.answer ? 'font-weight-bold' : ''"></v-radio>
            </v-radio-group>
            <v-radio-group v-else-if="it.type === 'truefalse'" v-model="ans[key(it)]" :disabled="checked" hide-details inline>
              <v-radio :value="true" :label="(checked && it.answer === true ? '✓ ' : '') + 'True'"></v-radio><v-radio :value="false" :label="(checked && it.answer === false ? '✓ ' : '') + 'False'"></v-radio>
            </v-radio-group>
            <div v-else-if="it.type === 'classify'">
              <div v-for="(s, j) in it.items" :key="j" class="d-flex align-center flex-wrap mb-1">
                <span class="mr-3" style="min-width:140px">{{ s.text }}</span>
                <v-chip-group v-model="ans[key(it) + '|' + j]" :disabled="checked" selected-class="text-primary">
                  <v-chip v-for="(c, k) in it.categories" :key="k" :value="k" filter variant="outlined">{{ c }}</v-chip>
                </v-chip-group>
                <v-icon v-if="checked" :color="ans[key(it) + '|' + j] === s.category ? 'success' : 'error'" class="ml-2">{{ ans[key(it) + '|' + j] === s.category ? 'mdi-check' : 'mdi-close' }}</v-icon>
                <span v-if="checked && ans[key(it) + '|' + j] !== s.category" class="ml-2 text-medium-emphasis">→ {{ it.categories[s.category] }}</span>
              </div>
            </div>
            <v-textarea v-else v-model="ans[key(it)]" :disabled="checked" rows="2" auto-grow variant="outlined" label="Your answer" hide-details></v-textarea>
            <div v-if="checked" class="mt-3">
              <v-alert v-if="it.type === 'short'" type="success" variant="tonal" density="compact" class="mb-2"><b>Model answer:</b> {{ it.model_answer }}</v-alert>
              <div v-if="it.type === 'short'" class="mb-2">
                <v-btn size="small" color="success" :variant="shortSelf[key(it)] === true ? 'flat' : 'outlined'" class="mr-2" @click="selfGrade(it, true)">I got it</v-btn>
                <v-btn size="small" color="error" :variant="shortSelf[key(it)] === false ? 'flat' : 'outlined'" @click="selfGrade(it, false)">Missed it</v-btn>
              </div>
              <div class="text-body-2">{{ it.explanation }} <i class="text-medium-emphasis">({{ it.ref }})</i></div>
            </div>
          </v-card-text>
        </v-card>
        <v-btn v-if="quiz && quiz.length && !checked" color="primary" size="large" @click="check">Check answers</v-btn>
        <v-btn v-if="cur && kind === 'quiz'" :href="'#/lesson/' + cur.id" variant="text" class="ml-2">Back to lesson</v-btn>
      </div>
    </v-container>
    <div v-if="hlTs.length && (kind === 'lesson' || kind === 'read')" class="hl-bar elevation-4">
      <span class="hl-q">{{ hlN ? (hlI + 1) + ' / ' + hlN : 'No matches' }}: <b dir="auto">{{ hlQ }}</b></span>
      <v-btn icon="mdi-chevron-up" size="small" variant="text" :disabled="!hlN" @click="hlGo(-1)" title="Previous"></v-btn>
      <v-btn icon="mdi-chevron-down" size="small" variant="text" :disabled="!hlN" @click="hlGo(1)" title="Next"></v-btn>
      <v-btn icon="mdi-format-list-bulleted" size="small" variant="text" :href="'#/search/' + encodeURIComponent(hlQ)" title="Back to results"></v-btn>
      <v-btn icon="mdi-close" size="small" variant="text" @click="hlClear" title="Clear highlights"></v-btn>
    </div>
    <div v-if="tip.show" class="tip" :style="{left: tip.x + 'px', top: tip.y + 'px'}"><span class="ar">{{ tip.g.arabic }}</span><br><b>{{ tip.g.translit }}</b>: {{ tip.g.meaning }}</div>
  </v-main>
</v-app>`
}).use(Vuetify.createVuetify()).mount("#app");
