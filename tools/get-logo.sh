#!/usr/bin/env bash
# Download a club logo from football-logos.cc.
# Usage: tools/get-logo.sh <country> <club> [size] [outdir]
#   size: 64 | 128 | 256 | 512 | 700   (default 700)
#   1500, 3000 and svg are offered by the site only through its page in a browser:
#   for those the script prints the download link to open yourself.
# Example: tools/get-logo.sh saudi-arabia al-hilal 700 downloads
set -euo pipefail
country=${1:?country slug, e.g. saudi-arabia}
club=${2:?club slug, e.g. al-hilal}
size=${3:-700}
outdir=${4:-downloads}
page="https://football-logos.cc/${country}/${club}/"
ua="Mozilla/5.0"

html=$(curl -fsSL -A "$ua" "$page") || { echo "Page not found: $page (check the country/club slug)" >&2; exit 1; }

if [ "$size" = svg ]; then
  hash=$(grep -oE 'data-svg-hash="[0-9a-f]+"' <<<"$html" | head -1 | cut -d'"' -f2 || true)
  [ -n "$hash" ] || { echo "No SVG listed on $page" >&2; exit 1; }
  echo "Open in a browser to download the SVG: https://images.football-logos.cc/${country}/${club}.${hash}.svg"
  exit 0
fi

# The size picker on the page lists every size as <option value="SIZE::HASH">.
hash=$(grep -oE "<option value=\"${size}::[0-9a-f]+\"" <<<"$html" | head -1 | sed -E 's/.*::([0-9a-f]+)"/\1/' || true)
if [ -z "$hash" ]; then
  echo "Size ${size} not offered on $page. Sizes listed:" >&2
  grep -oE '<option value="[0-9]+::' <<<"$html" | grep -oE '[0-9]+' | tr '\n' ' ' >&2; echo >&2
  exit 1
fi

if [ "$size" -gt 700 ]; then
  echo "Open in a browser to download ${size}px: https://images.football-logos.cc/${country}/${size}/${club}.${hash}.png"
  exit 0
fi

mkdir -p "$outdir"
url="https://assets.football-logos.cc/logos/${country}/${size}x${size}/${club}.${hash}.png"
out="$outdir/${club}-${size}.png"
curl -fsSL -A "$ua" -o "$out" "$url" || { echo "Download failed: $url" >&2; exit 1; }
echo "$out  <-  $url"
