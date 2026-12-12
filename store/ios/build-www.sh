#!/usr/bin/env bash
# Copies one game from the repo into www/ so the iPhone app bundles it (plays offline).
# Drops the web-only install prompt, full-screen button and update banner; app updates come through TestFlight.
set -euo pipefail
GAME="${1:-scrap-rocket}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
rm -rf "$HERE/www" && mkdir -p "$HERE/www"
cp -R "$ROOT/$GAME/." "$HERE/www/"
for f in track.js hb.js collect.js; do cp "$ROOT/$f" "$HERE/www/$f"; done
python3 - "$HERE/www" "$GAME" <<'PY'
import re,sys,os
w,game=sys.argv[1],sys.argv[2]
SITE='https://games.hartwigbrands.com'
# hb.js (HB Pass, boost, More HB Games shelf): the app serves from its own root, so pin the game name
# and point catalog, links and icons at the live site.
h=open(os.path.join(w,'hb.js')).read()
h=h.replace("(location.pathname.split('/')[1]||'')","'"+game+"'")
h=h.replace("fetch('/games.json","fetch('"+SITE+"/games.json")
h=h.replace('href="/\'+','href="'+SITE+'/\'+').replace('src="/\'+','src="'+SITE+'/\'+')
open(os.path.join(w,'hb.js'),'w').write(h)
t=open(os.path.join(w,'track.js')).read().replace("c.src='/collect.js'","c.src='collect.js'")
open(os.path.join(w,'track.js'),'w').write(t)
p=os.path.join(w,'index.html');s=open(p).read()
s=re.sub(r'<script src="/install\.js"[^>]*></script>','',s)
s=re.sub(r'<script src="\.\./updates\.js"([^>]*)></script>',r'<script\1></script>',s)  # keep data-version for the play log
s=s.replace('src="../track.js"','src="track.js"').replace('src="/hb.js"','src="hb.js"')
s=re.sub(r'<script src="/fullscreen\.js"[^>]*></script>','',s)  # the app is already full screen
s=re.sub(r'<link rel="manifest"[^>]*>','',s)
s=re.sub(r'(href|src)="/(?!/)',lambda m:m.group(1)+'="'+SITE+'/',s)  # other site pages (feedback etc.) open the live site
s=s.replace("'/feedback/","'"+SITE+"/feedback/")
open(p,'w').write(s)
PY
echo "www/ ready for $GAME ($(ls "$HERE/www" | wc -l) files)"
