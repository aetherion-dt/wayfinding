"""Browser regression and optional README captures for the synthetic IFC."""

import json
import sys
import subprocess
from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:8744"
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 1440, "height": 1110})
    errors = []
    requests = []
    page.set_default_timeout(3500)
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.on("request", lambda r: requests.append((r.method, r.url)))
    page.goto(url + "/building")
    page.wait_for_selector("#route button", timeout=9000)
    assert page.locator("#floor option").count() == 3
    assert page.locator("#links button").count() == 4

    def export():
        with page.expect_download() as event:
            page.click("#save")
        return json.loads(event.value.path().read_text())

    base = export()
    assert base["cost"] == 54 and base["walk"] == 46
    assert {n[2] for n in base["path"]} == {1, 2, 3}
    if "--capture" in sys.argv:
        page.screenshot(path="building.png", full_page=True)
        page.set_viewport_size({"width": 1200, "height": 1000})
        page.add_style_tag(
            content="#stack{height:570px}#plan{height:310px}main>.row{margin:10px 0}"
        )
        cmd = "ffmpeg -y -loglevel error -threads 1 -f image2pipe -framerate 8 -i - -filter_threads 1 -vf crop=1200:874:0:0,scale=800:-2:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer -threads 1 -loop 0 building.gif"
        with subprocess.Popen(cmd.split(), stdin=subprocess.PIPE) as proc:
            for j in range(56):
                page.eval_on_selector(
                    "#move",
                    "(el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))}",
                    min(1000, max(0, (j - 3) * 21)),
                )
                proc.stdin.write(page.screenshot())
        assert proc.returncode == 0
        page.click("#demo")
        page.wait_for_selector("#busy", state="hidden")
    page.select_option("#policy", "stairs")
    stairs = export()
    assert stairs["cost"] >= base["cost"] and any(
        s["arrow"] == "ST" for s in stairs["signs"]
    )
    page.select_option("#policy", "lift")
    assert export()["cost"] == base["cost"]
    page.click("#count")
    for _ in range(2):
        page.locator("#links button").filter(has_text="EV").first.click()
    assert page.is_disabled("#save") and "없습니다" in page.inner_text("#message")

    def pick(level, rx, ry):
        page.select_option("#floor", index=level)
        box = page.locator("#plan").bounding_box()
        k = min((box["width"] - 32) / 30, (box["height"] - 36) / 18)
        page.mouse.click(
            box["x"] + box["width"] / 2 + (rx - 15) * k,
            box["y"] + box["height"] / 2 + (ry - 9) * k,
        )

    page.click('[data-tool="lift"]')
    pick(0, 24.5, 14.5)
    pick(2, 24.5, 14.5)
    assert not page.is_disabled("#save")
    page.select_option("#policy", "all")
    page.click('[data-tool="start"]')
    pick(0, 3.5, 3.5)
    pick(1, 4.5, 4.5)
    assert export()["path"][0] == [3.5, 3.5, 1]
    page.set_input_files("#file", "example.ifc")
    page.wait_for_selector("#busy", state="hidden")
    assert export() == base
    page.set_input_files(
        "#file", {"name": "bad.ifc", "mimeType": "text/plain", "buffer": b"not a model"}
    )
    page.wait_for_selector("#message")
    assert export() == base
    page.select_option("#grid", "2")
    assert page.locator("#floor option").count() == 3
    for w in [320, 375, 768, 960, 1024, 1440]:
        page.set_viewport_size({"width": w, "height": 900})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), w
    assert not errors, errors
    assert all(
        method == "GET" and path.startswith(url + "/") for method, path in requests
    ), requests
    print(
        "IFC4 · 3 levels | lift",
        base["cost"],
        "stairs",
        stairs["cost"],
        "manual link, invalid file, roundtrip, widths, loopback OK",
    )
    b.close()
