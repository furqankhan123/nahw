// Search over lessons, matn readers and the glossary. Matching ignores case, Arabic ḥarakāt and hamza
// seats, Latin diacritics and ʿ/ʾ, so "irab", "i'rab" and "iʿrāb" all match, and كلمة matches الكَلِمَةُ.
// Shared by the nahw and mantiq apps (same file in both repos).
const SEARCH = (() => {
  const FOLD = { "ة": "ه", "ى": "ي", "ی": "ي", "ہ": "ه", "ھ": "ه", "ۃ": "ه", "ک": "ك", "ٱ": "ا", "ـ": "",
    "ʿ": "", "ʾ": "", "'": "", "’": "", "‘": "", "ʼ": "" };
  const cache = new Map();
  function foldCh(c) {
    if (/\s/.test(c)) return " ";
    return [...c.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()].map(x => FOLD[x] ?? x).join("");
  }
  // Folded text, and (withMap) the index in s of each folded character.
  function fold(s, withMap) {
    let t = "", sp = true; const map = withMap ? [] : null;
    for (let i = 0; i < s.length; i++) {
      let f = cache.get(s[i]); if (f === undefined) cache.set(s[i], f = foldCh(s[i]));
      for (const x of f) {
        if (x === " ") { if (sp) continue; sp = true; } else sp = false;
        t += x; if (map) map.push(i);
      }
    }
    return { t, map };
  }
  const MIN = 2; // shorter terms (single letters) would match nearly everything
  const terms = q => [...new Set(fold(q || "").t.split(" ").filter(x => x.length >= MIN))];
  const has = (f, ts) => ts.every(x => f.includes(x));
  const any = (f, ts) => ts.some(x => f.includes(x));
  const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  // Arabic letters and marks (not Arabic punctuation): a match inside an Arabic word is widened to the whole
  // word, since a highlight that splits a word breaks its letter joining.
  const ARW = /[\u0610-\u061A\u0620-\u065F\u066E-\u06D3\u06D5-\u06ED\u06FA-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  // [start, end) ranges in s of every term match; the end takes in trailing ḥarakāt.
  function ranges(s, ts) {
    const { t, map } = fold(s, true), r = [];
    for (const x of ts) for (let k = t.indexOf(x); k >= 0; k = t.indexOf(x, k + 1)) {
      let a = map[k], b = k + x.length < map.length ? map[k + x.length] : s.length;
      if (ARW.test(s[a])) { while (a > 0 && ARW.test(s[a - 1])) a--; while (b < s.length && ARW.test(s[b])) b++; }
      r.push([a, b]);
    }
    r.sort((a, b) => a[0] - b[0]);
    const m = []; for (const x of r) { const l = m[m.length - 1]; l && x[0] <= l[1] ? l[1] = Math.max(l[1], x[1]) : m.push([...x]); }
    return m;
  }
  // Escaped HTML with <mark> around matches.
  function hl(s, ts) {
    s = String(s || ""); if (!ts || !ts.length) return esc(s);
    let out = "", last = 0;
    for (const [a, b] of ranges(s, ts)) { out += esc(s.slice(last, a)) + '<mark class="hl">' + esc(s.slice(a, b)) + "</mark>"; last = b; }
    return out + esc(s.slice(last));
  }
  // A window of text around the first match, highlighted.
  function snippet(s, ts, before = 70, after = 140) {
    const r = ranges(s, ts); if (!r.length) return null;
    let a = Math.max(0, r[0][0] - before), b = Math.min(s.length, r[0][1] + after);
    if (a > 0) { const sp = s.indexOf(" ", a); if (sp >= 0 && sp < r[0][0]) a = sp + 1; }
    if (b < s.length) { const sp = s.lastIndexOf(" ", b); if (sp > r[0][1]) b = sp; }
    return (a > 0 ? "… " : "") + esc(s.slice(a, b)) + (b < s.length ? " …" : "");
  }

  // Lesson markdown -> plain-text sections, one per heading.
  function sections(md) {
    md = md.replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "").replace(/```[\s\S]*?```/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "");
    const out = []; let head = "", buf = [];
    const flush = () => {
      const text = buf.join(" ").replace(/\^\[/g, " [").replace(/<[^>]+>/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
        .replace(/[*_`#>|]/g, " ").replace(/\s-{3,}\s/g, " ").replace(/:-+:?|-+:/g, " ").replace(/\s+/g, " ").trim();
      if (text) out.push({ head, text, f: fold(text).t }); buf = [];
    };
    for (let line of md.split("\n")) {
      const h = line.match(/^(#{1,4})\s+(.*)/);
      if (h) { flush(); head = h[1].length === 1 ? "Overview" : h[2].replace(/[*_`]/g, "").trim(); }
      line = line.replace(/^:::\w*\s*$/, "");
      if (line) buf.push(line);
    }
    flush();
    return out;
  }

  let built = null;
  // Fetches every lesson and reader once; onProgress(done, total).
  function index(manifest, glossary, onProgress) {
    return built ??= (async () => {
      const NC = { cache: "no-cache" }, total = manifest.length; let done = 0;
      const lessons = await Promise.all(manifest.map(async l => {
        const [md, rd] = await Promise.all([
          fetch("../" + l.lesson, NC).then(r => r.text()).catch(() => ""),
          l.reader ? fetch("../" + l.reader, NC).then(r => r.json()).catch(() => null) : null]);
        const secs = rd ? rd.sections.map((sc, i) => {
          const words = sc.words.filter(w => !w.punct), ar = sc.words.map(w => w.ar).join(" ").replace(/ ([.:،؛؟!)\]])/g, "$1");
          return { i, ar, tr: sc.translation || "", words, f: fold(ar + " \n " + (sc.translation || "") + " \n " + words.map(w => w.gloss || "").join(" \n ")).t };
        }) : [];
        onProgress && onProgress(++done, total);
        return { l, tf: fold(l.title).t, secs: sections(md), rsecs: secs };
      }));
      const gloss = Object.values(glossary || {}).map(g => ({ g, f: fold(`${g.arabic} \n ${g.translit} \n ${g.meaning}`).t }));
      return { lessons, gloss };
    })();
  }

  // Results for query q (text is escaped, unhighlighted: run mark() over it once rendered): { ts, gloss, lessons: [{ l, lesson: [...], matn: [...], n }], n, m }.
  function run(idx, q, kind = "all") {
    const ts = terms(q); if (!ts.length) return null;
    // Glossary "lesson" may omit a track prefix the manifest id has (mantiq: "27-x" for "mirqat-27-x").
    const lessonOf = id => idx.lessons.find(L => L.l.id === id) || idx.lessons.find(L => L.l.id.endsWith("-" + id));
    const gloss = kind === "matn" ? [] : idx.gloss.filter(x => has(x.f, ts)).slice(0, 24).map(x => ({ g: x.g,
      lid: (lessonOf(x.g.lesson) || {}).l?.id,
      html: `${esc(x.g.arabic)} <b>${esc(x.g.translit)}</b>: ${esc(x.g.meaning)}` }));
    const lessons = []; let n = 0;
    for (const L of idx.lessons) {
      const ls = kind === "matn" ? [] : L.secs.filter(s => has(s.f, ts));
      const ms = kind === "lesson" ? [] : L.rsecs.filter(s => has(s.f, ts));
      if (!ls.length && !ms.length) continue;
      n += ls.length + ms.length;
      lessons.push({ l: L.l, titleHit: has(L.tf, ts), nl: ls.length, nm: ms.length, title: esc(L.l.title),
        lesson: ls.slice(0, 3).map(s => ({ head: esc(s.head), html: snippet(s.text, ts) || esc(s.text.slice(0, 160)) })),
        matn: ms.slice(0, 3).map(s => ({ i: s.i, ar: any(fold(s.ar).t, ts) ? snippet(s.ar, ts, 50, 90) : null,
          tr: any(fold(s.tr).t, ts) ? snippet(s.tr, ts) : null,
          words: s.words.filter(w => w.gloss && any(fold(w.gloss).t, ts)).slice(0, 3).map(w => ({ ar: esc(w.ar), gloss: esc(w.gloss) })) })) });
    }
    lessons.sort((a, b) => b.titleHit - a.titleHit); // stable: course order otherwise
    return { ts, gloss, lessons, n, m: lessons.length };
  }

  // Wrap matches in text nodes under root with <mark class="hl hl-t">; returns the marks.
  function mark(root, ts) {
    if (!ts.length) return [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n =>
      n.parentElement.closest(".diagram,svg,script,style,textarea,mark") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    for (const n of nodes) {
      const r = ranges(n.data, ts); if (!r.length) continue;
      const f = document.createDocumentFragment(); let last = 0;
      for (const [a, b] of r) {
        f.append(n.data.slice(last, a));
        const m = document.createElement("mark"); m.className = "hl hl-t"; m.textContent = n.data.slice(a, b); f.append(m);
        last = b;
      }
      f.append(n.data.slice(last)); n.replaceWith(f);
    }
    // Answers hidden behind "Show answer" open when they hold a match.
    root.querySelectorAll("details").forEach(d => { if (d.querySelector("mark.hl")) d.open = true; });
    return [...root.querySelectorAll("mark.hl")];
  }
  // Does a reader word match (its Arabic or its gloss)?
  const wordHit = (w, ts) => !w.punct && ts.length > 0 && (any(fold(w.ar).t, ts) || (!!w.gloss && any(fold(w.gloss).t, ts)));

  return { fold, terms, hl, index, run, mark, wordHit };
})();
