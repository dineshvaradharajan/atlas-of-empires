#!/usr/bin/env python3
"""Writes the three series shown above the home page's timeline (public/lines.js, between /*DATA*/ and /*END*/) from content/lines/:

  world-population.json    Our World in Data's long-run world population: HYDE 3.3 to 1800, Gapminder to 1950, UN WPP 2024 after
                           (CC BY 4.0). The UN's projections (2024 on) are left out: the line ends at the last estimate.
  largest-city.json        The largest city at each date: Reba, Reitsma & Seto 2016 (Scientific Data 3:160034, CC BY 4.0), from
                           Modelski 2003 to AD 900 and Chandler 1987 after; then UN World Urbanization Prospects 2018 (urban
                           agglomerations, CC BY 3.0 IGO) for 1950-2025, kept as one series by one method. The file's own 1975-2025
                           points use the 2025 revision's new city outlines, which rank Jakarta first; they are not mixed in.
  global-temperature.json  Global mean surface temperature against the 19th century: Kaufman et al. 2020 (Temp12k, 100-year bins,
                           Scientific Data 7:201) to 1750, then HadCRUT5.1 (Met Office, Open Government Licence v3), decades to the 2010s
                           and single years after, set to its own 1850-1900 mean.

Each file names its download addresses, licence, citation and how it was cut down. Stdlib only.  Run: python3 -I tools/lines.py
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = os.path.join(ROOT, "content", "lines")
JS = os.path.join(ROOT, "public", "lines.js")
J = lambda f: json.load(open(os.path.join(C, f), encoding="utf-8"))
# the atlas names a city as it was called then (its own maps do the same)
THEN = {"Istanbul": ("Constantinople", 1930), "Xian": ("Chang'an", 1000)}


def city_name(name, year):
    names = [THEN[n][0] if n in THEN and year < THEN[n][1] else n for n in name.split(" / ")]
    return names[0] if len(names) == 1 else f"{names[0]} and {names[1]}" if len(names) == 2 else f"{names[0]} and {len(names) - 1} others, tied"


def main():
    pop = [[p["year"], p["value"]] for p in J("world-population.json")["points"] if not p.get("projection")]
    lc = J("largest-city.json")
    city = [[p["year"], p["value"], city_name(p["city"], p["year"])] for p in lc["points"] if p["year"] < 1950]
    city += [[p["year"], p["value"], city_name(p["city"].split(" (")[0], p["year"])] for p in lc["alt_wup2018_1950_2025"]]
    temp = [[p["year"], round(p["value"], 2)] for p in J("global-temperature.json")["points"]]
    for name, s in (("pop", pop), ("city", city), ("temp", temp)):
        assert s and all(a[0] < b[0] for a, b in zip(s, s[1:])), f"{name}: years must rise"
    data = {"pop": pop, "city": city, "temp": temp, "tempBase": "the 1800s",
            "credit": "Our World in Data (HYDE, Gapminder, UN); Reba et al. 2016 and the UN (cities); Kaufman et al. 2020 and HadCRUT5 (temperature). Early values are rough estimates."}
    js = open(JS, encoding="utf-8").read()
    js, n = re.subn(r"/\*DATA\*/.*?/\*END\*/", lambda m: "/*DATA*/" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "/*END*/", js, flags=re.S)
    if n != 1:
        raise SystemExit("lines.js: expected one /*DATA*/ ... /*END*/")
    open(JS, "w", encoding="utf-8").write(js)
    print(f"lines.js: {len(pop)} population, {len(city)} city and {len(temp)} temperature points")


if __name__ == "__main__":
    main()
