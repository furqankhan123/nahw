"""Print the generator --context for one Hidayah dars: topic + the course's English for the grammar terms in it.

Usage: python scripts/reader_context.py sources/matn-text/NN-slug.txt
Terms come from glossary.json (head gloss) and scripts/term_map.json ("use", which wins); only terms
that occur in the dars text (ignoring vowel marks and a leading ال) are listed. Ported from the mantiq repo.
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MARKS = re.compile(r"[ً-ٰٟـ]")
AR = re.compile(r"[ء-ي]")


def plain(s):
    return MARKS.sub("", s).replace("أ", "ا").replace("إ", "ا").replace("آ", "ا")


def head(gloss):
    return re.split(r"[:;(]", gloss)[0].strip().rstrip(",.")


def topic(nn):
    # syllabus row: | NN | Arabic topic | English | ... ; English wins when present (as gen_readers.ps1 did)
    for l in open(os.path.join(ROOT, "syllabus.md"), encoding="utf-8"):
        m = re.match(r"\|\s*(\d\d)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|", l)
        if m and m.group(1) == nn:
            return m.group(3) or m.group(2)
    return ""


def main(path):
    text = plain(open(path, encoding="utf-8").read())
    words = set(re.findall(r"[ء-ي]+", text))
    words |= {w[2:] for w in words if w.startswith("ال")} | {w[3:] for w in words if w[:3] in ("وال", "بال", "فال", "كال", "لل")}

    def occurs(term):
        t = plain(term).strip()
        return (" " in t and t in text) or t in words

    terms = {}
    for ar, e in json.load(open(os.path.join(ROOT, "glossary.json"), encoding="utf-8")).items():
        g = head(e["meaning"]) if isinstance(e, dict) else head(str(e))
        if occurs(ar) and g and not g.startswith(('"', "'")):
            terms[plain(ar)] = (ar, g)
    for e in json.load(open(os.path.join(ROOT, "scripts", "term_map.json"), encoding="utf-8"))["terms"]:
        if not AR.search(e["ar"]) or "(" in e["ar"]:
            continue  # notes and qualified senses ("مُنْفَصِل (pronoun)") are not plain terms
        ars, uses = re.split(r"\s*/\s*", e["ar"]), re.split(r"\s*/\s*", head(e["use"]))
        for i, part in enumerate(ars):
            if occurs(part):
                terms[plain(part)] = (part, uses[i] if len(uses) == len(ars) else uses[0])
    nn = os.path.basename(path)[:2]
    ctx = f"Hidayat al-Nahw matn (an Arabic grammar primer), dars {nn}: {topic(nn)}"
    if terms:
        listed = ", ".join(f"{ar}={en}" for ar, en in sorted(terms.values(), key=lambda x: -len(x[0])))
        ctx += ("; translate grammar terms in their technical sense with the course's English words: "
                f"{listed} (where the passage uses a word in its everyday sense, follow the passage)")
    print(ctx[:3000])


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main(sys.argv[1])
