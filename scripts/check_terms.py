"""List banned calques (scripts/term_map.json 'ban') in lesson prose and quiz text.
Skips the ## Matn section and footnotes ^[...] that quote the source. Usage: python scripts/check_terms.py [files...]"""
import json, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
tm = json.loads((root / "scripts" / "term_map.json").read_text(encoding="utf-8"))
terms = tm["terms"]
allow = re.compile(tm.get("allow") or r"(?!x)x", re.I)  # everyday-English uses of a banned word
bans = [(t["ar"], re.compile(t["ban"], re.I)) for t in terms if t["ban"]]
FN = re.compile(r"\^\[(?:[^\[\]]|\[[^\]]*\])*\]")  # ^[...] footnotes, same pattern as web/app.js
files = [pathlib.Path(f) for f in sys.argv[1:]] or sorted((root / "lessons").glob("*/*.md")) + sorted((root / "quizzes").glob("*/[0-9]*.json"))
hits = 0
for f in files:
    section = ""
    for n, line in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
        if line.startswith("## "): section = line.strip()
        if section == "## Matn": continue
        line = allow.sub("", FN.sub("", line))
        for ar, rx in bans:
            for m in rx.finditer(line):
                hits += 1
                print(f"{f.relative_to(root)}:{n}: '{m.group(0)}' ({ar})")
print(hits, "hits", file=sys.stderr)
sys.exit(1 if hits else 0)
