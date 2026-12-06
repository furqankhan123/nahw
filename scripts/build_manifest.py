"""Build quizzes/manifest.json from lessons/*/NN-slug.md + quizzes/*/NN-slug.json."""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
out = []
for lf in sorted((root / "lessons").glob("*/*.md")):
    qf = root / "quizzes" / lf.parent.name / (lf.stem + ".json")
    if not qf.exists():
        continue
    title = next((l[2:].strip() for l in lf.read_text(encoding="utf-8").splitlines() if l.startswith("# ")), lf.stem)
    book = lf.parent.name
    out.append({"id": lf.stem, "book": book, "title": title,
                "lesson": lf.relative_to(root).as_posix(), "quiz": qf.relative_to(root).as_posix()})
    rf = root / "readers" / book / (lf.stem + ".json")
    if rf.exists():
        out[-1]["reader"] = rf.relative_to(root).as_posix()
(root / "quizzes" / "manifest.json").write_text(json.dumps({"lessons": out}, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(out), "lessons in manifest")
