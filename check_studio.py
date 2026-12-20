"""Exercise real UI events and local file handling in Chromium."""

import json
from pathlib import Path

Path("output").mkdir(exist_ok=True)
from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:8744"
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1440, "height": 1060})
    errors = []
    requests = []
    page.on("pageerror", lambda e: errors.append(e))
    page.on("request", lambda r: requests.append((r.method, r.url)))
    page.goto(url + "/studio")
    page.wait_for_selector("#score strong")
    assert page.evaluate("!!document.querySelector('#eye').getContext('webgl2')")
    assert "14%" in page.inner_text("#score")
    page.screenshot(path="output/studio.png", full_page=True)
    with page.expect_download() as glb:
        page.click("#glb")
    glb.value.save_as("output/wayfinding.glb")
    first = page.locator("#eye").screenshot()
    page.click("#left")
    assert first != page.locator("#eye").screenshot()
    page.click("#home")
    page.keyboard.press("ArrowUp")
    assert "19.0" in page.inner_text("#loc")
    page.click("#home")
    page.click("#tour")
    page.wait_for_timeout(850)
    assert "21.0" not in page.inner_text("#loc")
    page.click("#tour")
    page.click("#home")
    page.locator("#seek").press("End")
    assert "도착" in page.inner_text("#hud")
    page.click("#failure")
    assert "미도달" in page.inner_text("#trial")
    page.click("#heat")
    page.click("#heat")
    page.click("#sample")

    def hit(x, z, w=36, h=24):
        box = page.locator("#map").bounding_box()
        k = min((box["width"] - 32) / w, (box["height"] - 30) / h)
        page.mouse.click(
            box["x"] + box["width"] / 2 + (x - w / 2) * k,
            box["y"] + box["height"] / 2 + (z - h / 2) * k,
        )

    hit(5, 15)
    hit(3, 15)
    assert "수동" in page.inner_text("#score")

    def save():
        with page.expect_download() as event:
            page.click("#save")
        return json.loads(event.value.path().read_text())

    saved = save()
    assert saved["signs"][0]["position"] == [3, 15]
    page.click("#undo")
    assert save()["signs"][0]["position"] == [5, 15]

    def load(data):
        page.click("#open")
        page.set_input_files("#file", data)
        page.click("#load")
        page.wait_for_timeout(180)

    load("gallery.dxf")
    assert "24 × 16" in page.inner_text("#dimensions")
    assert "48 m" in page.inner_text("#note")
    page.click('[data-tool="goal"]')
    hit(21, 3, 24, 16)
    assert save()["goal"] == [21, 3]
    load(
        {
            "name": "plan.json",
            "mimeType": "application/json",
            "buffer": json.dumps(saved).encode(),
        }
    )
    assert save() == saved
    load(
        {
            "name": "broken.json",
            "mimeType": "application/json",
            "buffer": b'{"walls":[]}',
        }
    )
    assert page.inner_text("#notice")
    assert save() == saved
    for width in [320, 375, 768, 960, 1024, 1440]:
        page.set_viewport_size(dict(width=width, height=900))
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), width
    assert not errors, errors
    assert all(
        method == "GET" and link.startswith(url + "/") for method, link in requests
    ), requests
    print(
        "WebGL, camera, tour, edits, DXF, export round trip, malformed input, six widths and local requests OK"
    )
    browser.close()
