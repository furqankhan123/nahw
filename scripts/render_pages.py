"""Render PDF pages to PNG. Usage: render_pages.py <pdf> <outdir> [--dpi 150]"""
import sys, argparse, pathlib, pymupdf
ap = argparse.ArgumentParser()
ap.add_argument("pdf"); ap.add_argument("outdir"); ap.add_argument("--dpi", type=int, default=150)
a = ap.parse_args()
out = pathlib.Path(a.outdir); out.mkdir(parents=True, exist_ok=True)
doc = pymupdf.open(a.pdf)
for i, p in enumerate(doc, 1):
    p.get_pixmap(dpi=a.dpi).save(out / f"p{i:03d}.png")
print(f"{len(doc)} pages -> {out}")
