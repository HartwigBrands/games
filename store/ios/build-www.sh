#!/usr/bin/env bash
# Copies one game from the repo into www/ so the iPhone app bundles it (plays offline).
# Drops the web-only install prompt and the web update banner; app updates come through TestFlight.
set -euo pipefail
GAME="${1:-scrap-rocket}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
rm -rf "$HERE/www" && mkdir -p "$HERE/www"
cp -R "$ROOT/$GAME/." "$HERE/www/"
cp "$ROOT/track.js" "$HERE/www/track.js"
python3 - "$HERE/www/index.html" <<'PY'
import re,sys
p=sys.argv[1];s=open(p).read()
s=re.sub(r'<script src="/install\.js"[^>]*></script>','',s)
s=re.sub(r'<script src="\.\./updates\.js"([^>]*)></script>',r'<script\1></script>',s)  # keep data-version for the play log
s=s.replace('src="../track.js"','src="track.js"')
s=re.sub(r'<link rel="manifest"[^>]*>','',s)
open(p,'w').write(s)
PY
echo "www/ ready for $GAME ($(ls "$HERE/www" | wc -l) files)"
