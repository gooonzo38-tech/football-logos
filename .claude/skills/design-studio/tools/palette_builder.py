#!/usr/bin/env python3
"""Create a JSON and CSS color palette from hex color arguments."""
import argparse, json, re
from pathlib import Path

def normalize(value):
    value = value.strip().lstrip("#")
    if not re.fullmatch(r"[0-9a-fA-F]{6}", value):
        raise argparse.ArgumentTypeError(f"Invalid 6-digit HEX color: {value}")
    return "#" + value.upper()

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--colors", nargs="+", required=True, type=normalize)
p.add_argument("--names", nargs="*", help="Optional names matching the number of colors")
p.add_argument("--out", default="palette")
a = p.parse_args()
if a.names and len(a.names) != len(a.colors):
    p.error("--names must contain the same number of items as --colors")
names = a.names or [f"color_{i+1}" for i in range(len(a.colors))]
data = [{"name": n, "hex": c} for n, c in zip(names, a.colors)]
Path(a.out + ".json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
css = ":root {\n" + "".join(f"  --{n.lower().replace(' ', '-')}: {c};\n" for n,c in zip(names,a.colors)) + "}\n"
Path(a.out + ".css").write_text(css, encoding="utf-8")
print(f"Created {a.out}.json and {a.out}.css")
