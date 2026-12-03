#!/usr/bin/env python3
"""Crawlable pages for search engines and AI assistants, built from the atlas's own data.

The atlas is one page whose views live behind hash links (#e/<id>, #w/<id>, #m/<id>, #1683/Ottoman Empire), so a
crawler sees a single page. This step writes a plain HTML page for every empire, war, moment, chapter, realm and
ancient site, with its text, structured data and a button that opens the atlas at the same view:

  /empires/<id>/  /wars/<id>/  /moments/<id>/  /eras/<year>/  /realms/<name>/  /sites/<id>/   (+ an index for each)
  /earth/<period>/  /earth/stories/<id>/   (the Earth before 10,000 BCE, for the share button on its side of the atlas)
  /sitemap.xml (index of one sitemap per section)   /llms.txt   /404.html

The hand-written pages (the universe film and its stories under /universe/, the size galleries under /earth-life-sizes/) are listed
in the sitemap and llms.txt too, with their titles and lines read from their own files and scripts (universe_lists below).

Reads public/data (content.json, clio/index.json, media.json, sites.json, commons.json). The output is not
committed (see .gitignore): tools/deploy.sh runs this on the exported release, and you can run it locally to look:

  python3 -I tools/seo.py [--public DIR]
"""
import datetime
import argparse
import hashlib
import html
import json
import math
import os
import re
import shutil
import sys
import unicodedata
from urllib.parse import quote
import urllib.parse

SITE = "https://www.worldatlas.site"
NAME = "The World Atlas"
TAGLINE = "An interactive map of world history from 10,000 BCE to today"
SECTIONS = {"empires": "Empires", "wars": "Wars", "moments": "Moments", "eras": "Chapters", "realms": "Realms", "sites": "Ancient sites"}
OUTPUTS = list(SECTIONS) + ["earth", "teach", "about", "sitemap.xml", "llms.txt", "404.html"]  # plus sitemap-<section>.xml
REGIONS = {"southern-africa": "Southern Africa", "northern-africa": "Northern Africa", "europe": "Europe",
           "middle-east-south-asia": "Middle East & South Asia", "north-central-asia": "Northern & Central Asia",
           "east-asia": "East Asia", "southeast-asia": "Southeast Asia", "northern-north-america": "Northern North America",
           "southern-north-america": "Southern North America", "northern-south-america": "Northern South America",
           "southern-cone": "Southern Cone", "australasia": "Australasia & Oceania"}
DEFAULT_IMAGE = SITE + "/og.png"
AUTHOR, EMAIL = "Dinesh Varadharajan", "gvdinesh@gmail.com"
PERSON = {"@type": "Person", "name": AUTHOR, "email": "mailto:" + EMAIL, "url": SITE + "/about/"}


def esc(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def slug(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def clean(name):  # Cliopatria writes groups of realms in brackets: "(Warring States China)"
    return re.sub(r"^\((.*)\)$", r"\1", name)


def yr(y):
    if y is None:
        return ""
    n = f"{abs(y):,}" if abs(y) >= 10000 else str(abs(y))
    return f"{n} BCE" if y < 0 else n


def span(a, b):
    if b is None or b >= PRESENT:
        return f"{yr(a)} – today" if a < 0 else f"since {a}"
    if a == b:
        return yr(a)
    if a < 0 and b < 0:
        return f"{yr(a).replace(' BCE', '')}–{yr(b)}"
    if a < 0:
        return f"{yr(a)} – {b} CE"
    return f"{a}–{b}"


def iso(y):  # ISO 8601 uses astronomical years: 1 BCE is 0000, 431 BCE is -0430
    a = y + 1 if y < 0 else y
    return f"-{-a:04d}" if a < 0 else f"{a:04d}"


def squash(s):
    return re.sub(r"\s+", " ", str(s or "")).strip()


def clip(s, n=158):
    s = squash(s)
    if len(s) <= n:
        return s
    cut = s[: n - 1]
    end = max(cut.rfind(". "), cut.rfind("; "))
    if end > n * 0.6:
        return cut[: end + 1]
    return cut[: cut.rfind(" ")].rstrip(",;:—–- ") + "…"


def sentences(s, k=2):
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9“\"'])", squash(s))
    return " ".join(parts[:k])


def lede(text, k=2):  # the opening sentences large, the rest as plain paragraphs
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9“\"'])", squash(text))
    head, rest = " ".join(parts[:k]), " ".join(parts[k:])
    return f'<p class="lede">{esc(head)}</p>' + (f"<p>{esc(rest)}</p>" if rest else "")


def km2(a):
    return f"{a / 1e6:.2f} million km²" if a >= 1e6 else f"{round(a):,} km²"


def app(hash_):
    return "/#" + hash_


def app_realm(year, name):  # the map's timeline runs from 10,000 BCE; there is no year 0
    year = max(-10000, min(PRESENT, year)) or 1
    return app(f"{year}/{quote(name, safe='')}")


# ---------------------------------------------------------------- page shell
def page(path, title, description, body, crumbs=(), image=None, image_alt="", jsonld=(), kind="article"):
    url = SITE + path
    image = image or DEFAULT_IMAGE
    trail = [("Home", "/")] + list(crumbs)
    ld = [{"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": SITE + h} for i, (n, h) in enumerate(trail)]}]
    ld += list(jsonld)
    crumbs_html = " <span aria-hidden=\"true\">›</span> ".join(
        f'<a href="{esc(h)}">{esc(n)}</a>' for n, h in trail[:-1]) if len(trail) > 1 else ""
    nav = "".join(f'<a href="/{k}/">{esc(v)}</a>' for k, v in SECTIONS.items())
    more = '<a href="/earth/">The ancient Earth</a><a href="/universe/">The universe before the Earth</a><a href="/teach/">For teachers</a>'
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{esc(description)}">
<link rel="canonical" href="{esc(url)}">
<meta property="og:site_name" content="{NAME}">
<meta property="og:type" content="{kind}">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(description)}">
<meta property="og:url" content="{esc(url)}">
<meta property="og:image" content="{esc(image)}">{'<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' if image.startswith(SITE + "/og/") else ""}
<meta property="og:image:alt" content="{esc(image_alt or title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{esc(title)}">
<meta name="twitter:description" content="{esc(description)}">
<meta name="twitter:image" content="{esc(image)}">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon-32.png" type="image/png" sizes="32x32">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="/fonts/fonts-pages.css">
<link rel="stylesheet" href="/pages.css">
<link rel="stylesheet" href="/report/report.css">
<script src="/analytics.js" async></script>
<script type="application/ld+json">{json.dumps(ld if len(ld) > 1 else ld[0], ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")}</script>
</head>
<body>
<header class="top"><a class="brand" href="/"><img src="/logo.png" alt="" width="34" height="24">THE WORLD ATLAS</a><nav aria-label="Sections">{nav}</nav></header>
<main class="page">
{f'<nav class="crumbs" aria-label="Breadcrumb">{crumbs_html}</nav>' if crumbs_html else ''}
{body}
</main>
<footer class="foot"><p><a href="/">{NAME}</a>: an interactive map of world history from 10,000 BCE to today. Made by {AUTHOR}, inspired by <a href="https://www.bharatrajya.com/">Bharat Rajya</a>. <a href="/about/">About, sources and credits</a>.</p><nav aria-label="Browse">{nav}{more}</nav></footer>
<script src="/report/report.js" data-page="plain" defer></script>
</body>
</html>
"""


def ttl(base, suffix="", short=""):  # keep titles short enough for a search result: shorten the suffix first
    for x in (suffix, short):
        if x and len(f"{base}{x} | {NAME}") <= 72:
            return f"{base}{x} | {NAME}"
    return f"{base}{short} | {NAME}"


def cta(href, text):
    return f'<p class="cta"><a class="btn" href="{esc(href)}">{esc(text)} <span aria-hidden="true">→</span></a></p>'


def figure(img):
    if not img or not img.get("image"):
        return ""
    cap, credit, lic = img.get("caption") or "", img.get("credit") or "", img.get("license") or ""
    who = " · ".join(x for x in (credit, lic) if x)
    link = f' <a href="{esc(img["page"])}">{esc(who)}</a>' if img.get("page") and who else (f" {esc(who)}" if who else "")
    return f'<figure><img src="{esc(img["image"])}" alt="{esc(cap)}" loading="lazy"><figcaption>{esc(cap)}{link}</figcaption></figure>'


def facts(rows):
    rows = [(k, v) for k, v in rows if v]
    if not rows:
        return ""
    return '<dl class="facts">' + "".join(f"<div><dt>{esc(k)}</dt><dd>{v}</dd></div>" for k, v in rows) + "</dl>"


def links(items, title):  # items: (href, label, note)
    items = [x for x in items if x]
    if not items:
        return ""
    lis = "".join(f'<li><a href="{esc(h)}">{esc(t)}</a>{f" <span>{esc(n)}</span>" if n else ""}</li>' for h, t, n in items)
    return f'<section><h2>{esc(title)}</h2><ul class="links">{lis}</ul></section>'


def sources(src):
    src = [s for s in (src or []) if s.get("url", "").startswith("http")]
    if not src:
        return ""
    lis = "".join(f'<li><a href="{esc(s["url"])}" rel="noopener">{esc(s.get("title") or s["url"])}</a></li>' for s in src)
    return f'<section class="sources"><h2>Sources</h2><ul>{lis}</ul></section>'


# A reconstruction layer keeps one source list for all its regions; a region's page lists only those about it. The same rule as
# reconSources() in public/app.js: sources that name the region or that its note cites in quotes, then the layer's atlas and
# gazetteer plates of its years (a plate of one area only when the note names that area; a general one only when the region has
# nothing of its own). Keep the two in step.
def _fold(t):
    t = unicodedata.normalize("NFKD", str(t or "")).encode("ascii", "ignore").decode().lower()
    return " " + re.sub(r"[^a-z0-9]+", " ", t).strip() + " "


_TITLE_WORDS = re.compile(r"^ (the )?(grand duchy|prince bishopric|archbishopric|bishopric|kingdom|duchy|sultanate|empire|county|margraviate|landgraviate|electorate|principality|emirate|khanate|republic|state|dynasty|confederacy|paramountcy|caliphate|lordship|beylik|atabegate|imamate|chiefdom|realm)( of)? ")


def _region_names(rg):
    raws = [rg.get("name"), rg.get("key")] + re.findall(r"'([^']{4,}?)'", f'{rg.get("note") or ""} {rg.get("dataNote") or ""}')
    out = []
    for raw in filter(None, raws):
        for part in [re.sub(r"\(.*?\)", "", raw)] + re.findall(r"\(([^)]*)\)", raw):
            n = _fold(part)
            for v in (n, _TITLE_WORDS.sub(" ", n)):
                if len(v) > 5 and v not in out:
                    out.append(v)
    return out


def _src_txt(x):
    tail = urllib.parse.unquote(str(x.get("url") or "").split("/")[-1])
    return _fold(x.get("title")) + _fold(tail.replace("_", " "))


_RECON_SRC = {}


def universe_lists(P):
    """The universe film's ten scenes (SCENES in public/universe/universe.js), its stories (public/universe/stories.json, which name the
    film's turning points) and the nine stories of /universe/stories/ (stories.js): (link, title, line) each, for llms.txt. Read from the
    scripts, so the lists follow them; a script whose shape changed stops the build here rather than listing nothing."""
    U = os.path.join(P, "universe")
    js = open(os.path.join(U, "universe.js"), encoding="utf-8").read()
    block = js[js.index("const SCENES=["):js.index("const SHADERS=")]
    scenes = [(f"/universe/#{i + 1}", t, l) for i, (t, l) in enumerate(re.findall(r"title:'([^']*)',\s*lede:'([^']*)'", block))]
    films = [(f"/universe/#s/{x['id']}/1", x["title"], f"{x['range']}. {x['summary']}") for x in json.load(open(os.path.join(U, "stories.json"), encoding="utf-8"))["stories"]]
    sj = open(os.path.join(U, "stories", "stories.js"), encoding="utf-8").read()
    unq = lambda t: t.replace("\\'", "'")
    stories = [(f"/universe/stories/#{i}/1", unq(t), unq(b)) for i, t, b in re.findall(r"id: '([\w-]+)', title: '((?:[^'\\]|\\.)*)'.*?\n\s*blurb: '((?:[^'\\]|\\.)*)'", sj)]
    if len(scenes) != 10 or not films or len(stories) < 9:
        sys.exit(f"seo: universe lists not read ({len(scenes)} scenes, {len(films)} film stories, {len(stories)} stories): has the shape of universe.js or stories.js changed?")
    return scenes, films, stories


def size_galleries(P):
    """The size galleries (public/earth-life-sizes/ and one folder per period): (path, title, description) from each page's own head."""
    out, D = [], os.path.join(P, "earth-life-sizes")
    for sub in [""] + sorted(d + "/" for d in os.listdir(D) if os.path.isfile(os.path.join(D, d, "index.html"))):
        h = open(os.path.join(D, sub, "index.html"), encoding="utf-8").read()
        out.append((f"/earth-life-sizes/{sub}", html.unescape(re.search(r"<title>(.*?)(?: · The World Atlas)?</title>", h).group(1)),
                    html.unescape(re.search(r'<meta name="description" content="([^"]*)"', h).group(1))))
    return out


def recon_sources(sp, rg, a, b):
    allsrc = [x for x in sp.get("sources") or [] if str(x.get("url") or "").lower().startswith(("http://", "https://"))]
    if id(sp) not in _RECON_SRC:
        names = [_region_names(r) for r in sp["regions"]]
        txt = [_src_txt(x) for x in allsrc]
        rtxt = [_fold(f'{r.get("name")} {r.get("note") or ""} {r.get("dataNote") or ""}') for r in sp["regions"]]
        about_any = [any(n in txt[i] for ns in names for n in ns) for i in range(len(allsrc))]
        plates = [i for i, x in enumerate(allsrc) if re.search(r"atlas|gazetteer", x.get("title") or "", re.I) and not about_any[i]]

        def words(i):
            ws = [w for w in _fold(re.sub(r"\(\d{4}\)", "", allsrc[i].get("title") or "")).split() if not re.search(r"\d", w)]
            return {w for w in ws if len(w) >= 6} | {f"{p} {q}" for p, q in zip(ws, ws[1:]) if len(p) >= 4 and len(q) >= 4}
        pw = {i: words(i) for i in plates}
        used = lambda w: sum(f" {w} " in t for t in rtxt)
        area = {i: [w for w in pw[i] if not any(w in pw[j] for j in plates if j != i) and 1 <= used(w) <= len(rtxt) / 4] for i in plates}
        _RECON_SRC[id(sp)] = (txt, area)
    txt, area = _RECON_SRC[id(sp)]
    mine, here = _region_names(rg), _fold(f'{rg.get("name")} {rg.get("note") or ""} {rg.get("dataNote") or ""}')
    own = [x for i, x in enumerate(allsrc) if any(n in txt[i] for n in mine)]
    out = []
    for i, x in enumerate(allsrc):
        if i not in area or any(n in txt[i] for n in mine):
            continue
        if (not any(f" {w} " in here for w in area[i])) if area[i] else own:
            continue
        t = re.sub(r"\(\d{4}\)", "", x.get("title") or "")
        ys = [int(m) * (-1 if re.search(r"\bB\.?\s?C", t) else 1) for m in re.findall(r"\b(\d{3,4})\b", t)]
        if not ys or (min(ys) <= b + 50 and max(ys) >= a - 50):
            out.append(x)
    return own + out


def timeline(events, title="Timeline"):
    if not events:
        return ""
    lis = []
    for e in events:
        when = e.get("label") or e.get("yearLabel") or yr(e.get("year"))
        detail = f'<p>{esc(e["detail"])}</p>' if e.get("detail") else ""
        lis.append(f'<li><time>{esc(when)}</time><div><b>{esc(e.get("text") or e.get("title") or "")}</b>{detail}</div></li>')
    return f'<section><h2>{esc(title)}</h2><ol class="timeline">{"".join(lis)}</ol></section>'


def article_ld(path, headline, description, image, about=None, extra=None):
    d = {"@context": "https://schema.org", "@type": "Article", "headline": headline[:110], "description": description,
         "url": SITE + path, "mainEntityOfPage": SITE + path, "image": image or DEFAULT_IMAGE, "inLanguage": "en",
         "isPartOf": {"@type": "WebSite", "name": NAME, "url": SITE + "/"},
         "author": {"@type": "Person", "name": AUTHOR, "url": SITE + "/about/"},
         "publisher": {"@type": "Organization", "name": NAME, "url": SITE + "/", "logo": {"@type": "ImageObject", "url": SITE + "/icon-512.png"}}}
    if about:
        d["about"] = about
    if extra:
        d.update(extra)
    return d


def wiki(title):
    return "https://en.wikipedia.org/wiki/" + quote(title.replace(" ", "_"), safe="_(),'-.:")


# The app corrects some Cliopatria timelines on load (content/corrections.json, app.js correctTimelines); do the same
# so dates and areas here match the map, and realms the app drops get no page.
def split_rows(tl, a, b):
    inside, outside = [], []
    for f, t, ar in tl:
        if t < a or f > b:
            outside.append([f, t, ar])
            continue
        if f < a:
            outside.append([f, a - 1, ar])
        inside.append([max(f, a), min(t, b), ar])
        if t > b:
            outside.append([b + 1, t, ar])
    return inside, outside


def sum_rows(a, b):
    cuts = sorted({y for f, t, _ in a + b for y in (f, t + 1)})
    at = lambda tl, y: next((ar for f, t, ar in tl if f <= y <= t), 0)
    out = []
    for i in range(len(cuts) - 1):
        f, t = cuts[i], cuts[i + 1] - 1
        v = at(a, f) + at(b, f)
        if v > 0:
            out.append([f, t, v])
    return out


def correct_timelines(R, corr):
    for name, c in corr.items():
        r = R.get(name)
        if not r:
            continue
        if c.get("clip"):
            r["tl"] = split_rows(r["tl"], *c["clip"][:2])[0]
        for h in c.get("hide") or []:
            r["tl"] = split_rows(r["tl"], h[0], h[1])[1]
        for p in c.get("asPeople") or []:
            r["tl"] = split_rows(r["tl"], p["from"], p["to"])[1]
        for rl in c.get("relabel") or []:
            inside, r["tl"] = split_rows(r["tl"], rl["from"], rl["to"])
            if not inside:
                continue
            if rl.get("addTo"):
                for t in rl["addTo"]:
                    if t in R:
                        R[t]["tl"] = sum_rows(R[t]["tl"], inside)
                continue
            if rl["key"].startswith("("):
                continue
            tgt = R.setdefault(rl["key"], {"tl": []})
            tgt["tl"] = sorted(tgt["tl"] + inside, key=lambda x: x[0])
        if not r["tl"]:
            del R[name]


def ring_area(coords):  # km² of a lon/lat ring on the sphere, as d3.geoArea (the smaller side of the ring)
    tot = 0.0
    for (x1, y1), (x2, y2) in zip(coords, coords[1:] + coords[:1]):
        tot += math.radians(x2 - x1) * (2 + math.sin(math.radians(y1)) + math.sin(math.radians(y2)))
    sr = abs(tot) / 2
    return round(min(sr, 4 * math.pi - sr) * 6371 * 6371)


def add_supplements(R, supps):  # reconstruction layers become realms in the app too (app.js prepareSupplements)
    recon = {}
    for sp in supps:
        for rg in sp["regions"]:
            f = rg["from"] if rg.get("from") is not None else sp["from"]
            t = rg["to"] if rg.get("to") is not None else sp["to"]
            if rg["name"] not in R:
                R[rg["name"]] = {"tl": [], "recon": True}
            R[rg["name"]]["tl"] = sorted(R[rg["name"]]["tl"] + [[f, t, ring_area(rg["coords"])]], key=lambda x: x[0])
            if R[rg["name"]].get("recon"):
                recon.setdefault(rg["name"], []).append((sp, rg))
    return recon


# ---------------------------------------------------------------- build
def main():
    global PRESENT
    ap = argparse.ArgumentParser()
    ap.add_argument("--public", default=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public"))
    P = ap.parse_args().public
    J = lambda *p: json.load(open(os.path.join(P, "data", *p), encoding="utf-8"))
    C, clio_ix, media, sites, commons = J("content.json"), J("clio", "index.json"), J("media.json"), J("sites.json"), J("commons.json")
    R = clio_ix["realms"]
    correct_timelines(R, J("corrections.json").get("realms") or {})
    recon = add_supplements(R, J("supplements.json"))
    notes = J("realm-notes.json") if os.path.exists(os.path.join(P, "data", "realm-notes.json")) else {}  # tools/content.py
    culture_realm = {rg.get("key") or rg["name"]: n for n, lst in recon.items() for sp, rg in lst if sp.get("kind") == "cultures"}
    PRESENT = clio_ix["range"][1]
    def story_whole(kind, item):  # a war or an empire story with its long texts, which tools/content.py keeps in data/story/<kind>-<id>.json
        p = os.path.join(P, "data", "story", f"{kind}-{item['id']}.json")
        if not os.path.exists(p): return item
        d = json.load(open(p, encoding="utf-8")); details = d.pop("details", [])
        item.update(d)
        for e, t in zip(item.get("events", []), details):
            if t is not None: e["detail"] = t
        return item
    C["wars"] = [story_whole("w", w) for w in C["wars"]]; C["journeys"] = [story_whole("e", j) for j in C["journeys"]]
    empires, wars, moments, journeys, eras = C["empires"], C["wars"], C["moments"], C["journeys"], C["eras"]
    def og_image(sec, id_):  # the share picture tools/og.mjs drew for this page (the map at that view, with a caption card), if there is one
        # with a fingerprint of the file: pictures are kept for a day under their address (public/_headers), and a redrawn one must show at once
        f = os.path.join(P, "og", sec, f"{id_}.jpg")
        return f"{SITE}/og/{sec}/{id_}.jpg?v={hashlib.md5(open(f, 'rb').read()).hexdigest()[:8]}" if os.path.exists(f) else None
    eras = sorted(eras, key=lambda e: e["year"])
    moments = sorted(moments, key=lambda m: (m["year"], m["title"]))
    sites = sorted(sites, key=lambda s: (s["built"] if s["built"] is not None else PRESENT, s["name"]))

    # ---- ids, slugs and cross-references
    by_clio, journey_of = {}, {}
    for e in empires:
        for c in e["clio"]:
            by_clio.setdefault(c, e)
    for j in journeys:
        journey_of.setdefault(j["profile"], j)
    emp_pages = list(empires) + [{"id": j["id"], "name": j["name"], "journeyOnly": j} for j in journeys
                                 if j["profile"] not in {e["id"] for e in empires}]
    emp_path = {e["id"]: f"/empires/{e['id']}/" for e in emp_pages}
    journey_page = {j["id"]: emp_path.get(j["profile"]) or emp_path[j["id"]] for j in journeys}

    realm_slug, taken = {}, set()
    for n in sorted(R, key=lambda n: (bool(R[n].get("group")), R[n]["tl"][0][0], n)):
        s = slug(clean(n)) or "realm"
        if s in taken:
            s = f"{s}-{slug(yr(R[n]['tl'][0][0]))}"
        while s in taken:
            s += "-x"
        taken.add(s)
        realm_slug[n] = s
    realm_path = lambda n: f"/realms/{realm_slug[n]}/"
    plain_slugs = {slug(n) for n in R if not R[n].get("group")}
    peak_of = lambda n: max(R[n]["tl"], key=lambda r: r[2])
    r_start = lambda n: R[n]["tl"][0][0]
    r_end = lambda n: R[n]["tl"][-1][1]
    members_of = {}
    for n, r in R.items():
        for g in r.get("memberOf") or []:
            members_of.setdefault(g, []).append(n)

    era_slug = lambda y: slug(yr(y))
    era_path = lambda e: f"/eras/{era_slug(e['year'])}/"
    def era_at(y):
        best = eras[0]
        for e in eras:
            if e["year"] <= y:
                best = e
        return best
    def era_range(i):
        return eras[i]["year"], eras[i + 1]["year"] if i + 1 < len(eras) else PRESENT + 1

    wars_by_clio, eras_by_clio, journeys_by_clio = {}, {}, {}
    for w in wars:
        for side in w["sides"]:
            for m in side["members"]:
                wars_by_clio.setdefault(m["clio"], [])
                if w not in wars_by_clio[m["clio"]]:
                    wars_by_clio[m["clio"]].append(w)
    for e in eras:
        for p in e["powers"]:
            if p.get("clio"):
                eras_by_clio.setdefault(p["clio"], [])
                if e not in eras_by_clio[p["clio"]]:
                    eras_by_clio[p["clio"]].append(e)
    for j in journeys:
        for link in j["chain"]:
            journeys_by_clio.setdefault(link["clio"], j)
    wars_for_moment = {}
    for w in wars:
        if w.get("moment"):
            wars_for_moment.setdefault(w["moment"], []).append(w)
    moment_ids = {m["id"] for m in moments}

    def realm_link(n, note=None):
        return (realm_path(n), clean(n), note if note is not None else span(r_start(n), r_end(n))) if n in R else None

    def realm_text_link(n):
        return f'<a href="{esc(realm_path(n))}">{esc(clean(n))}</a>' if n in R else esc(clean(n))

    pages = {k: [] for k in ["pages", "earth"] + list(SECTIONS)}  # (path, title, description) for the sitemap and llms.txt
    out = []  # (path, html)

    def emit(section, path, title, description, html_, label=None):
        pages[section].append((path, label or title, description))
        out.append((path, html_))

    # ---- empires
    def empire_app(e):
        j = journey_of.get(e["id"]) or e.get("journeyOnly")
        if j:
            return app(f"e/{quote(j['id'], safe='')}"), "Follow its story on the map"
        y = (e.get("peak") or {}).get("year")
        alive = [(c, next(a for f, t, a in R[c]["tl"] if f <= y <= t)) for c in e["clio"]
                 if c in R and y is not None and any(f <= y <= t for f, t, _ in R[c]["tl"])]
        if alive:
            return app_realm(y, max(alive, key=lambda x: x[1])[0]), "See it on the map"
        cs = [c for c in e["clio"] if c in R]
        if cs:
            c = max(cs, key=lambda c: peak_of(c)[2])
            return app_realm(peak_of(c)[0], c), "See it on the map"
        return app(str(e.get("start", 0))), "See the map"

    for e in emp_pages:
        path = emp_path[e["id"]]
        j = journey_of.get(e["id"]) or e.get("journeyOnly")
        if e.get("journeyOnly"):
            a, b = j["span"]
            clios = [l["clio"] for l in j["chain"]]
            summary, legacy, rulers, capital, peak, region, aliases, src = j["summary"], "", [], "", None, None, [], j["sources"]
        else:
            a, b = e["start"], e["end"]
            clios = list(e["clio"])
            summary, legacy, rulers, capital, peak = e["summary"], e.get("legacy"), e.get("rulers") or [], e.get("capital"), e.get("peak")
            region, aliases, src = REGIONS.get(e.get("region")), [x for x in e.get("aliases") or [] if x != e["name"]], e.get("sources")
            if j:
                src = (src or []) + [s for s in j["sources"] if s["url"] not in {x["url"] for x in src or []}]
        when = span(a, b)
        lead = (media.get(f"empire:{e['id']}") or [None])[0]
        href, label = empire_app(e)
        desc = clip(f"{e['name']} ({when}): {sentences(summary, 2)}")
        title = ttl(f"{e['name']} ({when})", ": history, rulers and map", ": history")
        body = f'<p class="kicker">Empire · {esc(when)}{f" · {esc(region)}" if region else ""}</p><h1>{esc(e["name"])}</h1>'
        if aliases:
            body += f'<p class="sub">Also known as {esc(", ".join(aliases))}</p>'
        body += lede(summary) + cta(href, label) + figure(lead)
        pk = ""
        if peak and peak.get("year") is not None:
            pk = esc(f"{yr(peak['year'])}" + (f", about {km2(peak['areaKm2'])}" if peak.get("areaKm2") else ""))
        body += facts([("Years", esc(when)), ("Capital", esc(capital)), ("Greatest extent", pk), ("Region", esc(region))])
        if peak and peak.get("note"):
            body += f'<p class="note">{esc(peak["note"])}</p>'
        if legacy:
            body += f'<section><h2>Legacy</h2><p>{esc(legacy)}</p></section>'
        if j:
            body += timeline(j["events"], f"Timeline of {e['name']}")
            if j.get("reigns"):
                body += '<section><h2>Periods and reigns</h2><ul class="links">' + "".join(
                    f'<li>{esc(r["name"])} <span>{esc(span(r["from"], r["to"]))}</span></li>' for r in j["reigns"]) + "</ul></section>"
        if rulers:
            body += '<section><h2>Rulers</h2><ul class="rulers">' + "".join(
                f'<li><b>{esc(r["name"])}</b>{f" <span>{esc(r["reign"])}</span>" if r.get("reign") else ""}{f"<p>{esc(r["note"])}</p>" if r.get("note") else ""}</li>'
                for r in rulers) + "</ul></section>"
        body += links([realm_link(c) for c in dict.fromkeys(clios)], "Realms on the map")
        ws = []
        for c in clios:
            for w in wars_by_clio.get(c, []):
                if w not in ws:
                    ws.append(w)
        body += links([(f"/wars/{w['id']}/", w["name"], w["dateLabel"]) for w in sorted(ws, key=lambda w: w["span"][0])], "Wars")
        es = []
        for c in clios:
            for x in eras_by_clio.get(c, []):
                if x not in es:
                    es.append(x)
        body += links([(era_path(x), f"The world in {yr(x['year'])}: {x['title']}", None) for x in sorted(es, key=lambda x: x["year"])], "Chapters")
        body += sources(src)
        about = {"@type": "Country", "name": e["name"]}
        same = [s["url"] for s in (src or []) if "wikipedia.org/wiki/" in s["url"]][:1]
        if same:
            about["sameAs"] = same
        ld = article_ld(path, f"{e['name']} ({when})", desc, lead and lead["image"], about,
                        {"temporalCoverage": f"{iso(a)}/{iso(b) if b is not None and b < PRESENT else '..'}"})
        oj = journey_of.get(e["id"]) or e.get("journeyOnly"); og = oj and og_image("empires", oj["id"])
        emit("empires", path, title, desc, page(path, title, desc, body, [("Empires", "/empires/"), (e["name"], path)],
                                                og or (lead and lead["image"]), None if og else lead and lead["caption"], [ld]), f"{e['name']} ({when})")

    # ---- wars
    for w in wars:
        path = f"/wars/{w['id']}/"
        desc = clip(f"{w['name']} ({w['dateLabel']}): {sentences(w['summary'], 2)}")
        title = ttl(f"{w['name']} ({span(*w['span'])})", ": timeline and map", ": timeline")
        body = f'<p class="kicker">War · {esc(w["dateLabel"])}</p><h1>{esc(w["name"])}</h1>' + lede(w["summary"])
        body += cta(app(f"w/{quote(w['id'], safe='')}"), "Watch the war on the map")
        body += facts([("Dates", esc(w["dateLabel"])), ("Casualties", esc(w.get("casualties")))])
        sides = ""
        for s in w["sides"]:
            ms = "".join(f'<li>{realm_text_link(m["clio"])} <span>{esc(span(m["from"], m["to"]))}</span>'
                         f'{f" · part of <a href=\"{esc(emp_path[by_clio[m["clio"]]["id"]])}\">{esc(by_clio[m["clio"]]["name"])}</a>" if m["clio"] in by_clio and by_clio[m["clio"]]["name"] != clean(m["clio"]) else ""}</li>'
                         for m in s["members"])
            sides += f'<div><h3>{esc(s["name"])}</h3><ul class="links">{ms}</ul></div>'
        if sides:
            body += f'<section><h2>The sides</h2><div class="sides">{sides}</div></section>'
        body += timeline(w["events"], f"Timeline of the {w['name']}" if not w["name"].startswith("The ") else "Timeline")
        rel = []
        if w.get("moment") in moment_ids:
            m = next(m for m in moments if m["id"] == w["moment"])
            rel.append((f"/moments/{m['id']}/", m["title"], m["yearLabel"]))
        a, b = w["span"]
        rel += [(era_path(x), f"The world in {yr(x['year'])}: {x['title']}", None) for i, x in enumerate(eras)
                if era_range(i)[0] <= b and a < era_range(i)[1]]
        body += links(rel, "Related")
        body += links([(f"/wars/{x['id']}/", x["name"], x["dateLabel"]) for x in wars
                       if x is not w and x["span"][0] <= b + 50 and x["span"][1] >= a - 50], "Other wars of the time")
        body += sources(w["sources"])
        first_ll = next((ev.get("lonlat") for ev in w["events"] if ev.get("lonlat")), None)
        about = {"@type": "Event", "name": w["name"], "startDate": iso(a), "endDate": iso(b),
                 "eventStatus": "https://schema.org/EventScheduled"}
        if first_ll:
            about["location"] = {"@type": "Place", "geo": {"@type": "GeoCoordinates", "longitude": first_ll[0], "latitude": first_ll[1]}}
        same = [s["url"] for s in w["sources"] if "wikipedia.org/wiki/" in s["url"]][:1]
        if same:
            about["sameAs"] = same
        ld = article_ld(path, f"{w['name']} ({w['dateLabel']})", desc, None, about, {"temporalCoverage": f"{iso(a)}/{iso(b)}"})
        emit("wars", path, title, desc, page(path, title, desc, body, [("Wars", "/wars/"), (w["name"], path)], image=og_image("wars", w["id"]), jsonld=[ld]),
             f"{w['name']} ({w['dateLabel']})")

    # ---- moments
    for i, m in enumerate(moments):
        path = f"/moments/{m['id']}/"
        img = (media.get(f"moment:{m['id']}") or [None])[0]
        desc = clip(f"{m['title']} ({m['yearLabel']}, {m['place']}): {sentences(m['summary'], 2)}")
        title = ttl(f"{m['title']} ({m['yearLabel'] if len(m['yearLabel']) <= 22 else yr(m['year'])})")
        body = f'<p class="kicker">{esc(m["category"].capitalize())} · {esc(m["yearLabel"])}</p><h1>{esc(m["title"])}</h1>'
        body += f'<p class="sub">{esc(m["place"])}</p>' + lede(m["summary"])
        body += cta(app(f"m/{quote(m['id'], safe='')}"), "See it on the map") + figure(img)
        body += f'<section><h2>Why it mattered</h2><p>{esc(m["why"])}</p></section>'
        if m.get("also"):
            body += f'<section><h2>Elsewhere</h2><p>{esc(m["also"])}</p></section>'
        x = era_at(m["year"])
        rel = [(era_path(x), f"The world in {yr(x['year'])}: {x['title']}", "chapter")]
        rel += [(f"/wars/{w['id']}/", w["name"], w["dateLabel"]) for w in wars_for_moment.get(m["id"], [])]
        if i > 0:
            rel.append((f"/moments/{moments[i - 1]['id']}/", moments[i - 1]["title"], "previous moment · " + moments[i - 1]["yearLabel"]))
        if i + 1 < len(moments):
            rel.append((f"/moments/{moments[i + 1]['id']}/", moments[i + 1]["title"], "next moment · " + moments[i + 1]["yearLabel"]))
        body += links(rel, "Related") + sources(m["sources"])
        about = {"@type": "Event", "name": m["title"], "startDate": iso(m["year"]),
                 "location": {"@type": "Place", "name": m["place"], "geo": {"@type": "GeoCoordinates", "longitude": m["lonlat"][0], "latitude": m["lonlat"][1]}}}
        ld = article_ld(path, f"{m['title']} ({m['yearLabel']})", desc, img and img["image"], about, {"temporalCoverage": iso(m["year"])})
        og = og_image("moments", m["id"])
        emit("moments", path, title, desc, page(path, title, desc, body, [("Moments", "/moments/"), (m["title"], path)],
                                                og or (img and img["image"]), None if og else img and img["caption"], [ld]), f"{m['title']} ({m['yearLabel']})")

    # ---- eras (the atlas's chapters)
    for i, e in enumerate(eras):
        path = era_path(e)
        lo, hi = era_range(i)
        y = yr(e["year"])
        desc = clip(f"The world in {y}, {e['title']}: {sentences(e['overview'], 2)}")
        title = f"The world in {y}: {e['title']} | {NAME}"
        body = f'<p class="kicker">Chapter · {esc(e["age"])}</p><h1>{esc(e["title"])}</h1><p class="sub">The world in {esc(y)}</p>'
        body += lede(e["overview"])
        body += cta(app(str(e["year"])), f"Open the map in {y}")
        if e.get("powers"):
            lis = ""
            for p in e["powers"]:
                n = p.get("clio")
                target = emp_path.get(by_clio[n]["id"]) if n in by_clio else (realm_path(n) if n in R else None)
                nm = f'<a href="{esc(target)}">{esc(p["name"])}</a>' if target else esc(p["name"])
                bits = [f"Ruler: {p['ruler']}" if p.get("ruler") else "", f"Capital: {p['capital']}" if p.get("capital") else "", p.get("extent") or ""]
                lis += f'<li><b>{nm}</b><p>{esc(" · ".join(b for b in bits if b))}</p></li>'
            body += f'<section><h2>The great powers</h2><ul class="rulers">{lis}</ul></section>'
        if e.get("regions"):
            body += "<section><h2>Region by region</h2>" + "".join(
                f'<h3>{esc(REGIONS.get(k, k))}</h3><p>{esc(v)}</p>' for k, v in e["regions"].items() if v) + "</section>"
        if e.get("events"):
            body += timeline([{"year": x["year"], "text": x["text"]} for x in e["events"]], "Events")
        body += links([(f"/moments/{m['id']}/", m["title"], m["yearLabel"]) for m in moments if lo <= m["year"] < hi], "Moments of this period")
        body += links([(f"/wars/{w['id']}/", w["name"], w["dateLabel"]) for w in wars if w["span"][0] < hi and w["span"][1] >= lo], "Wars of this period")
        nb = []
        if i > 0:
            nb.append((era_path(eras[i - 1]), f"The world in {yr(eras[i - 1]['year'])}: {eras[i - 1]['title']}", "previous chapter"))
        if i + 1 < len(eras):
            nb.append((era_path(eras[i + 1]), f"The world in {yr(eras[i + 1]['year'])}: {eras[i + 1]['title']}", "next chapter"))
        body += links(nb, "More chapters") + sources(e["sources"])
        ld = article_ld(path, f"The world in {y}: {e['title']}", desc, None, None, {"temporalCoverage": iso(e["year"])})
        emit("eras", path, title, desc, page(path, title, desc, body, [("Chapters", "/eras/"), (f"{y}: {e['title']}", path)], image=og_image("eras", e["year"]), jsonld=[ld]),
             f"The world in {y}: {e['title']}")

    # ---- for teachers: a printable lesson sheet for each chapter, and one page on using the atlas in class (with embed codes, public/teach.js)
    # The activities are built from the chapter's own data (its powers, events and regions), so every answer is on the sheet or the map.
    teach_path = lambda e: era_path(e).replace("/eras/", "/teach/", 1)
    def embed_code(hash_, title):  # /embed/ is the whole site again, allowed inside other sites' frames (public/_redirects, public/_headers)
        return f'<iframe src="{SITE}/embed/#{hash_}" title="{esc(title)}" width="100%" height="560" style="border:0;border-radius:12px" loading="lazy" allowfullscreen></iframe>'
    for i, e in enumerate(eras):
        path, y = teach_path(e), yr(e["year"])
        lo, hi = era_range(i)
        prev = eras[i - 1] if i else None
        title = ttl(f"Lesson sheet: the world in {y}", f", {e['title']}")
        desc = clip(f"A printable lesson sheet for the world in {y}, {e['title']}: the map, the great powers, a timeline to put in order, questions and an answer key.")
        body = f'<p class="kicker">Lesson sheet · {esc(e["age"])}</p><h1>The world in {esc(y)}</h1><p class="sub">{esc(e["title"])}</p>'
        body += '<p class="noprint"><button type="button" class="btn" data-print>Print this sheet</button> <a href="/teach/">All lesson sheets and how to use them</a></p>'
        img = og_image("eras", e["year"])
        if img:
            body += f'<figure><img src="{esc(img.replace(SITE, '', 1))}" alt="The map of the world in {esc(y)}" loading="lazy"><figcaption>The world in {esc(y)} on the atlas. Open it live at {esc(SITE)}/#{e["year"]}</figcaption></figure>'
        body += f"<section><h2>What was happening</h2>{lede(e['overview'])}</section>"
        powers = [p_ for p_ in (e.get("powers") or []) if p_.get("name")]
        if powers:
            rows = "".join(f"<tr><td><b>{esc(p_['name'])}</b></td><td>{esc(p_.get('ruler') or '')}</td><td>{esc(p_.get('capital') or '')}</td></tr>" for p_ in powers)
            body += f'<section><h2>The great powers</h2><table class="tl"><tr><th>Power</th><th>Ruler</th><th>Capital</th></tr>{rows}</table></section>'
        acts, key = [], []
        if len(powers) >= 2:
            names = [p_["name"] for p_ in powers[:3]]
            acts.append(f"<b>Read the map.</b> Open the map at {esc(y)}. Find {esc(', '.join(names[:-1]))} and {esc(names[-1])}. Which covers the most land? Which present-day countries lie inside each?")
        evs = [x for x in (e.get("events") or []) if x.get("text")][:6]
        if len(evs) >= 3:
            order = sorted(range(len(evs)), key=lambda k: hashlib.md5(f"{e['year']}:{k}".encode()).hexdigest())  # the same shuffle on every build
            letters = "ABCDEF"
            items = "".join(f"<li><b>{letters[j]}.</b> {esc(evs[k]['text'])}</li>" for j, k in enumerate(order))
            acts.append(f"<b>Put these in order,</b> earliest first:<ol class=\"plain\">{items}</ol>")
            key.append("Order: " + ", ".join(f"{letters[order.index(k)]} ({esc(yr(evs[k]['year']))})" for k in sorted(range(len(evs)), key=lambda k: evs[k]["year"])))
        if prev:
            py = yr(prev["year"])
            before = {p_["name"] for p_ in (prev.get("powers") or [])}
            new = [p_["name"] for p_ in powers if p_["name"] not in before]
            acts.append(f"<b>What changed?</b> Open the map at {esc(py)}, then at {esc(y)}. Name one power that grew, one that shrank and one that is new.")
            if new:
                key.append(f"New among this chapter's great powers since {esc(py)}: {esc(', '.join(new[:4]))}.")
        regs = [REGIONS.get(k, k) for k, v in (e.get("regions") or {}).items() if v]
        if regs:
            acts.append(f"<b>Region by region.</b> Choose one region ({esc(', '.join(regs))}). Read its paragraph on the chapter page and explain in two sentences what was happening there.")
        mo = [m for m in moments if lo <= m["year"] < hi][:3]
        if mo:
            acts.append("<b>A moment that mattered.</b> Read " + " or ".join(f'<a href="/moments/{m["id"]}/">{esc(m["title"])}</a>' for m in mo) + ". What changed because of it?")
        if acts:
            body += '<section><h2>Activities</h2><ol class="acts">' + "".join(f"<li>{a}</li>" for a in acts) + "</ol></section>"
        if key:
            body += '<section class="key"><h2>Answer key</h2>' + "".join(f"<p>{k}</p>" for k in key) + "</section>"
        body += f'<section class="noprint"><h2>Put this map on your class page</h2><p>Copy this code into a class website, Google Sites page or learning platform that accepts embedded frames. It shows the live map at {esc(y)}; students can move through time from there.</p><textarea class="embed" readonly rows="4" aria-label="Embed code for the map in {esc(y)}">{esc(embed_code(str(e["year"]), f"The World Atlas: the world in {y}"))}</textarea></section>'
        body += links([(era_path(e), f"The chapter: the world in {y}", "the full text, events and sources")] + [(teach_path(x), f"Lesson sheet: the world in {yr(x['year'])}", lab) for x, lab in ((prev, "previous"), (eras[i + 1] if i + 1 < len(eras) else None, "next")) if x], "More")
        body += sources(e["sources"])
        out.append((path, page(path, title, desc, body, [("For teachers", "/teach/"), (f"Lesson sheet: {y}", path)], image=img).replace("</body>", '<script src="/teach.js" defer></script>\n</body>')))
        pages["pages"].append((path, f"Lesson sheet: the world in {y}", desc))
    # the teachers' page
    path = "/teach/"
    desc = "Using The World Atlas in class: a printable lesson sheet for each of the 49 chapters, map and story embeds for class websites, and ideas for lessons from the Big Bang to today."
    ages = []
    for e in eras:
        if not ages or ages[-1][0] != e["age"]:
            ages.append((e["age"], []))
        ages[-1][1].append(e)
    body = '<p class="kicker">For teachers</p><h1>The World Atlas in class</h1>'
    body += lede("The atlas is one timeline from the Earth's formation to today: a map of who ruled what in any year since 10,000 BCE, a globe of the ancient Earth, and animated stories about the universe. Every number and border on it comes with its source. Here are printable lesson sheets for each chapter, embed codes for your class website, and a few ways to use it in a lesson.")
    body += "<section><h2>Lesson sheets, one for each chapter</h2><p>Each sheet has the map of that year, what was happening, the great powers, activities built from the chapter (reading the map, putting events in order, comparing with the chapter before) and an answer key. Print them, or open them on a projector.</p>"
    body += "".join(f'<h3>{esc(a)}</h3><ul class="links cols">' + "".join(f'<li><a href="{teach_path(x)}">The world in {esc(yr(x["year"]))}</a> <span>{esc(x["title"])}</span></li>' for x in es) + "</ul>" for a, es in ages) + "</section>"
    body += """<section><h2>Five lessons in ten minutes each</h2><ol class="acts">
<li><b>Then and now.</b> Open the map at your country's founding year and at today. What was there before?</li>
<li><b>Rise and fall.</b> Pick an empire from <a href="/empires/">the empire profiles</a>, press play, and watch it grow and break apart. When was it largest, and why did it shrink?</li>
<li><b>Same time, different places.</b> Open the map at 500 BCE and read the region paragraphs: Athens, the Persian Empire, the Buddha's India and Confucius's China were all within a few decades of each other.</li>
<li><b>How big is big?</b> Play the universe story <a href="/universe/stories/#proxima/1">The road to Proxima b</a> and work out how many generations the trip would take at each speed.</li>
<li><b>Deep time.</b> On the Earth side of the timeline, follow <a href="/earth/">the ancient Earth</a> from the first life to the dinosaurs, and compare how long each period lasted with the whole of written history.</li>
</ol></section>"""
    body += """<section class="embedder"><h2>Embed the atlas on a class website</h2><p>Choose what to show, then copy the code into any page that accepts embedded frames (Google Sites, Canvas, Moodle, Teams, WordPress). Embedded pages carry no analytics.</p>
<form id="embedform"><label>Show <select name="what"><option value="map">The world map at a year</option><option value="film">The film of the universe before the Earth</option><option value="stories">The universe stories</option><option value="earth">The ancient Earth (globe)</option></select></label>
<label class="yr">Year <input name="year" type="number" value="1492" min="-10000" max="2026" step="1"> <span class="note">negative for BCE (−500 is 500 BCE)</span></label>
<label>Height <input name="h" type="number" value="560" min="300" max="1200" step="20"> px</label></form>
<textarea class="embed" id="embedcode" readonly rows="4" aria-label="Embed code"></textarea><p><button type="button" class="btn" id="embedcopy">Copy the code</button> <span class="note" id="embednote"></span></p></section>"""
    body += f"""<section><h2>Using it freely</h2><p>The atlas's own writing is released under the MIT licence, so you can copy and adapt it for class. The borders come from Cliopatria (Seshat Global History Databank) under CC BY 4.0: please credit "The World Atlas, borders from Cliopatria". Pictures keep their own licences, named under each one. Found a mistake? Every page has a "Report an issue" button.</p></section>"""
    out.append((path, page(path, f"For teachers: The World Atlas in class | {NAME}", desc, body, [("For teachers", path)]).replace("</body>", '<script src="/teach.js" defer></script>\n</body>')))
    pages["pages"].append((path, "For teachers: The World Atlas in class", desc))

    # ---- realms (every state in the border data)
    for n in sorted(R, key=lambda n: (r_start(n), n)):
        r, path, name = R[n], realm_path(n), clean(n)
        a, b = r_start(n), r_end(n)
        if n in recon:
            regs = recon[n]
            pk = peak_of(n)
            culture = regs[0][0].get("kind") == "cultures"
            rg0 = regs[0][1]
            when = rg0.get("dateLabel") if culture and rg0.get("dateLabel") else span(a, b)
            text = rg0.get("summary") if culture else " ".join(dict.fromkeys(squash(rg.get("note")) for _, rg in regs if rg.get("note")))
            text = text or regs[0][0].get("summary") or ""
            if not culture and notes.get(n):  # the short note on the state itself leads; the border notes follow
                text = notes[n]["text"] + " " + text
            desc = clip(f"{name} ({when}): {sentences(text, 2)}")
            title = ttl(f"{name} ({when if len(when) <= 24 else span(a, b)})", ": archaeological culture" if culture else ": history and map", " on the map")
            body = f'<p class="kicker">{"Archaeological culture" if culture else "Realm · approximate borders"} · {esc(when)}</p><h1>{esc(name)}</h1>'
            body += lede(text) + cta(app_realm(pk[0], n), f"See {name} on the map in {yr(pk[0])}")
            caps = list(dict.fromkeys(rg["capital"] for _, rg in regs if rg.get("capital")))
            rul = [x for _, rg in regs for x in rg.get("rulers") or []]
            body += facts([("On the map", esc(span(a, b))), ("Capital", esc("; ".join(caps))),
                           ("Ports", esc(", ".join(dict.fromkeys(p for _, rg in regs for p in rg.get("ports") or [])))),
                           ("Attested in", esc("; ".join(dict.fromkeys(rg["attested"] for _, rg in regs if rg.get("attested")))))])
            if culture and rg0.get("evidenceNote"):
                body += f'<section><h2>How we know</h2><p>{esc(rg0["evidenceNote"])}</p></section>'
            if rul:
                seen = list(dict.fromkeys((x["name"], x.get("when") or "") for x in rul))
                body += '<section><h2>Rulers named in the sources</h2><ul class="links">' + "".join(
                    f'<li>{esc(nm)}{f" <span>{esc(w)}</span>" if w else ""}</li>' for nm, w in seen) + "</ul></section>"
            key = rg0.get("key") or n
            body += links([(f"/sites/{x['id']}/", x["name"], x["dateLabel"]) for x in sites if culture and x.get("culture") == key], "Sites")
            sps = list({id(sp): sp for sp, _ in regs}.values())
            if not culture:
                for sp in sps:
                    if sp.get("summary"):
                        body += f'<section><h2>{esc(sp["title"])}</h2><p>{esc(sp["summary"])}</p></section>'
            src = list({x["url"]: x for sp, rg in regs for x in recon_sources(sp, rg, a, b)}.values())  # only the layer's sources about this realm
            body += sources(rg0.get("sources") if culture and rg0.get("sources") else src or [x for sp in sps for x in sp.get("sources") or []])  # nothing of its own: the layer's list
            ld = article_ld(path, f"{name} ({when})", desc, None, {"@type": "Place" if culture else "Country", "name": name},
                            {"temporalCoverage": f"{iso(a)}/{iso(b)}"})
            og = og_image("realms", path.strip("/").split("/")[-1])  # tools/og.mjs: the map at this realm, with a caption card
            emit("realms", path, title, desc, page(path, title, desc, body, [("Realms", "/realms/"), (name, path)], og, f"{name} on The World Atlas" if og else None, [ld]), f"{name} ({when})")
            continue
        alive = b >= PRESENT - 1
        pk = peak_of(n)
        emp = by_clio.get(n)
        when = f"since {a}" if alive and a >= 0 else span(a, b)
        group = bool(r.get("group"))
        what = "Group of realms" if group else ("Country" if alive else "Realm")
        intro = (f"{name} appears on the map from {yr(a)} to {'today' if alive else yr(b)}. "
                 f"At its greatest recorded extent, in {yr(pk[0])}, it covered about {km2(pk[2])}.")
        if group:
            intro = (f"{name} brings together several realms, from {yr(a)} to {'today' if alive else yr(b)}. "
                     f"At its greatest recorded extent, in {yr(pk[0])}, its lands covered about {km2(pk[2])}.")
        note = None if emp else notes.get(n)  # a short note written for this atlas, for a realm with no profile
        desc = clip((f"{note['text']} " if note else "") + intro + (f" Part of {emp['name']}." if emp and emp["name"] != name else ""))
        title = ttl(f"{name}{', all member realms' if group and slug(name) in plain_slugs else ''} ({when})", ": territory and map", " on the map")
        moved = bool(note and note.get("wiki") and note["wiki"] != r.get("wiki"))  # the note names the right article; the map's links are wrong
        wt, wd = (note["wiki"], None) if moved else (r.get("wiki"), r.get("wd"))
        img = (None if moved else commons.get(r.get("wiki"))) or (emp and commons.get(emp.get("name")))
        body = f'<p class="kicker">{what} · {esc(when)}</p><h1>{esc(name)}</h1><p class="lede">{esc(intro)}</p>'
        if emp:
            if emp["name"] != name:
                body += f'<p>One of the realms of <a href="{esc(emp_path[emp["id"]])}">{esc(emp["name"])}</a>. {esc(sentences(emp["summary"], 2))}</p>'
            else:
                body += f'<p>{esc(sentences(emp["summary"], 3))} <a href="{esc(emp_path[emp["id"]])}">More about {esc(emp["name"])}</a>.</p>'
        elif note:
            body += f'<p>{esc(note["text"])}</p>'
        body += cta(app_realm(pk[0], n), f"See {name} on the map in {yr(pk[0])}")
        if img and img.get("thumb"):
            body += figure({"image": img["thumb"], "page": img.get("page"), "caption": f"Reference map: {re.sub(r'^File:|\.[a-z]+$', '', img.get('file') or '')}",
                            "credit": img.get("artist"), "license": img.get("license")})
        ext = [f'<a href="{esc(wiki(wt))}" rel="noopener">Wikipedia: {esc(wt)}</a>'] if wt else []
        if wd:
            ext.append(f'<a href="https://www.wikidata.org/wiki/{esc(wd)}" rel="noopener">Wikidata {esc(wd)}</a>')
        body += facts([("Capital", esc((note or {}).get("capital") or "")),
                       ("On the map", esc(span(a, b) if not alive else f"{yr(a)} – today")),
                       ("Greatest extent", esc(f"{yr(pk[0])}, about {km2(pk[2])}")),
                       ("Part of", ", ".join(realm_text_link(g) for g in r.get("memberOf") or [])),
                       ("Read more", " · ".join(ext))])
        rows = "".join(f"<tr><td>{esc(span(f, t))}</td><td>{esc(km2(ar))}</td></tr>" for f, t, ar in r["tl"])
        body += f'<section><h2>Territory through time</h2><table class="tl"><thead><tr><th>Years</th><th>Area drawn</th></tr></thead><tbody>{rows}</tbody></table></section>'
        body += links([realm_link(m) for m in sorted(members_of.get(n, []), key=lambda m: (r_start(m), m))], "Member realms")
        rel = []
        if emp:
            rel.append((emp_path[emp["id"]], emp["name"], "empire"))
        jr = journeys_by_clio.get(n)
        if jr and (not emp or journey_page[jr["id"]] != emp_path[emp["id"]]):
            rel.append((journey_page[jr["id"]], jr["name"], "empire story"))
        rel += [(f"/wars/{w['id']}/", w["name"], w["dateLabel"]) for w in wars_by_clio.get(n, [])]
        rel += [(era_path(x), f"The world in {yr(x['year'])}: {x['title']}", "chapter") for x in eras_by_clio.get(n, [])]
        body += links(rel, "Related")
        about = {"@type": "Country", "name": name}
        same = ([wiki(wt)] if wt else []) + ([f"https://www.wikidata.org/wiki/{wd}"] if wd else [])
        if same:
            about["sameAs"] = same
        ld = article_ld(path, f"{name} ({when})", desc, img and img.get("thumb"), about,
                        {"temporalCoverage": f"{iso(a)}/{'..' if alive else iso(b)}"})
        og = og_image("realms", path.strip("/").split("/")[-1])  # tools/og.mjs: the map at this realm, with a caption card; else its reference map
        emit("realms", path, title, desc, page(path, title, desc, body, [("Realms", "/realms/"), (name, path)],
                                               og or (img and img.get("thumb")), f"{name} on The World Atlas" if og else "Reference map of " + name, [ld]), f"{name} ({when})")

    # ---- ancient sites
    def dist(p, q):
        la1, la2 = math.radians(p[1]), math.radians(q[1])
        dl = math.radians(q[0] - p[0])
        return math.acos(max(-1, min(1, math.sin(la1) * math.sin(la2) + math.cos(la1) * math.cos(la2) * math.cos(dl))))

    for s in sites:
        path = f"/sites/{s['id']}/"
        img = s.get("image") if isinstance(s.get("image"), dict) else None
        kind = s["kind"].replace("-", " ")
        desc = clip(f"{s['name']} ({s['dateLabel']}): {sentences(s['summary'], 2)}")
        title = ttl(f"{s['name']}: {kind}", f", {s['dateLabel']}")
        body = f'<p class="kicker">Ancient site · {esc(kind.capitalize())}</p><h1>{esc(s["name"])}</h1>'
        if s.get("altNames"):
            body += f'<p class="sub">Also known as {esc(", ".join(s["altNames"]))}</p>'
        body += lede(s["summary"]) + cta(app(f"s/{quote(s['id'], safe='')}"), "See it on the map") + figure(img)
        body += facts([("Dates", esc(s["dateLabel"])), ("Still standing", "Yes" if s.get("standing") else "No, or only traces"),
                       ("UNESCO World Heritage", "Yes" if s.get("unesco") else ""),
                       ("Location", esc(f"{abs(s['lonlat'][1]):.2f}° {'N' if s['lonlat'][1] >= 0 else 'S'}, {abs(s['lonlat'][0]):.2f}° {'E' if s['lonlat'][0] >= 0 else 'W'}"))])
        if s.get("evidenceNote"):
            body += f'<section><h2>How we know</h2><p>{esc(s["evidenceNote"])}</p></section>'
        near = sorted((x for x in sites if x is not s), key=lambda x: dist(s["lonlat"], x["lonlat"]))[:6]
        body += links([(f"/sites/{x['id']}/", x["name"], x["dateLabel"]) for x in near], "Nearby sites")
        x = era_at(s["built"]) if s["built"] is not None and s["built"] >= eras[0]["year"] else None
        cul = culture_realm.get(s.get("culture"))
        body += links([(realm_path(cul), clean(cul), "archaeological culture") if cul else None,
                       (era_path(x), f"The world in {yr(x['year'])}: {x['title']}", "chapter") if x else None], "Related")
        body += sources(s["sources"])
        about = {"@type": "LandmarksOrHistoricalBuildings", "name": s["name"],
                 "geo": {"@type": "GeoCoordinates", "longitude": s["lonlat"][0], "latitude": s["lonlat"][1]}}
        ld = article_ld(path, s["name"], desc, img and img.get("image"), about)
        emit("sites", path, title, desc, page(path, title, desc, body, [("Ancient sites", "/sites/"), (s["name"], path)],
                                              img and img.get("image"), img and img.get("caption"), [ld]), f"{s['name']} ({s['dateLabel']})")

    # ---- section indexes
    def index_page(sec, heading, intro, groups):
        path = f"/{sec}/"
        n = sum(len(g[1]) for g in groups)
        title = f"{heading} | {NAME}"
        desc = clip(intro)
        body = f'<p class="kicker">{n:,} pages</p><h1>{esc(heading)}</h1><p class="lede">{esc(intro)}</p>'
        for gname, items in groups:
            lis = "".join(f'<li><a href="{esc(h)}">{esc(t)}</a>{f" <span>{esc(d)}</span>" if d else ""}</li>' for h, t, d in items)
            body += (f"<section><h2>{esc(gname)}</h2>" if gname else "<section>") + f'<ul class="links cols">{lis}</ul></section>'
        ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": heading, "url": SITE + path, "description": desc,
              "isPartOf": {"@type": "WebSite", "name": NAME, "url": SITE + "/"}, "mainEntity": {"@type": "ItemList", "numberOfItems": n,
              "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": SITE + h} for i, (h, _, _) in enumerate(x for g in groups for x in g[1])][:1000]}}
        pages["pages"].append((path, heading, desc))
        out.append((path, page(path, title, desc, body, [(SECTIONS[sec], path)], jsonld=[ld], kind="website")))

    reg_groups = {}
    for e in emp_pages:
        reg = REGIONS.get(e.get("region"), "Other")
        a, b = (e["start"], e["end"]) if not e.get("journeyOnly") else e["journeyOnly"]["span"]
        reg_groups.setdefault(reg, []).append((a, (emp_path[e["id"]], e["name"], span(a, b))))
    index_page("empires", "Empires of world history",
               f"{len(emp_pages)} empires and kingdoms from Ancient Egypt to the present, each with its story, rulers, greatest extent and the realms it ruled, mapped year by year.",
               [(k, [x for _, x in sorted(v, key=lambda t: t[0])]) for k, v in sorted(reg_groups.items(), key=lambda kv: list(REGIONS.values()).index(kv[0]) if kv[0] in REGIONS.values() else 99)])
    index_page("wars", "Wars that redrew the map",
               f"{len(wars)} wars from the Peloponnesian War to today, each told event by event with the sides, front lines and casualties.",
               [("", [(f"/wars/{w['id']}/", w["name"], w["dateLabel"]) for w in sorted(wars, key=lambda w: w["span"][0])])])
    index_page("moments", "Moments that changed the world",
               f"{len(moments)} turning points in human history, from the first farmers to the present: what happened, where, and why it mattered.",
               [("", [(f"/moments/{m['id']}/", m["title"], m["yearLabel"]) for m in moments])])
    index_page("eras", "The world, chapter by chapter",
               f"{len(eras)} snapshots of the whole world from 3000 BCE to today: the great powers, every region and the events of each period.",
               [("", [(era_path(e), f"The world in {yr(e['year'])}: {e['title']}", e["age"]) for e in eras])])
    letters = {}
    for n in sorted(R, key=lambda n: slug(clean(n))):
        k = slug(clean(n))[:1].upper()
        letters.setdefault(k if k.isalpha() else "#", []).append((realm_path(n), clean(n), span(r_start(n), r_end(n))))
    index_page("realms", "Every realm on the map",
               f"All {len(R):,} states, kingdoms, empires, countries and archaeological cultures drawn in the atlas, from the first farming cultures to today, with the land each held through time.",
               sorted(letters.items()))
    index_page("sites", "Ancient sites",
               f"{len(sites)} ancient sites, from rock art 45,000 years old to the cities of the first empires: what they were, how they are dated and where they stand.",
               [("", [(f"/sites/{s['id']}/", s["name"], s["dateLabel"]) for s in sites])])

    # ---- about
    def L(url, text):
        return f'<a href="{esc(url)}" rel="noopener">{esc(text)}</a>'
    n_cult = sum(1 for lst in recon.values() if lst[0][0].get("kind") == "cultures")
    n_corr = len(J("corrections.json").get("realms") or {})
    n_leads = sum(1 for k in media if k.startswith("empire:"))
    n_moment_pics = sum(1 for k in media if k.startswith("moment:"))
    n_portraits = sum(1 for k in media if k.startswith("ruler:"))
    n_site_pics = sum(1 for x in sites if isinstance(x.get("image"), dict) and x["image"].get("image"))
    ol = lambda items: '<ol class="credits">' + "".join(f"<li>{x}</li>" for x in items) + "</ol>"
    path = "/about/"
    desc = clip(f"About {NAME} by {AUTHOR}: an interactive map of world history from 10,000 BCE to today, inspired by Bharat Rajya and built on the Cliopatria border data, with every source credited.")
    body = f'<p class="kicker">About</p><h1>{NAME}</h1>'
    body += (f'<p class="lede">{esc(TAGLINE)}: drag the timeline to any year and see who ruled what, how far every empire reached, '
             'the wars that redrew the map and the moments that changed it.</p>')
    body += f'<p class="byline">Made by <b>{AUTHOR}</b> · <a href="mailto:{EMAIL}">{EMAIL}</a></p>'
    body += ('<aside class="callout"><p class="kicker">Inspired by</p><p class="big">' + L("https://www.bharatrajya.com/", "bharatrajya.com") + '</p>'
             '<p>The idea for this atlas came from <b>Bharat Rajya</b>, an interactive map of the kingdoms of Indian history. '
             'Thank you for showing what a history map can be.</p></aside>')
    body += cta("/", "Open the atlas")
    body += facts([("Empires", f'<a href="/empires/">{len(emp_pages)}</a>'), ("Wars", f'<a href="/wars/">{len(wars)}</a>'),
                   ("Moments", f'<a href="/moments/">{len(moments)}</a>'), ("Chapters", f'<a href="/eras/">{len(eras)}</a>'),
                   ("Realms on the map", f'<a href="/realms/">{len(R):,}</a>'), ("Ancient sites", f'<a href="/sites/">{len(sites)}</a>')])
    body += ('<section><h2>What it shows</h2>'
             '<p><b>Any year, sourced borders.</b> State borders come from Cliopatria, a peer-reviewed dataset of more than 1,600 polities with '
             'year-by-year territories from 3400 BCE, and from Natural Earth after 1992. Where the data leaves states out or contradicts '
             'scholarship, the atlas adds reviewed corrections and reconstructions, each with its sources.</p>'
             '<p><b>Who ruled what.</b> Colonies and member states share their empire\'s colour. Click a realm to see its territory through '
             'time, its greatest extent, its rulers and its story.</p>'
             f'<p><b>Stories.</b> {len(journeys)} empire stories follow an empire reign by reign; {len(wars)} wars are told event by event with '
             f'their front lines; {len(moments)} moments mark the turning points of history; {len(eras)} chapters describe the whole world, '
             'region by region, at moments from 3000 BCE to today.</p>'
             f'<p><b>Before writing.</b> From 10,000 BCE the map shows the ice-age coastline, {n_cult} archaeological cultures and '
             f'{len(sites)} ancient sites, marked as known from archaeology.</p>'
             '<p><b>Before people.</b> The same timeline runs back past 10,000 BCE to <a href="/earth/">the ancient Earth</a>: a globe of its '
             'continents in every geological period from its formation 4.57 billion years ago, with stories of life and '
             '<a href="/earth-life-sizes/">galleries of animals by size</a>. Before that, <a href="/universe/">a film of the universe</a> '
             'runs from the Big Bang to the young Earth, beside <a href="/universe/stories/">nine stories</a> about the planets, the stars, the galaxies, the search for life beyond the Earth and the far future.</p>'
             '<p>All historical borders are scholarly approximations. Areas with no recorded state are grey; peoples and polities missing from '
             'the border data appear as an approximate hatched layer.</p></section>')
    body += '<section><h2>Credits</h2>'
    body += '<h3>Inspiration</h3>' + ol(["<b>" + L("https://www.bharatrajya.com/", "Bharat Rajya") + "</b> (bharatrajya.com), the interactive map of the kingdoms of Indian history that gave the idea for this atlas."])
    body += '<h3>Borders and map data</h3>' + ol([
        "<b>State borders</b>: " + L("https://github.com/Seshat-Global-History-Databank/cliopatria", "Cliopatria") + ", Seshat Global History Databank (" + L("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0") + "); paper in <i>Scientific Data</i> (2025), " + L("https://doi.org/10.1038/s41597-025-04516-9", "doi:10.1038/s41597-025-04516-9") + ". Simplified for the web.",
        "<b>Borders from 1992 to today</b>, and island and micro states before 1992: " + L("https://www.naturalearthdata.com/", "Natural Earth") + " 1:10m countries (public domain), with the changes since 1992 dated (Czechoslovakia, Eritrea, Hong Kong, South Sudan, Crimea and others). Disputed places follow Natural Earth's default view.",
        "<b>Peoples and other polities</b> (hatched layer): " + L("https://github.com/aourednik/historical-basemaps", "historical-basemaps") + " by André Ourednik (GPL-3.0).",
        f"<b>Map corrections</b>: {n_corr} realms carry reviewed fixes or notes where the border data contradicts scholarship, each with its sources.",
        "<b>Reconstruction layers</b> (for example Sangam-age Tamilakam, Africa's missing states, the princely states of India), <b>archaeological cultures and ancient sites</b>: compiled for this atlas from the publications cited on each page.",
        "<b>Rivers, lakes and sea names</b>: " + L("https://www.naturalearthdata.com/", "Natural Earth") + " 1:50m (public domain).",
        "<b>Disputed areas</b>: Natural Earth 1:10m admin-0 disputed areas (public domain).",
        "<b>Terrain shading and the ice-age coastline</b>: " + L("https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO5/TOPO/ETOPO5/", "NOAA ETOPO5") + " world elevation grid (public domain).",
        "<b>Ice-age sea level</b>: Lambeck, Rouby, Purcell, Sun &amp; Sambridge 2014, “Sea level and global ice volumes from the Last Glacial Maximum to the Holocene”, <i>PNAS</i> 111:15296 (" + L("https://doi.org/10.1073/pnas.1411762111", "doi:10.1073/pnas.1411762111") + ").",
        "<b>Ice sheets</b>: NADI-1, Dalton et al. 2023, <i>Quaternary Science Reviews</i> 321:108345 (" + L("https://zenodo.org/records/8161764", "data, CC BY 4.0") + "); DATED-1, Hughes et al. 2016, <i>Boreas</i> 45:1–45 (" + L("https://doi.pangaea.de/10.1594/PANGAEA.848117", "data, CC BY 3.0") + "); Stroeven et al. 2016 for Scandinavia's last ice; present-day Greenland ice from Natural Earth.",
        "<b>War storyboards</b>: front lines, occupied areas and battles traced for this atlas from campaign maps (West Point atlases and Wikimedia Commons maps) and cited statements; each war lists its sources.",
    ])
    body += '<h3 id="lines">Population, cities and temperature (the lines above the home page\'s timeline)</h3>' + ol([
        "World population: " + L("https://ourworldindata.org/grapher/population", "Our World in Data, Population, long-run data") + ", from HYDE 3.3 (Klein Goldewijk et al. 2017, <i>Earth System Science Data</i> 9:927) to 1800, Gapminder v7 to 1950 and UN World Population Prospects 2024 after (CC BY 4.0). Figures before about 1800 are modelled estimates, uncertain by up to a factor of two in early times.",
        "The largest city: Reba, Reitsma &amp; Seto 2016, " + L("https://doi.org/10.1038/sdata.2016.34", "“Spatializing 6,000 years of global urbanization from 3700 BC to AD 2000”") + ", <i>Scientific Data</i> 3:160034 (CC BY 4.0), from Modelski 2003 to AD 900 and Chandler 1987 after; then " + L("https://population.un.org/wup/", "UN World Urbanization Prospects 2018") + " (urban agglomerations, CC BY 3.0 IGO) from 1950, with its projections after 2018. Ancient figures are rounded guesses, and the compilers disagree (for AD 1000 Modelski has Baghdad at 1.5 million, Chandler Córdoba at 450,000). The UN's 2025 revision draws cities differently and ranks Jakarta first.",
        "Global temperature: Kaufman et al. 2020, " + L("https://doi.org/10.1038/s41597-020-0530-7", "“Holocene global mean surface temperature, a multi-method reconstruction approach”") + ", <i>Scientific Data</i> 7:201, 100-year averages to 1750 against 1800–1900; then HadCRUT5.1 (Morice et al. 2021, <i>Journal of Geophysical Research: Atmospheres</i> 126:e2019JD032361) against its 1850–1900 mean, by decade to the 2010s and by year after. Contains public sector information licensed under the Open Government Licence v3.0. The reconstruction cannot show short peaks, and other reconstructions (Osman et al. 2021) draw the last 10,000 years without the warm peak about 6,500 years ago."])
    body += '<h3>Pictures</h3>' + ol([
        "<b>" + L("https://commons.wikimedia.org/", "Wikimedia Commons") + f"</b>: {len(commons):,} reference maps, {n_leads} empire pictures and {n_site_pics} site photos, each credited with its author and licence where it appears (CC BY, CC BY-SA, CC0 or public domain).",
        f"<b>Period photos and newspapers</b> ({n_moment_pics} moments): Wikimedia Commons, the Library of Congress (Chronicling America), the US National Archives, UN Archives and the Internet Archive, each credited where shown.",
        f"<b>Ruler portraits</b> ({n_portraits}): lead images of Wikipedia articles, matched through Wikidata, freely licensed on Wikimedia Commons and credited per portrait.",
    ])
    body += '<h3>Facts and writing</h3>' + ol([
        "Chapters, empire profiles, moments, wars and empire stories are written for this atlas and fact-checked against " + L("https://en.wikipedia.org/", "Wikipedia") + " (cited statements only), " + L("https://www.wikidata.org/", "Wikidata") + ", " + L("https://seshat-db.com/", "Seshat") + ", Britannica-level references, museum and university pages, Taagepera and Turchin for empire areas, and regional authorities such as Schwartzberg, Majumdar, the Imperial Gazetteer and the <i>Cambridge Ancient History</i>. Every page lists its own sources.",
        "The twelve world regions follow the rows of the SenseForMaps decade-by-decade timeline poster.",
    ])
    body += '<h3>Software and fonts</h3>' + ol([
        L("https://d3js.org/", "D3.js") + " by Mike Bostock (ISC) and " + L("https://github.com/mapbox/earcut", "earcut") + " by Mapbox (ISC).",
        L("https://fonts.google.com/specimen/Source+Serif+4", "Source Serif 4") + " (Frank Grie\u00dfhammer, Adobe) and " + L("https://rsms.me/inter/", "Inter") + " (Rasmus Andersson), both SIL Open Font License, served from this site.",
        "Data prepared with Python and " + L("https://ffmpeg.org/", "FFmpeg") + "; hosted on Cloudflare Pages. Built with the help of Claude (Anthropic).",
    ])
    body += ('<h3>Licence</h3><p>The atlas\'s code and its own writing are released under the '
             + L("https://github.com/dineshvaradharajan/atlas-of-empires/blob/main/LICENSE", "MIT licence")
             + '. The datasets and images keep their own licences, credited here and wherever they appear.</p></section>')
    body += (f'<section><h2>Contact and corrections</h2><p>Write to {AUTHOR} at <a href="mailto:{EMAIL}">{EMAIL}</a>, or open an issue on '
             + L("https://github.com/dineshvaradharajan/atlas-of-empires", "GitHub")
             + '. Errors in the Cliopatria borders are best reported to '
             + L("https://github.com/Seshat-Global-History-Databank/cliopatria", "Cliopatria")
             + ' as well, so that every user of the dataset benefits.</p></section>')
    ld = {"@context": "https://schema.org", "@type": "AboutPage", "name": f"About {NAME}", "url": SITE + path, "description": desc,
          "isPartOf": {"@type": "WebSite", "name": NAME, "url": SITE + "/"},
          "mainEntity": {"@type": "WebSite", "name": NAME, "url": SITE + "/", "image": DEFAULT_IMAGE, "creator": PERSON,
                         "license": "https://github.com/dineshvaradharajan/atlas-of-empires/blob/main/LICENSE"}}
    pages["pages"].append((path, f"About {NAME}", desc))
    out.append((path, page(path, f"About {NAME}: credits and sources", desc, body, [("About", path)], jsonld=[ld], kind="website")))

    # ---- 404 (a real "not found" also stops Cloudflare Pages serving the map for every unknown path)
    body404 = ('<h1>Page not found</h1><p class="lede">There is no page at this address. The map and every story start from the home page.</p>'
               + cta("/", "Open the atlas") + links([(f"/{k}/", v, None) for k, v in SECTIONS.items()]
                                                    + [("/earth/", "The ancient Earth", None), ("/universe/", "The universe before the Earth", None), ("/about/", "About", None)], "Browse"))
    out.append(("/404.html", page("/404.html", f"Page not found | {NAME}", "This page isn't in the atlas.", body404, kind="website")
                .replace('<link rel="canonical" href="https://www.worldatlas.site/404.html">\n', '<meta name="robots" content="noindex">\n')))

    # ---- the Earth's periods and stories: what the share button on the Earth's side of the atlas links to (public/one/one.js, earthShare)
    EH = J("earth-history.json")
    join = 0.012026  # 10,000 BCE in millions of years ago: the Earth's side ends there
    def ago(ma):
        n, u = (ma / 1000, "billion") if ma >= 1000 else (ma, "million") if ma >= 1 else (round(ma * 1e6, -3), "")
        return f"{f'{n:,.2f}'.rstrip('0').rstrip('.') if u else f'{n:,.0f}'}{f' {u}' if u else ''} years ago"
    def between(a, b):
        x, y = ago(a), ago(max(b, join))
        u = x.split(" ", 1)[1]
        return f"{x.split(' ')[0]} to {y}" if y.split(" ", 1)[1] == u else f"{x.replace(' years ago', '')} to {y}"
    parents = {u["parent"] for u in EH["units"]}
    eunits = sorted([u for u in EH["units"] if u["id"] not in parents and u["from"] > join and u["to"] < u["from"] and u["id"] != "holocene"], key=lambda u: -u["from"])
    estories = sorted(EH["stories"], key=lambda s: -s["from"])
    e_hash = lambda u: (lambda m: f"earth/{round(m, 1) if m >= 10 else round(m, 2):g}")((u["from"] + max(u["to"], join)) / 2)
    crumb = ("The ancient Earth", "/earth/")
    galleries = size_galleries(P)
    gallery_of = {}  # period id -> its gallery (the first gallery covers the Triassic and the Jurassic)
    for g in galleries:
        for u in EH["units"]:
            if re.search(rf"\b{re.escape(u['name'])}\b", g[1]):
                gallery_of.setdefault(u["id"], g)
    for i, u in enumerate(eunits):
        path, when, name = f"/earth/{u['id']}/", between(u["from"], u["to"]), u["name"]
        desc = clip(f"{name} ({when}): {sentences(u['world'], 2)}")
        body = f'<p class="kicker">The Earth · {esc(u["rank"])} · {esc(when)}</p><h1>{esc(name)}</h1><p class="lede">{esc(u.get("tagline") or "")}</p>'
        body += cta(app(e_hash(u)), f"See the Earth in the {name}")
        for h, k in (("The world", "world"), ("Life", "life"), ("Climate", "climate")):
            if u.get(k):
                body += f"<section><h2>{h}</h2><p>{esc(u[k])}</p></section>"
        if u.get("evidenceNote"):
            body += f'<section><h2>How we know</h2><p>{esc(u["evidenceNote"])}</p></section>'
        if u["id"] in gallery_of:
            body += links([gallery_of[u["id"]]], "Animals by size")
        body += links([(f"/earth/{x['id']}/", x["name"], between(x["from"], x["to"])) for x in eunits[max(0, i - 1):i] + eunits[i + 1:i + 2]], "Before and after")
        body += sources(u.get("sources"))
        emit("earth", path, ttl(f"The {name} ({when})", ": the ancient Earth"), desc, page(path, ttl(f"The {name} ({when})", ": the ancient Earth"), desc, body, [crumb, (name, path)],
             og_image("earth", u["id"]), f"A globe of the Earth in the {name}", [article_ld(path, f"The {name} ({when})", desc, None)]), f"{name} ({when})")
    for s in estories:
        path, when = f"/earth/stories/{s['id']}/", between(s["from"], s["to"])
        desc = clip(s["summary"])
        body = f'<p class="kicker">The Earth · story · {esc(when)}</p><h1>{esc(s["title"])}</h1>' + lede(s["summary"]) + cta(app(f"earth/s/{s['id']}/1"), "Follow this story on the globe")
        body += "".join(f'<section><h2>{esc(c["title"])}</h2><p class="note">{esc(c.get("dateLabel") or ago(c["ma"]))}{" · " + esc(c["place"]) if c.get("place") else ""}</p><p>{esc(c["text"])}</p></section>' for c in s["chapters"])
        body += links([(f"/earth/stories/{x['id']}/", x["title"], between(x["from"], x["to"])) for x in estories if x is not s], "More stories")
        body += sources(list({x["url"]: x for c in s["chapters"] for x in c.get("sources") or []}.values()))
        emit("earth", path, ttl(s["title"], ": a story of the ancient Earth"), desc, page(path, ttl(s["title"], ": a story of the ancient Earth"), desc, body, [crumb, (s["title"], path)],
             og_image("earth", f"story-{s['id']}"), s["title"], [article_ld(path, s["title"], desc, None)]), s["title"])
    desc = "The ancient Earth, from its formation 4.57 billion years ago to the first peoples: every geological period and six stories of life, each on a globe of its time."
    body = ('<h1>The ancient Earth</h1><p class="lede">' + esc(desc) + "</p>" + cta(app("earth/150"), "Open the globe")
            + links([(f"/earth/stories/{s['id']}/", s["title"], between(s["from"], s["to"])) for s in estories], "Stories")
            + links([(f"/earth/{u['id']}/", u["name"], between(u["from"], u["to"])) for u in eunits], "Periods")
            + links(galleries, "Animals by size")
            + links([("/universe/", "The universe before the Earth", "A film from the Big Bang, 13.8 billion years ago, to the young Earth, in ten scenes"),
                     ("/universe/stories/", "Stories of the universe", "Nine animated stories: the planets, the stars, the nearest stars and galaxies, the size of the universe, exoplanets, the Fermi paradox, the trip to Proxima b, the far future")], "Before the Earth"))
    pages["earth"].insert(0, ("/earth/", "The ancient Earth", desc))
    out.append(("/earth/", page("/earth/", ttl("The ancient Earth", ": periods and stories"), desc, body, [crumb], og_image("earth", "earth-history"), "A globe of the ancient Earth", (), "website")))

    # ---- write
    for k in OUTPUTS:
        p = os.path.join(P, k)
        if os.path.isdir(p):
            shutil.rmtree(p)
        elif os.path.exists(p):
            os.remove(p)
    for f in os.listdir(P):
        if re.match(r"sitemap-.*\.xml$", f):
            os.remove(os.path.join(P, f))
    paths = set()
    for path, h in out:
        assert path not in paths, path
        paths.add(path)
        fp = os.path.join(P, path.lstrip("/"), "index.html") if path.endswith("/") else os.path.join(P, path.lstrip("/"))
        os.makedirs(os.path.dirname(fp), exist_ok=True)
        with open(fp, "w", encoding="utf-8") as fh:
            fh.write(h)

    # every internal link must land on a page
    bad = set()
    for path, h in out:
        for href in re.findall(r'href="(/[^"#]*)"', h):
            if href not in paths and not os.path.exists(os.path.join(P, href.lstrip("/"))) and href != "/":
                bad.add((path, href))
    if bad:
        for b in sorted(bad)[:20]:
            print("broken link:", *b, file=sys.stderr)
        sys.exit(f"{len(bad)} broken internal links")

    # ---- sitemaps
    # The two interactive pages change with every release, so they carry the date of this one; the plain pages do not claim a date
    # they cannot vouch for. "/" is the atlas itself: the Earth's past and World history under one timeline. World history on its own
    # (/world) is the frame inside it and is not listed.
    released = datetime.date.today().isoformat()
    LIVE = {"/", "/earth-history/", "/universe/", "/universe/stories/"}
    def urlset(items):
        return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                + "".join(f"<url><loc>{esc(SITE + p)}</loc>{f'<lastmod>{released}</lastmod>' if p in LIVE else ''}</url>\n" for p in items) + "</urlset>\n")
    maps = []
    hand = ["/", "/earth-history/", "/universe/", "/universe/stories/"] + [g[0] for g in galleries]  # pages written by hand, not by this script
    for sec, items in [("pages", hand + [p for p, _, _ in pages["pages"]])] + [(k, [p for p, _, _ in pages[k]]) for k in ["earth"] + list(SECTIONS)]:
        name = f"sitemap-{sec}.xml"
        open(os.path.join(P, name), "w", encoding="utf-8").write(urlset(items))
        maps.append(name)
    open(os.path.join(P, "sitemap.xml"), "w", encoding="utf-8").write(
        '<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"<sitemap><loc>{SITE}/{m}</loc>{f'<lastmod>{released}</lastmod>' if m == 'sitemap-pages.xml' else ''}</sitemap>\n" for m in maps) + "</sitemapindex>\n")

    # ---- llms.txt (https://llmstxt.org)
    L = [f"# {NAME}", "",
         f"> {TAGLINE}: who ruled what in any year, how far every empire reached, the wars that redrew the map and the moments that "
         "changed it. State borders come from Cliopatria (Seshat Global History Databank, CC BY 4.0) and Natural Earth; the narrative "
         "text is written for the atlas and cites its sources on every page.", "",
         f"The interactive atlas is at {SITE}/ : one timeline from the Earth's formation 4.57 billion years ago to today. From 10,000 BCE "
         "it is the map of peoples, states and empires; before that, a globe of the ancient Earth. Every page below is plain HTML with "
         "the same text the map shows, and a link that opens the atlas at that view. Years are written as in the atlas: negative or BCE "
         f"years before the common era. Addresses on the atlas: {SITE}/#1492 opens a year, {SITE}/#earth/150 opens the Earth "
         f"150 million years ago. Before the Earth, {SITE}/universe/ is an animated film from the Big Bang to the young Earth.", ""]
    def sec(title, key, limit=None):
        L.append(f"## {title}")
        L.append("")
        L.append(f"- [{SECTIONS.get(key, title)}: all pages]({SITE}/{key}/)")
        for p, t, d in pages[key][:limit]:
            L.append(f"- [{t}]({SITE}{p}): {d}")
        L.append("")
    sec("Chapters: the whole world at 49 moments in time", "eras")
    sec("Empires", "empires")
    sec("Wars", "wars")
    sec("Moments that changed the world", "moments")
    L += ["## The ancient Earth", "",
          f"- [The ancient Earth: all pages]({SITE}/earth/): every geological period from the Earth's formation 4.57 billion years ago to 10,000 BCE, "
          "and six stories of life, each with a globe of its time (continents after PALEOMAP, Scotese and Wright 2018, CC BY 4.0)"]
    L += [f"- [{t}]({SITE}{p}): {d.removeprefix(t + ': ')}" for p, t, d in pages["earth"][1:]]  # a period's line starts with its name and dates, already in the link
    L += [f"- [{t}]({SITE}{p}): {d}" for p, t, d in galleries]
    L += [f"- [Earth history]({SITE}/earth-history/): an older page of its own with a globe of the ancient Earth from its formation to today: "
          "how the continents moved, what changed in every geological period, when each group of living things first appeared, and step-by-step "
          "stories such as the Cambrian explosion and the Great Dying", ""]
    scenes, films, ustories = universe_lists(P)
    L += ["## The universe before the Earth", "",
          f"- [The universe before the Earth]({SITE}/universe/): an animated film from the Big Bang, 13.8 billion years ago, to the birth of the Earth, "
          "4.57 billion years ago, in ten scenes. Each scene says how sure the science is and cites its sources; the pictures are artist's impressions. "
          f"{SITE}/universe/#3 opens the third scene."]
    L += [f"- [Scene {i + 1}: {t}]({SITE}{p}): {d}" for i, (p, t, d) in enumerate(scenes)]
    L += [f"- [{t}]({SITE}{p}): a story through the film's turning points. {d}" for p, t, d in films]
    L += [f"- [Stories of the universe]({SITE}/universe/stories/): nine animated stories about our place among the planets, the stars and the galaxies, why we have heard from no one, how long the trip to the nearest exoplanet would take, and how it all ends; each number with its source"]
    L += [f"- [{t}]({SITE}{p}): {d}" for p, t, d in ustories]
    L += [""]
    L += ["## About", "", f"- [About {NAME}]({SITE}/about/): made by {AUTHOR} ({EMAIL}), inspired by Bharat Rajya (bharatrajya.com); what the atlas shows and every credit", "",
          "## Optional", "",
          f"- [Every realm on the map]({SITE}/realms/): {len(R):,} states, countries and archaeological cultures with their territory through time",
          f"- [Ancient sites]({SITE}/sites/): {len(sites)} archaeological sites",
          f"- [Sitemap]({SITE}/sitemap.xml)",
          "- [Source code and data](https://github.com/dineshvaradharajan/atlas-of-empires)", ""]
    # every realm's page, for the share button on its card in the atlas (public/app.js: realmPages)
    json.dump(realm_slug, open(os.path.join(P, "data", "realm-pages.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(P, "llms.txt"), "w", encoding="utf-8").write("\n".join(L))

    n = {k: len(v) for k, v in pages.items()}
    print(f"seo: {len(out)} pages ({', '.join(f'{v} {k}' for k, v in n.items())}), {len(maps)} sitemaps, llms.txt")


if __name__ == "__main__":
    main()
