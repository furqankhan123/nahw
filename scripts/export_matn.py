"""Export each lesson's ## Matn section as plain Arabic text for the marginalia reader generator.

Writes sources/matn-text/NN-slug.txt (one per lesson in lessons/hidayah/).
Strips markdown bold/headings/list markers, ^[...] footnotes, verse refs like (النساء: ١٧),
paragraph numbers like "١ - ", and the … page-continuation marks (joined with one space).
"""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "sources", "matn-text")


def strip_footnotes(s):
    out, i = [], 0
    while i < len(s):
        if s.startswith("^[", i):
            depth, j = 1, i + 2
            while j < len(s) and depth:
                depth += {"[": 1, "]": -1}.get(s[j], 0)
                j += 1
            i = j
        else:
            out.append(s[i]); i += 1
    return "".join(out)


def clean(md):
    s = strip_footnotes(md)
    s = re.sub(r"\*\*|__|`", "", s)
    s = re.sub(r"^\s*#+\s*", "", s, flags=re.M)
    s = re.sub(r"^\s*(?:[-*+]|\d+\.)\s+", "", s, flags=re.M)
    s = re.sub(r"^\s*[٠-٩0-9]+\s*[-–—]\s*", "", s, flags=re.M)
    s = re.sub(r"\(\s*[؀-ۿ ]+\s*:\s*[٠-٩0-9،,\s-]+\)", "", s)   # verse refs
    s = re.sub(r"\s*(?:…|\.\.\.)\s*", " ", s)
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r" +([،؛:.؟!])", r"\1", s)
    paras = [p.strip() for p in re.split(r"\n\s*\n", s) if p.strip()]
    return "\n\n".join(" ".join(p.split("\n")) for p in paras) + "\n"


def main():
    os.makedirs(OUT, exist_ok=True)
    total, bad = 0, []
    for f in sorted(glob.glob(os.path.join(ROOT, "lessons", "hidayah", "*.md"))):
        t = open(f, encoding="utf8").read().replace("\r\n", "\n")
        m = re.search(r"^## Matn\n(.*?)(?=^## )", t, re.S | re.M)
        name = os.path.splitext(os.path.basename(f))[0]
        if not m:
            bad.append(name + ": no Matn"); continue
        txt = clean(m.group(1))
        if re.search(r"[*…^]|\^\[|[A-Za-z]", txt):
            bad.append(name + ": leftover " + ",".join(sorted(set(re.findall(r"[*…^A-Za-z]", txt)))))
        n = len(re.findall(r"[؀-ۿ]+", txt)); total += n
        open(os.path.join(OUT, name + ".txt"), "w", encoding="utf8", newline="\n").write(txt)
    print(f"{len(glob.glob(os.path.join(OUT, '*.txt')))} files, {total} Arabic words")
    for b in bad: print("WARN", b)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())
