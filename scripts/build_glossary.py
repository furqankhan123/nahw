"""Build glossary.json from the Key terms tables of lessons/*/*.md."""
import json, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
g = {}
conflicts = []
for lf in sorted((root / "lessons").glob("*/*.md"), key=lambda p: (p.parent.name != "taysir", str(p))):
    inside = False
    for line in lf.read_text(encoding="utf-8").splitlines():
        if line.startswith("## "): inside = line.strip() == "## Key terms"; continue
        if not inside or not line.startswith("|"): continue
        c = [x.strip() for x in line.strip().strip("|").split("|")]
        if len(c) >= 3: c[2] = re.sub(r"\^\[(?:[^\[\]]|\[[^\]]*\])*\]", "", c[2]).strip()  # footnotes stay in the lesson, not the tooltip
        if len(c) < 3 or c[0] in ("Arabic",) or set(c[0]) <= set("-: "): continue
        if c[0] in g and g[c[0]]["meaning"] != c[2]:
            conflicts.append((c[0], g[c[0]]["lesson"], g[c[0]]["meaning"], lf.parent.name + "/" + lf.stem, c[2]))
        g.setdefault(c[0], {"arabic": c[0], "translit": c[1], "meaning": c[2], "lesson": lf.stem})
(root / "glossary.json").write_text(json.dumps(g, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(g), "terms")
if "--conflicts" in __import__("sys").argv:
    for x in conflicts: print("CONFLICT", *x, sep=" | ")
    print(len(conflicts), "differing glosses")
