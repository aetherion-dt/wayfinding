"""Capture the default paired path in a fixed-step 16 second walkthrough."""

from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

Path("output").mkdir(exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.goto("http://127.0.0.1:8744/studio")
    page.wait_for_selector("#score strong")
    assert page.is_enabled("#glb")
    page.add_style_tag(
        content="""
    details,main>.row nav,.cards section nav,.cards section p,footer,.track,header a {display:none}
    main>.row{margin:14px 0}
    .stage{height:375px}
    """
    )
    page.evaluate(
        "document.querySelector('h1').textContent='안내판 6개로 출구 찾기 · 합성 시뮬레이션'"
    )
    args = "ffmpeg -y -loglevel error -threads 1 -f image2pipe -framerate 12 -i - -an -vf crop=1280:856:0:0 -c:v libx264 -threads 2 -pix_fmt yuv420p -movflags +faststart output/tour.mp4"
    with subprocess.Popen(args.split(), stdin=subprocess.PIPE) as proc:
        for i in range(192):
            page.eval_on_selector(
                "#seek",
                "(el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))}",
                max(0, min(1, (i - 12) / 163)),
            )
            proc.stdin.write(page.screenshot())
    assert proc.returncode == 0
    browser.close()
