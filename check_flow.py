"""End-to-end check from IFC parsing through dispatch and garage departure."""

import json
import sys
from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:8744"
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport=dict(width=1440, height=1120))
    errors = []
    requests = []
    page.on("pageerror", lambda e: errors.append(e))
    page.on("request", lambda r: requests.append((r.method, r.url)))
    page.set_default_timeout(5500)
    page.goto(url + "/building")
    page.wait_for_selector("#route button")

    def export():
        with page.expect_download() as event:
            page.click("#save")
        return json.loads(event.value.path().read_text())

    page.select_option("#width", "1.2")
    assert "58 m" in page.inner_text("#summary")
    page.check("#outage")
    assert page.is_disabled("#transfer") and page.is_disabled("#save")
    page.uncheck("#outage")
    page.select_option("#door", "0.95")
    assert page.is_disabled("#transfer")
    page.select_option("#door", "1.3")
    page.select_option("#sill", "35")
    assert page.is_disabled("#transfer")
    page.select_option("#sill", "0")
    page.select_option("#slope", "10")
    assert page.is_disabled("#transfer")
    page.select_option("#slope", "0")
    page.select_option("#turn", "1.5")
    assert page.is_disabled("#transfer")
    page.select_option("#grid", "0.5")
    assert "48 m" in page.inner_text("#summary")
    page.select_option("#grid", "1")
    page.select_option("#turn", "0")
    assert "31m" in page.inner_text("#deskInfo")
    if "--capture" in sys.argv:
        page.screenshot(path="access.png", full_page=True)
    page.click("#transfer")
    page.wait_for_selector("#dot")
    assert page.input_value("#units") == "2"
    assert page.is_disabled("#distance") and "58 m" in page.inner_text("#length")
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
            assert (
                abs(walked - (31 if r["outcome"] in ["denied", "timeout"] else 58))
                < 1e-6
            )
    page.select_option("#units", "3")
    assert (
        export()["models"][2]["summary"]["liftMean"]
        > report["models"][2]["summary"]["liftMean"]
    )
    page.select_option("#units", "2")
    page.eval_on_selector(
        "#scrub", "e=>{e.value=600;e.dispatchEvent(new Event('input'))}"
    )
    if "--capture" in sys.argv:
        page.screenshot(path="connected.png", full_page=True)
    page.select_option("#service", "5")
    assert (
        export()["departure"]["selected"]["p90"]
        < report["departure"]["selected"]["p90"]
    )
    page.select_option("#ramp", "48")
    page.select_option("#lanes", "3")
    page.select_option("#spread", "30")
    page.select_option("#meeting", "90")
    page.locator("#probe").press("End")
    assert "현재 0대" in page.inner_text("#qRead")
    assert export()["departure"]["settings"] == dict(
        lanes=3, service=5, ramp=48, spread=30, meeting=90
    )
    page.reload()
    page.wait_for_selector("#dot")
    assert "58 m" in page.inner_text("#length")
    for width in [320, 375, 430, 768, 960, 1024, 1440]:
        page.set_viewport_size(dict(width=width, height=900))
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), width
    page.click("#clearTrip")
    page.wait_for_selector("#visitor")
    assert "300 m" in page.inner_text("#length")
    assert page.evaluate("sessionStorage.getItem('wayfinding.trip.v2')===null")
    if "--capture" in sys.argv:
        page.locator("#exits").screenshot(path="exit.png")
    page.goto(url + "/building")
    page.wait_for_selector("#route button")
    page.select_option("#policy", "stairs")
    page.locator("#desk").press("End")
    page.click("#transfer")
    page.wait_for_selector("#dot")
    r = export()
    assert any(e["key"] == "stairs" for e in r["models"][0]["rows"][0]["events"])
    assert r["models"][0]["summary"]["liftMean"] == 0
    assert not errors, errors
    assert all(
        method == "GET" and link.startswith(url + "/") for method, link in requests
    ), requests
    print(
        "IFC → 58 m split / wheelchair / no-route / stair-only / exit queues / seven widths / local-only OK"
    )
    b.close()
