"""Split the deployed copy's public/data/content.json in two, so World history's first map waits for less.

The page fetches content.json before it draws anything, and the whole file (about 440 KB compressed) took most of a phone's
first seconds. Most of it is reading matter for cards nobody has opened yet: an empire's summary, rulers, sources and legacy,
a chapter's regions, powers and sources, a moment's summary, why it mattered and its sources. Those fields move to
content-more.json, which app.js fetches once the first map is up (or before it, when the address opens a card that needs
them), and merges back by id. Everything the map, the timeline, search, wars and journeys use at start stays in content.json.

The committed content.json is left whole, for tools/seo.py, tools/og.mjs and the other tools that read it; this runs on the
exported copy only, after tools/seo.py, as tools/compact.py does for the border files. Locally the page reads the whole file
and fetches nothing more.

    python3 -I tools/content_split.py --public <exported public dir>
"""
import argparse, json, os, sys

LATER = {  # section: (the field that names an item, the fields kept for later)
    "eras": ("year", ("regions", "powers", "sources")),
    "empires": ("id", ("summary", "rulers", "sources", "legacy")),
    "moments": ("id", ("summary", "why", "sources")),
}


def split(content):
    more = {}
    for sec, (key, fields) in LATER.items():
        items = content.get(sec) or []
        ids = [it.get(key) for it in items]
        if None in ids or len(set(ids)) != len(ids):  # without a unique name per item the two halves could not be joined again
            print(f"content_split: {sec} kept whole (its items have no unique {key})", file=sys.stderr)
            continue
        part = {}
        for it in items:
            later = {f: it.pop(f) for f in fields if f in it}
            if later: part[str(it[key])] = later
        more[sec] = {"key": key, "items": part}
    content["more"] = "data/content-more.json"  # app.js: the rest is there
    return content, more


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--public", required=True)
    a = ap.parse_args()
    path = os.path.join(a.public, "data", "content.json")
    whole = open(path, encoding="utf-8").read()
    light, more = split(json.loads(whole))
    # joined again as app.js does, the two halves must give back the original file, item for item
    check = json.loads(json.dumps(light)); check.pop("more")
    for sec, m in more.items():
        for it in check[sec]: it.update(m["items"].get(str(it[m["key"]]), {}))
    if check != json.loads(whole): sys.exit("content_split: the two halves do not join back into content.json; nothing written")
    dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(a.public, "data", "content-more.json"), "w", encoding="utf-8") as f: f.write(dump(more))
    with open(path, "w", encoding="utf-8") as f: f.write(dump(light))
    print(f"content_split: content.json {len(whole.encode()) // 1024} KB -> {len(dump(light).encode()) // 1024} KB, content-more.json {len(dump(more).encode()) // 1024} KB")


if __name__ == "__main__":
    main()
