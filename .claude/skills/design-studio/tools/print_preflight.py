#!/usr/bin/env python3
"""Basic PDF existence/header/size check; optional page metadata via pypdf."""
import argparse
from pathlib import Path

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("pdf")
a=p.parse_args()
f=Path(a.pdf)
if not f.is_file():
    raise SystemExit(f"ERROR: file not found: {f}")
with f.open("rb") as h:
    header=h.read(8)
if not header.startswith(b"%PDF-"):
    raise SystemExit("ERROR: file does not appear to be a PDF.")
print(f"PDF: {f.name}")
print(f"Size: {f.stat().st_size:,} bytes")
print(f"Header: {header.decode('latin1', errors='replace')}")
try:
    from pypdf import PdfReader
    reader=PdfReader(str(f))
    print(f"Pages: {len(reader.pages)}")
    for i,page in enumerate(reader.pages,1):
        box=page.mediabox
        print(f"Page {i}: {float(box.width):.1f} x {float(box.height):.1f} pt")
except ImportError:
    print("Page dimensions not checked. Optional: python -m pip install pypdf")
print("NOTE: This is not a full print preflight. Confirm bleed, color profile, fonts, overprint, and printer PDF standard separately.")
