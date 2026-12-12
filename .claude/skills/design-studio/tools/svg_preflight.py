#!/usr/bin/env python3
"""Basic SVG XML and asset preflight. Does not replace Illustrator validation."""
import argparse, re, sys
from pathlib import Path
import xml.etree.ElementTree as ET

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("svg")
a=p.parse_args()
path=Path(a.svg)
if not path.is_file():
    print(f"ERROR: file not found: {path}"); sys.exit(2)
raw=path.read_text(encoding="utf-8", errors="replace")
issues=[]
try:
    root=ET.fromstring(raw)
except ET.ParseError as e:
    print(f"ERROR: invalid XML: {e}"); sys.exit(1)
if not root.tag.endswith("svg"): issues.append("Root element is not <svg>.")
if not root.attrib.get("viewBox"): issues.append("Missing viewBox; scalability may be affected.")
if re.search(r"<image\b", raw): issues.append("Contains raster <image>; check embedded/linked image handling.")
if re.search(r"href=[\"']https?://", raw): issues.append("Contains external HTTP(S) references; package or embed assets as appropriate.")
if re.search(r"font-family\s*:", raw): issues.append("Contains font-family declarations; confirm font availability or outline text if required.")
print(f"SVG: {path.name}")
print(f"Root: {root.tag}")
print(f"viewBox: {root.attrib.get('viewBox','NOT SET')}")
print(f"Elements: {sum(1 for _ in root.iter())}")
if issues:
    for item in issues: print("CHECK:", item)
else:
    print("Basic checks passed. Visual review is still required.")
