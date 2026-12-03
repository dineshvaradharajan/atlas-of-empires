#!/bin/sh
# Deploy the committed site to Cloudflare Pages (project "worldatlas" -> www.worldatlas.site). --dry-run builds the export only.
# Exports HEAD (never uncommitted work), stamps the release version on index.html so app.js, style.css and
# every data request carry ?v=<commit>, which lets browsers and the edge cache them for a year (public/_headers),
# preloads the two data files the map needs first, writes the crawlable pages, sitemaps and llms.txt (tools/seo.py), packs the map files (tools/compact.py) and splits the
# cards' reading matter out of content.json (tools/content_split.py).
set -e
cd "$(dirname "$0")/.."
sh tools/vendor.sh check # the trimmed map library (public/vendor/) has every d3 name the scripts use, or nothing is deployed
V=$(git rev-parse --short HEAD)
D=$(mktemp -d)
git archive HEAD public functions tools/seo.py tools/compact.py tools/content_split.py | tar -x -C "$D" # functions/: the server side (POST /api/report)
python3 -I "$D/tools/seo.py" --public "$D/public"
python3 -I "$D/tools/compact.py" --public "$D/public" # border files and base maps in packed form (about half the download)
python3 -I "$D/tools/content_split.py" --public "$D/public" # after seo.py, which reads the whole file: the first map waits for a third of it
# Every response names its release (X-Release): a deploy takes a minute to reach every Cloudflare server, and a page loaded
# meanwhile can be given the old release's files under the new ?v=, which browsers keep for a year. The pages check the stamp and
# fetch such a file again (relFetch in app.js, one.js and earth.js; public/release.js for scripts and styles).
python3 -I - "$D/public/_headers" "$V" <<'PY'
import sys
p, v = sys.argv[1], sys.argv[2]
s = open(p).read()
assert s.startswith("/*\n"), "_headers: expected the /* block first"
open(p, "w").write(f"/*\n  X-Release: {v}\n" + s[3:])
PY
# World history (public/world.html, the frame inside the home page): the version on its script, styles and data requests
python3 -I - "$D/public/world.html" "$V" <<'PY'
import sys
p, v = sys.argv[1], sys.argv[2]
s = open(p).read()
s = s.replace('href="style.css"', f'href="style.css?v={v}"').replace('src="app.js"', f'src="app.js?v={v}"').replace('src="one/hist-patch.js"', f'src="one/hist-patch.js?v={v}"')
s = s.replace('href="fonts/fonts.css"', f'href="fonts/fonts.css?v={v}"')  # browsers keep the font list for a day: a new release must not wait for it
head = (f'<meta name="data-version" content="{v}">\n'
        f'<link rel="preload" href="data/clio/index.json?v={v}" as="fetch" crossorigin>\n'
        f'<link rel="preload" href="data/content.json?v={v}" as="fetch" crossorigin>\n')
s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + head, 1)
open(p, "w").write(s)
PY
# The home page (public/index.html, the two atlases under one timeline): the version on its own files; one.js adds it to its data requests
python3 -I - "$D/public/index.html" "$V" <<'PY'
import sys, re
p, v = sys.argv[1], sys.argv[2]
s = open(p).read()
s, n = re.subn(r'(one/(?:one|phone|theme)\.(?:css|js))\?v=\d+', lambda m: f"{m.group(1)}?v={v}", s)
if n != 6: sys.exit(f"index.html: expected 6 versioned files of its own, found {n}")
s = s.replace('href="fonts/fonts.css"', f'href="fonts/fonts.css?v={v}"')
s = s.replace('<meta charset="utf-8">', f'<meta charset="utf-8">\n<meta name="data-version" content="{v}">\n<link rel="preload" href="data/earth-history.json?v={v}" as="fetch" crossorigin>', 1)
s = s.replace('<iframe id="hist" src="world.html"', '<iframe id="hist" src="world"', 1) # Cloudflare Pages answers /world.html with a redirect to /world: the frame skips it
# The wars' dated events (month, day and year), as pickToday() in app.js reads them and in its order, so that one.js (todayYear) shows
# the year of today's event from the first paint: on a phone that label is the page's largest paint, and the frame knows it only later
import json
c = json.load(open(p.replace("index.html", "data/content.json"), encoding="utf-8"))
truthy = lambda v: v is not None and v is not False and v != 0 and v != "" # JavaScript's: an empty list is true
ev = [f"{m.group(1)}{m.group(2)}:{e['year']}" for w in c.get("wars") or [] for e in w.get("events") or []
      if (m := re.search(r"-(\d\d)-(\d\d)$", str(e.get("date") or ""))) and truthy(e.get("lonlat")) and e.get("year") is not None]
s, k = re.subn(r'<div id="app" ', lambda _: f'<div id="app" data-today="{" ".join(ev)}" ', s, count=1)
if k != 1 or not ev: sys.exit("index.html: expected <div id=\"app\"> and the wars' dated events")
open(p, "w").write(s)
PY
# Earth history (public/earth-history/): the same version on its page, its scripts and styles; earth.js adds it to every data request
python3 -I - "$D/public/earth-history/index.html" "$V" <<'PY'
import hashlib, sys
p, v = sys.argv[1], sys.argv[2]
s = open(p).read()
for f in ("earth.js", "earth.css", "atlas.css"): s = s.replace(f'"{f}"', f'"{f}?v={v}"')
pic = p.replace("earth-history/index.html", "og/earth/earth-history.jpg") # its share picture, with the file's fingerprint as tools/seo.py gives the others
s = s.replace("/og/earth/earth-history.jpg", "/og/earth/earth-history.jpg?v=" + hashlib.md5(open(pic, "rb").read()).hexdigest()[:8])
s = s.replace('"../fonts/fonts-earth.css"', f'"../fonts/fonts-earth.css?v={v}"')
s = s.replace('<meta charset="utf-8">', f'<meta charset="utf-8">\n<meta name="data-version" content="{v}">', 1)
open(p, "w").write(s)
PY
# The universe film (public/universe/) and its stories (public/universe/stories/): their scripts and styles are kept for four hours under a
# fixed address, so a new release would reach returning readers late; the release on each address makes a new one every deploy
python3 -I - "$V" "$D/public/universe/index.html" "$D/public/universe/stories/index.html" <<'PY'
import sys
v = sys.argv[1]
for p in sys.argv[2:]:
    s = open(p).read()
    for f in ("universe.js", "universe.css", "../universe.css", "stories.js", "stories.css"): s = s.replace(f'"{f}"', f'"{f}?v={v}"')
    open(p, "w").write(s)
PY
# Share pictures named by the hand-written pages (the universe film and its stories, the size galleries): with each file's fingerprint, as
# tools/seo.py gives the others, since pictures are kept for a day under their address and a redrawn one must show at once
python3 -I - "$D/public" <<'PY'
import glob, hashlib, re, sys
P = sys.argv[1]
for p in [f"{P}/universe/index.html", f"{P}/universe/stories/index.html"] + sorted(glob.glob(f"{P}/earth-life-sizes/**/index.html", recursive=True)):
    s = open(p).read()
    s, n = re.subn(r'(https://www\.worldatlas\.site(/og/[\w/-]+\.jpg))"', lambda m: f'{m.group(1)}?v={hashlib.md5(open(P + m.group(2), "rb").read()).hexdigest()[:8]}"', s)
    if not n: sys.exit(f"{p}: expected a share picture")
    open(p, "w").write(s)
PY
# The share dialog (share.js, share.css), on all three pages
python3 -I - "$V" "$D/public/index.html" "$D/public/world.html" "$D/public/earth-history/index.html" <<'PY'
import sys
v = sys.argv[1]
for p in sys.argv[2:]:
    s = open(p).read()
    if 'share.js"' not in s or 'share.css"' not in s: sys.exit(f"{p}: expected share.js and share.css")
    open(p, "w").write(s.replace('share.js"', f'share.js?v={v}"').replace('share.css"', f'share.css?v={v}"'))
PY
# The home page's own stylesheets and one/theme.js, written into the page: six small files that each held up its first paint
# (PageSpeed counted about 620 ms on a phone). Last, after the steps above have versioned them; the styles' comments are left out
# and their url()s made relative to the page. theme.js has to run before the first paint (it picks the look); the policy in
# _headers allows no inline script, so its hash is added there. The page is revalidated on every visit, so a repeat visit still
# costs a 304, not the styles again.
python3 -I - "$D/public" <<'PY'
import base64, hashlib, os, posixpath, re, sys
P = sys.argv[1]; p = os.path.join(P, "index.html"); s = open(p).read(); n = 0
def inline(m):
    global n; n += 1
    href = m.group(1).split("?")[0]; base = posixpath.dirname(href)
    css = re.sub(r"/\*.*?\*/", "", open(os.path.join(P, href)).read(), flags=re.S)
    css = re.sub(r"""url\((['"]?)(?!data:|/|https?:|#)([^)'"]+)\1\)""", lambda u: f"url({u.group(1)}{posixpath.join(base, u.group(2))}{u.group(1)})", css)
    css = "\n".join(l.rstrip() for l in css.splitlines() if l.strip())
    return f'<style data-from="{href}">\n{css}\n</style>'
s = re.sub(r'<link rel="stylesheet" href="((?:fonts/fonts|one/one|one/phone|one/theme|share)\.css\?v=[0-9a-f]+)">', inline, s)
if n != 5: sys.exit(f"index.html: expected 5 stylesheets to write into the page, found {n}")
js = open(os.path.join(P, "one", "theme.js")).read()
s, k = re.subn(r'<script src="one/theme\.js\?v=[0-9a-f]+"></script>', lambda m: f"<script>{js}</script>", s)
if k != 1: sys.exit("index.html: expected one/theme.js once")
h = os.path.join(P, "_headers"); hd = open(h).read()
sha = "'sha256-" + base64.b64encode(hashlib.sha256(js.encode()).digest()).decode() + "'"
hd, k = re.subn(r"script-src 'self'", f"script-src 'self' {sha}", hd)  # the site's policy and the copy for /embed/*
if k != 2: sys.exit("_headers: expected two script-src (/* and /embed/*)")
open(h, "w").write(hd)
open(p, "w").write(s)
PY
grep -q "data-version" "$D/public/index.html"
grep -q "data-version" "$D/public/world.html"
grep -q "data-version" "$D/public/earth-history/index.html"
test -f "$D/public/sitemap.xml" && test -f "$D/public/404.html"
if [ "$1" = "--dry-run" ]; then echo "Built release $V in $D/public (not deployed)"; exit 0; fi # to look at or serve the export first
# from the export, so wrangler takes the committed functions/ (Pages Functions) alongside public/
(cd "$D" && wrangler pages deploy public --project-name=worldatlas --branch=main --commit-dirty=true)
rm -rf "$D"
echo "Deployed release $V"
