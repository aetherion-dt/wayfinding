"""Robots page. The exported timetables are checked here without the planner."""

import json
from itertools import combinations

from pages import OUTPUT, visit


def apart(report):
    """No shared point, no head-on step, one robot in the lift at a time."""
    robots = [r["timetable"] for r in report["robots"] if r["possible"]]
    for a, b in combinations(robots, 2):
        for i, p in enumerate(a):
            for j, q in enumerate(b):
                stay = lambda v: v["leave"] if v["leave"] is not None else 1e9
                if p["at"] == q["at"]:
                    assert p["arrive"] >= stay(q) or q["arrive"] >= stay(p), (p, q)
                if i + 1 < len(a) and j + 1 < len(b):
                    c, d = a[i + 1], b[j + 1]
                    if p["at"] == d["at"] and q["at"] == c["at"]:
                        assert p["leave"] >= d["arrive"] or q["leave"] >= c["arrive"]
    rides = sorted(
        (p["leave"], c["arrive"])
        for r in robots
        for p, c in zip(r, r[1:])
        if p["at"][2] != c["at"][2]
    )
    for (_, end), (start, _) in zip(rides, rides[1:]):
        assert start >= end, "two robots in one lift"
    for r in robots:
        for p, c in zip(r, r[1:]):
            far = abs(p["at"][0] - c["at"][0]) + abs(p["at"][1] - c["at"][1])
            if p["at"][2] == c["at"][2]:
                assert far <= 1.0001 and c["arrive"] - p["leave"] >= far - 1e-6


with visit() as v:
    page = v.open("robots.html")
    read, loc = page.inner_text, page.locator
    page.screenshot(path=OUTPUT / "robots.png")

    def export():
        return json.loads(v.save("#save").read_text())

    first = export()
    assert first["simulated"] and len(first["robots"]) == 4
    apart(first)
    assert "0회" in loc("#compare button").nth(1).inner_text()
    alone = loc("#compare button").nth(0)
    assert "6회" in alone.inner_text()
    alone.click()
    assert "마주친 곳" == read("#waitsTitle") and loc("#waits li").count() == 6
    loc("#compare button").nth(1).click()
    assert "기다린 곳" == read("#waitsTitle")

    # The list, the slider and the clock are one time.
    loc("#waits button").nth(2).click()
    assert "기다리는 중" in read("#jobs")
    page.locator("#seek").focus()
    page.keyboard.press("Home")
    assert read("#clock").startswith("0:00")
    page.click("#play")
    page.wait_for_timeout(400)
    page.click("#play")
    assert float(page.input_value("#seek")) > 1

    # Priority, a stopped lift, a closed door and a wider robot.
    loc(".sooner").nth(3).click()
    apart(export())
    page.click("#reset")
    page.check("#outage")
    blocked = export()
    assert not blocked["robots"][0]["possible"]
    assert "승강기" in blocked["robots"][0]["reason"] and "승강기" in read("#jobs")
    page.uncheck("#outage")
    page.select_option("#shut", "35")
    assert not export()["robots"][0]["possible"] and "D35" in read("#jobs")
    loc("#closed button").click()
    page.select_option("#width", "1.2")
    apart(export())
    page.click("#reset")
    assert export() == first
    for _ in range(2):
        page.click("#add")
    assert page.is_disabled("#add") and len(export()["robots"]) == 6
    apart(export())
    # A reload keeps the jobs and the limits; the first example clears them.
    page.check("#outage")
    page.select_option("#width", "0.9")
    page.select_option("#shut", "35")
    held = export()
    page.reload()
    page.wait_for_selector("#jobs > li")
    assert export() == held
    page.click("#reset")
    assert "?" not in page.url

    # A file without enough rooms is said to be so, and the sample stays.
    v.open("index.html")
    page.set_input_files("#pick", "example.ifc")
    page.wait_for_selector("#sample:visible")
    v.open("robots.html")
    assert loc("#problem").is_visible() and loc("#jobs > li").count() == 4

with visit(width=390, height=844, lang="en", has_touch=True, is_mobile=True) as v:
    page = v.open("robots.html")
    for lang in ("ko", "en", "ja"):
        page.select_option("#language", lang)
        v.fits()
    page.locator("#jobs button").nth(1).tap()
    v.fits()
print("Robots: timetables kept apart, reasons, priority, limits, 3 languages OK")
