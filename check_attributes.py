"""Local browser regression on synthetic inputs only."""
import re
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

url = "http://127.0.0.1:8744"
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page(viewport={"width": 1360, "height": 960})
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("request", lambda r: errors.append(r.method) if not r.url.startswith((url+"/","blob:","data:")) or r.method!="GET" else None)
    page.set_default_timeout(6000)
    loc = page.locator

    def widths():
        for w in (320,375,768,1024,1360):
            page.set_viewport_size({"width":w,"height":960})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),w

    page.goto(url+"/building")
    page.wait_for_selector("#route button")
    page.click("#gates")
    title = loc("#objectTitle")
    expect(title).to_contain_text("42 m")
    expect(loc("#objects")).to_contain_text("0.82 m")
    expect(loc("#objects")).to_contain_text("수동 대체")
    widths()
    page.set_viewport_size({"width":1360,"height":1340})
    page.evaluate("window.scrollTo(0,0)")
    page.screenshot(path="output/attributes.png")
    page.check("#restrictUnknown")
    expect(title).to_contain_text("경로 없음")
    page.select_option("#objectRows select >> nth=1","true")
    expect(title).to_contain_text("42 m")
    page.uncheck("#fillMissing")
    expect(loc("#transfer")).to_be_disabled()
    page.fill("#objectRows input >> nth=0","1.1")
    page.click("#objectRows button >> nth=0")
    expect(title).to_contain_text("28 m")
    page.click("#objectRows button >> nth=1")
    expect(title).to_contain_text("경로 없음")
    page.set_input_files("#file","doors.ifc")
    expect(loc("#status")).to_contain_text("로컬 도면")
    expect(loc("#useOverall")).not_to_be_checked()
    expect(loc("#restrictUnknown")).not_to_be_checked()
    page.click("#gates")
    expect(title).to_contain_text("42 m")
    page.click("#transfer")
    expect(loc("#length")).to_contain_text("42 m")
    assert "Reception" not in page.evaluate("JSON.stringify(sessionStorage)")
    page.goto(url+"/building")
    page.wait_for_selector("#route button")
    page.set_input_files("#file","rotated.ifc")
    expect(loc("#status")).to_contain_text("로컬 도면")
    for i,pair in enumerate(("S1 ↔ S3","S2 ↔ S3","S1 ↔ S2")):
        expect(loc("#objectRows div").nth(i)).to_contain_text(pair)
    expect(loc("#objectRows div").nth(0)).to_contain_text("0.82 m")
    expect(loc("#objectRows div").nth(2)).to_contain_text("유효폭 미상")
    page.select_option("#grid","0.5")
    expect(loc("#objectRows div").nth(0)).to_contain_text("S1 ↔ S3")
    page.set_viewport_size({"width":1360,"height":1340})
    page.evaluate("window.scrollTo(0,0)")
    page.screenshot(path="output/rotated.png")
    widths()
    for name, reason in [
        ("thick-wall", "문 중심이 벽·기둥 내부"),
        ("occluded", "벽·기둥 차폐"),
        ("overlap", "공간 중첩 또는 경계 접촉"),
    ]:
        page.set_input_files("#file", name+".ifc")
        door = loc("#objectRows div").nth(0)
        expect(door).to_contain_text("인접 공간 미상 · "+reason)
        expect(door).not_to_contain_text("S1 ↔ S3")
        expect(loc("#objectRows div").nth(1)).to_contain_text("S2 ↔ S3")
        expect(loc("#objectRows div").nth(2)).to_contain_text("S1 ↔ S2")
        widths()
    page.set_input_files("#file","rotated.ifc")
    expect(loc("#objectRows div").nth(0)).to_contain_text("S1 ↔ S3")
    # A space without a body has no level. The list must say so and stay usable.
    text = Path("doors.ifc").read_text()
    bare, count = re.subn(r"(IFCSPACE\('[^']*',\$,'B',\$,\$,#\d+,)#\d+", r"\1$", text)
    assert count == 1
    page.set_input_files("#file",{"name":"bare.ifc","mimeType":"application/x-step","buffer":bare.encode()})
    expect(loc("#objectRows div").nth(4)).to_contain_text("위치 미상")
    expect(loc("#objectRows div").nth(5)).to_contain_text("허용")
    page.goto(url+"/arrival")
    page.click("#sampleStats")
    note=loc("#statsNote")
    expect(note).to_contain_text("43 → 159")
    widths()
    page.set_input_files("#stats",{"name":"bad.json","mimeType":"application/json","buffer":b'{"id":123}'})
    expect(note).to_contain_text("입력 거부")
    expect(loc("#pace")).to_be_disabled()
    page.click("#clearStats")
    expect(loc("#pace")).to_be_enabled()
    page.set_input_files("#stats","observations.json")
    expect(note).to_contain_text("43 → 159")
    page.click("#reset")
    expect(loc("#pace")).to_be_enabled()
    assert not errors,errors
    print("IFC / overrides / transfer / aggregates / responsive / local only OK")
    b.close()
