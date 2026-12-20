"""Exercise the isolated arrival page and capture synthetic examples."""

import json
import sys
from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:8744"
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport=dict(width=1440, height=1100))
    errors = []
    requests = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: requests.append((r.method, r.url)))
    page.set_default_timeout(5000)
    page.goto(url + "/")
    page.wait_for_selector("#timeline button")
    assert "86.7%" in page.inner_text("#policies")
    page.eval_on_selector(
        "#scrub", "e=>{e.value=550;e.dispatchEvent(new Event('input'))}"
    )
    if "--capture" in sys.argv:
        page.screenshot(path="arrival.png", full_page=True)
    page.click("#exception")
    assert "#210" in page.inner_text("#person")
    assert "7:25" in page.inner_text("#pair") and "6:40" in page.inner_text("#pair")
    page.locator("#policies button").nth(1).click()
    assert "#210" in page.inner_text("#person") and "6:40" in page.inner_text(
        "#elapsed"
    )
    page.select_option("#cases", "timeout")
    page.locator("#scrub").press("End")
    assert "승인 만료" in page.inner_text("#event")
    page.select_option("#access", "denied")
    assert "도착자가 없습니다" in page.inner_text("#note")
    page.locator("#scrub").press("End")
    assert "권한 거절" in page.inner_text("#event")
    assert "—" in page.inner_text("#data")
    page.click("#reset")
    page.select_option("#distance", "60")
    assert "240 m" in page.inner_text("#length")
    page.locator("#rate").press("End")
    page.locator("#pace").press("Home")
    page.locator("#deadline").press("End")
    with page.expect_download() as event:
        page.click("#save")
    report = json.loads(event.value.path().read_text())
    assert report["synthetic"]
    assert [
        report["settings"][key] for key in ["distance", "pace", "rate", "deadline"]
    ] == [60, 0.6, 12, 25]
    assert all(len(m["rows"]) == 240 for m in report["models"])
    page.click("#play")
    page.wait_for_timeout(250)
    page.click("#play")
    assert float(page.input_value("#scrub")) > 0
    page.click("#reset")
    page.click("#next")
    assert "#002" in page.inner_text("#person")
    page.click("#prev")
    for width in [320, 375, 430, 768, 1000, 1024, 1440]:
        page.set_viewport_size(dict(width=width, height=840))
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), width
        page.click("#exception")
        assert "#210" in page.inner_text("#person")
        page.click("#reset")
    assert not errors, errors
    assert all(
        method == "GET" and path.startswith(url + "/") for method, path in requests
    ), requests
    page.goto(url + "/arrival")
    page.wait_for_selector("#timeline button")
    for path in ("/grid", "/studio", "/building"):
        assert page.request.get(url + path).status == 200
    phone = browser.new_page(
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
        device_scale_factor=2,
    )
    phone.goto(url + "/arrival")
    phone.tap("#exception")
    assert "#210" in phone.inner_text("#person")
    phone.tap("#reset")
    phone.locator("#policies button").first.tap()
    assert "현장 접수" in phone.inner_text("#current")
    if "--capture" in sys.argv:
        phone.screenshot(path="arrival-mobile.png", full_page=True)
    print(
        "Arrival UI, counterexample, denial, timeout, JSON, playback, 7 widths, touch and loopback OK"
    )
    browser.close()
