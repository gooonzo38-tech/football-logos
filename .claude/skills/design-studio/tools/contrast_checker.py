#!/usr/bin/env python3
"""Calculate WCAG contrast ratio between two HEX colors."""
import argparse, re

def rgb(h):
    h=h.strip().lstrip("#")
    if not re.fullmatch(r"[0-9a-fA-F]{6}",h): raise ValueError("Expected 6-digit HEX.")
    vals=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return [v/12.92 if v<=0.04045 else ((v+0.055)/1.055)**2.4 for v in vals]
def lum(h):
    r,g,b=rgb(h); return .2126*r+.7152*g+.0722*b
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("foreground"); p.add_argument("background")
a=p.parse_args()
l1,l2=lum(a.foreground),lum(a.background)
ratio=(max(l1,l2)+.05)/(min(l1,l2)+.05)
print(f"Contrast ratio: {ratio:.2f}:1")
print("Normal text: " + ("PASS" if ratio>=4.5 else "FAIL"))
print("Large text: " + ("PASS" if ratio>=3 else "FAIL"))
print("Note: contrast is one accessibility check, not a complete design approval.")
