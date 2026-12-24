"""Arrivals and departures, alone and with a route from the plan check."""

import json

from playwright.sync_api import expect

from pages import OUTPUT, visit


def helpers(v):
    page = v.page

    def export():
        return json.loads(v.save("#save").read_text())

    def tab(name):
        page.click("#tab-" + name)

    return page, page.inner_text, page.locator, export, tab


with visit() as v:
    v.open("arrival.html")
    page, read, loc, export, tab = helpers(v)
    page.screenshot(path=OUTPUT / "arrival.png")
    shown = [loc("#policies b").nth(i).inner_text() for i in range(3)]
    assert [s.split("%")[0] for s in shown] == ["18", "85", "87"]

    # The picture agrees with the timetable at the moment on the clock.
    report = export()
    assert report["synthetic"] and report["schema"] == "arrival/3"
    now = float(page.input_value("#seek"))
    rows = report["models"][0]["rows"]
    here = [r for r in rows if r["time"] <= now < r["time"] + r["elapsed"]]
    assert loc("#section g:last-of-type circle").count() == len(here) > 60
    came = [
        r
        for r in rows
        if r["outcome"] in ("ontime", "late") and r["time"] + r["elapsed"] <= now
    ]
    assert f"도착 {len(came)}명" in loc("#section").text_content()
    page.locator("#seek").focus()
    page.keyboard.press("End")
    assert "도착 210명" in loc("#section").text_content()

    # The visitor who loses time when lifts take turns.
    page.click("#exception")
    assert read("#person") == "#210"
    assert "6:40" in loc("#bars button").nth(1).inner_text()
    assert "7:25" in loc("#bars button").nth(2).inner_text()
    loc("#bars button").nth(1).click()
    assert read("#person") == "#210"
    assert loc("#policies button").nth(1).get_attribute("aria-pressed") == "true"
    page.select_option("#cases", "timeout")
    assert "승인 만료" in read("#bars")
    first = read("#person")
    page.click("#next")
    assert read("#person") != first
    page.click("#prev")
    assert read("#person") == first
    page.select_option("#cases", "average")
    assert not loc("#person").is_visible()

    # Nobody admitted: no arrival times are invented.
    page.select_option("#access", "denied")
    assert loc("#policies b").first.inner_text().startswith("0%")
    assert "—" in read("#bars")
    page.click("#reset")
    for key, press in [("#rate", "End"), ("#pace", "Home"), ("#deadline", "End")]:
        loc(key).focus()
        page.keyboard.press(press)
    page.select_option("#distance", "60")
    changed = export()
    assert [changed["settings"][k] for k in ("distance", "pace", "rate", "deadline")] == [
        60,
        0.6,
        12,
        25,
    ]
    assert all(len(m["rows"]) == 240 for m in changed["models"])
    page.click("#play")
    page.wait_for_timeout(300)
    page.click("#play")
    page.click("#reset")
    assert export() == report

    # Speeds from a synthetic total; anything else is refused and changes nothing.
    page.locator("#inputs summary").click()
    page.click("#sampleStats")
    expect(loc("#statsNote")).to_contain_text("43 → 159")
    assert page.is_disabled("#pace")
    page.set_input_files(
        "#stats",
        {"name": "bad.json", "mimeType": "application/json", "buffer": b'{"id":123}'},
    )
    expect(loc("#statsNote")).to_contain_text("설정은 그대로입니다")
    assert page.is_disabled("#pace")
    page.click("#clearStats")
    assert page.is_enabled("#pace")
    page.set_input_files("#stats", "observations.json")
    expect(loc("#statsNote")).to_contain_text("43 → 159")
    page.click("#reset")

    # Leaving: one more lane, faster payment and a longer ramp.
    tab("leaving")
    page.select_option("#way", "2")
    lanes = loc("#lanePick button")
    assert "112대" in lanes.nth(0).inner_text() and "17대" in lanes.nth(1).inner_text()
    lanes.nth(1).click()
    assert lanes.nth(1).get_attribute("aria-pressed") == "true"
    page.select_option("#service", "5")
    for key, value in [("ramp", 48), ("lanes", 3), ("spread", 30), ("meeting", 90)]:
        page.select_option("#" + key, str(value))
    page.locator("#probe").press("End")
    assert "0대 대기" in read("#qRead")
    tab("arriving")
    assert export()["departure"]["settings"] == dict(
        lanes=3, service=5, ramp=48, spread=30, meeting=90
    )

with visit() as v:
    # A step-free route from the plan check replaces the example trip.
    v.open("building.html", "?plan=levels")
    page, read, loc, export, tab = helpers(v)
    expect(loc("#tab-points")).to_have_attribute("aria-selected", "true")
    page.select_option("#width", "1.2")
    assert "31 m" in read("#deskInfo")
    page.click("#transfer")
    expect(loc("#source")).to_contain_text("58 m")
    assert page.input_value("#units") == "2" and page.is_disabled("#distance")
    report = export()
    assert report["settings"]["trip"]["walk"] == 58
    assert "distance" not in report["settings"]
    for m in report["models"]:
        for r in m["rows"]:
            walked = sum(
                (e["end"] - e["start"]) * r["speed"]
                for e in r["events"]
                if e["key"] == "walk"
            )
            early = r["outcome"] in ("denied", "timeout")
            assert abs(walked - (31 if early else 58)) < 1e-6
    page.select_option("#units", "3")
    crowded = export()
    assert (
        crowded["models"][2]["summary"]["liftMean"]
        > report["models"][2]["summary"]["liftMean"]
    )
    page.reload()
    expect(loc("#source")).to_contain_text("58 m")
    v.fits()
    page.click("#clearTrip")
    assert not loc("#source").is_visible()
    assert page.evaluate("sessionStorage.getItem('wayfinding.trip.v2')") is None
    # Stairs only, with reception at the end of the route.
    v.open("building.html", "?plan=levels")
    expect(loc("#tab-points")).to_have_attribute("aria-selected", "true")
    page.select_option("#width", "0")
    page.select_option("#policy", "stairs")
    loc("#desk").press("End")
    page.click("#transfer")
    expect(loc("#source")).to_contain_text("계단")
    stairs = export()["models"][0]
    assert any(e["key"] == "stairs" for e in stairs["rows"][0]["events"])
    assert stairs["summary"]["liftMean"] == 0
    # The address without a route says so.
    page.evaluate("sessionStorage.clear()")
    page.goto("about:blank")
    v.open("arrival.html", "#ifc")
    expect(loc("#source")).to_contain_text("예시 경로")

with visit() as v:
    v.open("arrival.html")
    page, read, loc, export, tab = helpers(v)
    # A reload keeps the settings and the way to receive visitors.
    loc("#rate").press("End")
    page.select_option("#distance", "160")
    loc("#policies button").nth(2).click()
    held = export()
    tab("leaving")
    page.select_option("#lanes", "2")
    page.reload()
    expect(loc("#tab-leaving")).to_have_attribute("aria-selected", "true")
    assert page.input_value("#lanes") == "2"
    tab("arriving")
    again = export()
    assert again["settings"] == held["settings"] and held["settings"]["rate"] == 12
    assert again["departure"]["policy"] == held["models"][2]["id"]
    page.click("#reset")
    assert "?" not in page.url

with visit(width=390, height=844, lang="ja", has_touch=True, is_mobile=True) as v:
    v.open("arrival.html")
    page, read, loc, export, tab = helpers(v)
    for lang in ("ko", "en", "ja"):
        page.select_option("#language", lang)
        for name in ("leaving", "arriving"):
            tab(name)
            v.fits()
    # The results stay in sight while a condition further down is changed.
    loc("#deadline").scroll_into_view_if_needed()
    box = loc("#policies").bounding_box()
    assert 0 <= box["y"] < 60
    # Nobody stands outside the drawing.
    edge = loc("#section").bounding_box()
    for dot in loc("#section circle").all():
        r = dot.bounding_box()
        assert r["x"] >= edge["x"] and r["x"] + r["width"] <= edge["x"] + edge["width"]
print("Arrivals: picture, cases, limits, totals, exit queue, plan route, 3 languages OK")
