"""Copy generator output sources/readers-out/<id>.json to readers/hidayah/<id>.json, dropping run metadata
and role tags, then apply the hand fixes in readers/hidayah/FIXES.json (so a regeneration never loses them)."""
import glob, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = os.path.join(ROOT, "readers", "hidayah")
os.makedirs(DST, exist_ok=True)
fixes = json.load(open(os.path.join(DST, "FIXES.json"), encoding="utf8"))["fixes"] if os.path.exists(os.path.join(DST, "FIXES.json")) else []
n = applied = 0
missing = []
for f in sorted(glob.glob(os.path.join(ROOT, "sources", "readers-out", "*.json"))):
    rid = os.path.splitext(os.path.basename(f))[0]
    d = json.load(open(f, encoding="utf8"))
    d.pop("_run", None)
    words = []
    for s in d.get("sections", []):
        for w in s.get("words", []):
            w.pop("role", None); w.pop("partRoles", None)
            if not w.get("punct"): words.append(w)
    # resolve every target on the unmodified words first, so an earlier fix cannot shift a later occurrence
    plan = []
    for fx in (x for x in fixes if x["id"] == rid and "replace" in x):
        # text fix: {"id", "replace": [old, new]} rewrites every section translation and word gloss containing old
        old, new = fx["replace"]
        k = 0
        for s in d.get("sections", []):
            if old in s.get("translation", ""): s["translation"] = s["translation"].replace(old, new); k += 1
            for w in s.get("words", []):
                if old in w.get("gloss", ""): w["gloss"] = w["gloss"].replace(old, new); k += 1
        if not k: missing.append(f"{rid} replace {old!r}")
        applied += k
    for fx in (x for x in fixes if x["id"] == rid and "replace" not in x):
        hits = [w for w in words if w.get("ar") == fx["ar"]]
        hits = hits if fx["n"] == "all" else hits[fx["n"] - 1:fx["n"]]
        if not hits: missing.append(f"{rid} {fx['ar']} #{fx['n']}")
        plan += [(w, fx) for w in hits]
    for w, fx in plan:
        w.update(fx.get("set", {}))
        for k in fx.get("unset", []): w.pop(k, None)
        applied += 1
    json.dump(d, open(os.path.join(DST, rid + ".json"), "w", encoding="utf8", newline="\n"), ensure_ascii=False, indent=1)
    n += 1
print(f"kept {n} reader(s) in readers/hidayah/, {applied} fix(es) applied")
for m in missing: print("FIX NOT MATCHED:", m)
sys.exit(1 if missing and n >= 57 else 0)
