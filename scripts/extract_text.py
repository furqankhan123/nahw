"""Dump text-layer PDFs to sources/text/<name>.md. Usage: extract_text.py <pdf>..."""
import sys, pathlib, pymupdf
out = pathlib.Path(__file__).resolve().parent.parent / "sources" / "text"
out.mkdir(parents=True, exist_ok=True)
for f in sys.argv[1:]:
    doc = pymupdf.open(f)
    parts = [f"## Page {i}\n\n{p.get_text()}" for i, p in enumerate(doc, 1)]
    dest = out / (pathlib.Path(f).stem.replace(" ", "_") + ".md")
    dest.write_text("\n".join(parts), encoding="utf-8")
    print(dest, len(doc))
