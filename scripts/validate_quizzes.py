"""Validate quiz schema and manifest. Exit 1 on any error."""
import json, pathlib, sys
root = pathlib.Path(__file__).resolve().parent.parent
errs = []
def err(f, m): errs.append(f"{f}: {m}")
man = root / "quizzes" / "manifest.json"
if not man.exists():
    sys.exit("manifest.json missing (run build_manifest.py)")
for e in json.loads(man.read_text(encoding="utf-8"))["lessons"]:
    for k in ("lesson", "quiz"):
        if not (root / e[k]).exists(): err(e["id"], f"{k} file missing: {e[k]}")
    qp = root / e["quiz"]
    if not qp.exists(): continue
    try: q = json.loads(qp.read_text(encoding="utf-8"))
    except Exception as x: err(e["quiz"], f"bad JSON: {x}"); continue
    items = q.get("items", [])
    if not 8 <= len(items) <= 12: err(e["quiz"], f"{len(items)} items (need 8-12)")
    for i, it in enumerate(items):
        w = f"{e['quiz']}[{i}]"
        t = it.get("type")
        for k in ("q", "explanation", "ref"):
            if not it.get(k): err(w, f"missing {k}")
        if t == "mcq":
            c = it.get("choices", [])
            if len(c) < 2 or not isinstance(it.get("answer"), int) or not 0 <= it["answer"] < len(c):
                err(w, "mcq needs choices and valid int answer index")
        elif t == "truefalse":
            if not isinstance(it.get("answer"), bool): err(w, "truefalse answer must be bool")
        elif t == "classify":
            cats, sub = it.get("categories", []), it.get("items", [])
            if len(cats) < 2 or not sub or any(not isinstance(s.get("category"), int) or not 0 <= s["category"] < len(cats) for s in sub):
                err(w, "classify needs categories and items with valid category index")
        elif t == "short":
            if not it.get("model_answer"): err(w, "short needs model_answer")
        else: err(w, f"unknown type {t!r}")
print("\n".join(errs) or "OK")
sys.exit(1 if errs else 0)
