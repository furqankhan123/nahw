"""Check lesson prose, quiz text and reader glosses against the course's writing rules.

1. Banned calques (scripts/term_map.json 'ban') in lessons, quizzes and reader JSON translation/gloss fields.
2. Commentary books named in prose: Bushra, Nawādir and bare page refs (Bu p., Naw p., Ḥ p., HN p., Rec NN)
   belong in footnotes ^[...], ## Sources and quiz `ref`, never in running text.
3. Source lead-ins ("the matn says", "the ḥāshiyah adds", "the teacher says"): state the point; the footnote or
   `ref` carries the source. Allowed in ## From the ḥāshiyah / ## From the teacher, and as "According to the
   ḥāshiyah" / "According to the teacher" in a quiz item whose ref cites Ḥ / Rec.
Skips ## Matn, ## Khulāṣah, ## Sources and footnotes. Usage: python scripts/check_terms.py [files...]
(reader JSON is scanned only when no files are given)."""
import json, pathlib, re, sys
sys.stdout.reconfigure(encoding="utf-8")
root = pathlib.Path(__file__).resolve().parent.parent
tm = json.loads((root / "scripts" / "term_map.json").read_text(encoding="utf-8"))
allow = re.compile(tm.get("allow") or r"(?!x)x", re.I)  # everyday-English uses of a banned word
bans = [(t["ar"], re.compile(t["ban"], re.I)) for t in tm["terms"] if t["ban"]]
FN = re.compile(r"\^\[(?:[^\[\]]|\[[^\]]*\])*\]")  # ^[...] footnotes, same pattern as web/app.js
EXLABEL = re.compile(r"\b(?:(?:Exercise|Ex\.|Tamr[iī]n|Su[ʾ']?[āa]l|Question)(?: item)?|Item) ?[A-Z]?\d+[a-z]?\s*:", re.I)  # labels the footnote already carries
BOOKS = re.compile(r"\b(?:al-)?Bushra\b|\bNaw[āa]dir\b|\b(?:Bu|Naw|HN)\b|Ḥ ?pp?\. ?\d|\bRec \d")
ATTRIB = re.compile(r"\b[Tt]he (?:matn|ḥāshiyah|khulāṣah|notes?|books?|author|commentar(?:y|ies)|teacher)(?:'s)? "
                    r"(?:says|answers|adds|gives|explains|states|notes|lists|defines|mentions|counts|calls|uses|"
                    r"describes|prefers|holds|points out|stresses|insists|warns|remarks|clarifies|offers|cites|quotes)\b"
                    r"|\b[Aa]ccording to the (?:matn|ḥāshiyah|book|author|teacher)\b")
POSITION = re.compile(r"[Tt]he author(?:'s)? (?:prefers|holds)")  # the author's side in a dispute is content, not a lead-in
SKIP = {"## Matn", "## Khulāṣah", "## Sources"}
SOURCE_SECTIONS = {"## From the ḥāshiyah", "## From the teacher"}
hits = 0


def report(where, m, why):
    global hits
    hits += 1
    print(f"{where}: '{m.group(0)}' ({why})")


def check(where, text, lead_ok=None):
    """lead_ok: None = flag every lead-in; 'all' = skip lead-in check; a regex = lead-ins it matches are allowed."""
    text = FN.sub("", text)
    for ar, rx in bans:
        for m in rx.finditer(allow.sub("", text)): report(where, m, ar)
    for m in BOOKS.finditer(text): report(where, m, "source named in prose; cite it in a footnote")
    for m in EXLABEL.finditer(text): report(where, m, "exercise label in prose; the footnote names the exercise")
    if lead_ok != "all":
        for m in ATTRIB.finditer(text):
            if POSITION.fullmatch(m.group(0)): continue
            if lead_ok is None or not lead_ok.fullmatch(m.group(0)):
                report(where, m, "source lead-in; state the point, cite in a footnote")


def quiz_texts(it):
    yield "q", it.get("q", "")
    yield "explanation", it.get("explanation", "")
    yield "model_answer", it.get("model_answer", "")
    for i, c in enumerate(it.get("choices", [])): yield f"choice {i}", c
    for i, c in enumerate(it.get("categories", [])): yield f"category {i}", c
    for i, x in enumerate(it.get("items", [])): yield f"item {i}", x.get("text", "")


files = [pathlib.Path(f).resolve() for f in sys.argv[1:]] or sorted((root / "lessons").glob("*/*.md")) + sorted((root / "quizzes").glob("*/[0-9]*.json"))
for f in files:
    rel = f.relative_to(root)
    if f.suffix == ".json":
        for k, it in enumerate(json.loads(f.read_text(encoding="utf-8"))["items"], 1):
            ref = it.get("ref", "")
            ok = [w for w, tag in (("ḥāshiyah", "Ḥ"), ("teacher", "Rec")) if tag in ref]
            lead_ok = re.compile("[Aa]ccording to the (?:" + "|".join(ok) + ")") if ok else None
            for field, text in quiz_texts(it):
                check(f"{rel} item {k} {field}", text, lead_ok)
        continue
    section = ""
    for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
        if line.startswith("## "): section = line.strip()
        if section in SKIP: continue
        check(f"{rel}:{n}", line, "all" if section in SOURCE_SECTIONS else None)


# Reader JSON: English `translation` and `gloss` fields (skipped when explicit files are given)
def reader_texts(d):
    for sc in d.get("sections", []):
        yield "translation", sc.get("translation", "")
        for w in sc.get("words", []): yield "gloss " + w.get("ar", ""), w.get("gloss", "")


if len(sys.argv) < 2:
    for f in sorted((root / "readers").glob("*/[0-9]*.json")):
        for field, text in reader_texts(json.loads(f.read_text(encoding="utf-8"))):
            for ar, rx in bans:
                for m in rx.finditer(allow.sub("", text)): report(f"{f.relative_to(root)}: {field}", m, ar)
print(hits, "hits", file=sys.stderr)
sys.exit(1 if hits else 0)
