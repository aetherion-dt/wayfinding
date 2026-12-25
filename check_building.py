"""Plan check: rooms, doors and two points, on the samples and on own files."""

import json
import re
from pathlib import Path

from playwright.sync_api import expect

from pages import OUTPUT, visit

NONE = {"mimeType": "application/x-step"}

with visit() as v:
    page = v.open("building.html")
    read, loc = page.inner_text, page.locator

    def export():
        return json.loads(v.save("#save").read_text())

    def tab(name):
        page.click("#tab-" + name)

    # Rooms: the count, the reasons and what to look at first.
    assert read("#total") == "30곳 중 28곳에 갈 수 있음"
    first = loc("#repairs .line")
    assert first.count() == 3 and "D20" in first.nth(0).inner_text()
    page.screenshot(path=OUTPUT / "building.png")
    page.click("[data-room='29']")
    assert "44 m" in read("#now") and "D24" in read("#now")
    table = v.save("#csv").read_text(encoding="utf-8-sig")
    assert len(table.splitlines()) == 44 and '"301","대회의실","갈 수 있음","44","29"' in table
    # The list leads to the door; a measured width opens the room at once.
    first.nth(0).click()
    assert loc("#tab-doors").get_attribute("aria-selected") == "true"
    loc("#doorRows input").fill("0.95")
    page.keyboard.press("Enter")
    tab("rooms")
    assert read("#total") == "30곳 중 29곳에 갈 수 있음"
    page.check("#outage")
    assert "승강기" in loc("#repairs .line").first.inner_text()
    page.uncheck("#outage")
    page.check("#staff")
    assert "42곳" in read("#total")
    page.uncheck("#staff")
    # Tapping a room on the drawing opens it in the list.
    page.get_by_role("button", name="2층", exact=True).click()
    page.wait_for_timeout(500)
    box = loc("#stage canvas").bounding_box()
    page.mouse.click(box["x"] + box["width"] * 0.1, box["y"] + box["height"] * 0.3)
    assert loc("#roomRows [aria-expanded=true]").count() == 1
    v.fits()
    # A room on another floor than the one on screen brings all floors back.
    floors = loc("#stage [role=group] [aria-pressed=true]")
    assert floors.inner_text() == "2층"
    loc("#roomRows .line", has_text="301").click()
    assert floors.inner_text() == "전체"
    # A reload keeps the width, the measured door and the lift.
    page.select_option("#width", "1.2")
    page.check("#outage")
    held = read("#total")
    page.reload()
    expect(loc("#total")).to_have_text(held)
    assert page.input_value("#width") == "1.2" and page.is_checked("#outage")
    tab("doors")
    page.select_option("#filter", "all")
    expect(loc("[data-door='20']")).to_contain_text("0.95 m")
    page.reload()
    expect(loc("#tab-doors")).to_have_attribute("aria-selected", "true")
    page.uncheck("#outage")

    # Two points on the file with stairs and lifts.
    page.select_option("#source", "levels")
    expect(loc("#count")).to_contain_text("4개")
    expect(loc("#tab-points")).to_have_attribute("aria-selected", "true")
    page.select_option("#width", "0")
    base = export()
    assert base["cost"] == 54 and base["walk"] == 46
    assert {n[2] for n in base["path"]} == {1, 2, 3}
    labels = loc("#signs button").all_inner_texts()
    assert len(set(labels)) == len(labels) > 3, labels
    page.select_option("#policy", "stairs")
    stairs = export()
    assert stairs["cost"] == 62 and any(s["arrow"] == "ST" for s in stairs["signs"])
    page.select_option("#policy", "lift")
    assert export()["cost"] == base["cost"]
    page.click("#count")
    for _ in range(2):
        loc("[data-link=EV]").first.click()
    assert page.is_disabled("#save") and "없습니다" in read("#now")

    def tap(floor, x, z, choice):
        """Tap a point of the 30 × 18 m plan and choose from its bubble."""
        page.get_by_role("button", name=f"{floor}층", exact=True).click()
        page.wait_for_timeout(500)
        loc("#stage").scroll_into_view_if_needed()
        box = loc("#stage canvas").bounding_box()
        w, h = box["width"], box["height"]
        k = min((w - 24) / 30, (h - 76) / 18)
        page.mouse.click(
            box["x"] + w / 2 + (x - 15) * k, box["y"] + 26 + h / 2 + (z - 9) * k
        )
        page.get_by_role("button", name=choice, exact=True).click()

    tap(1, 24.5, 14.5, "승강기 잇기")
    tap(3, 24.5, 14.5, "여기와 잇기")
    assert not page.is_disabled("#save")
    page.select_option("#policy", "all")
    tap(1, 3.5, 3.5, "출발점으로")
    tap(2, 4.5, 4.5, "도착점으로")
    moved = export()["path"]
    assert moved[0] == [3.5, 3.5, 1] and moved[-1] == [4.5, 4.5, 2]
    # Step free, wider, with a turning circle on a finer grid.
    page.select_option("#source", "doors")
    expect(loc("#count")).to_contain_text("0개")
    page.select_option("#source", "levels")
    expect(loc("#count")).to_contain_text("4개")
    assert export() == base
    page.select_option("#width", "1.2")
    assert read("#numbers dd >> nth=0") == "58 m"
    page.check("#outage")
    assert page.is_disabled("#transfer") and page.is_disabled("#save")
    page.uncheck("#outage")
    page.click("#more")
    for control, bad, good in [
        ("#door", "0.95", "1.3"),
        ("#sill", "35", "0"),
        ("#slope", "10", "0"),
    ]:
        page.select_option(control, bad)
        assert page.is_disabled("#transfer"), control
        page.select_option(control, good)
    page.select_option("#turn", "1.5")
    assert page.is_disabled("#transfer")
    page.select_option("#grid", "0.5")
    assert read("#numbers dd >> nth=0") == "48 m"
    page.select_option("#grid", "1")
    page.select_option("#turn", "0")
    assert "31 m" in read("#deskInfo")
    page.click("#play")
    page.wait_for_timeout(300)
    page.click("#play")
    assert int(page.input_value("#move")) > 0
    v.fits()

    # Own files: the same result as the sample, and a bad file changes nothing.
    page.select_option("#width", "0")
    page.set_input_files("#file", "example.ifc")
    expect(loc("#source option:checked")).to_have_text("내 도면")
    assert export() == base
    page.set_input_files("#file", {"name": "bad.ifc", "mimeType": "text/plain", "buffer": b"x"})
    expect(loc("#message")).to_be_visible()
    assert export() == base

with visit() as v:
    page = v.open("building.html", "?plan=doors")
    read, loc = page.inner_text, page.locator

    def tab(name):
        page.click("#tab-" + name)

    def walk(metres):
        tab("points")
        expect(loc("#numbers dd").first).to_have_text(metres)

    def door(n):
        """Open one door in the full list and return its row."""
        tab("doors")
        page.select_option("#filter", "all")
        button = loc(f"[data-door='{n}']")
        if button.get_attribute("aria-expanded") != "true":
            button.click()
        return loc("#doorRows > li", has=page.locator(f"[data-door='{n}']"))

    # Three kinds of width record: clear, overall only, none.
    walk("42 m")
    expect(door(1)).to_contain_text("0.82 m")
    expect(door(1)).to_contain_text("ClearWidth 820 × 0.001")
    page.click("#more")
    page.check("#restrictUnknown")
    walk("—")
    page.uncheck("#restrictUnknown")
    page.uncheck("#fillMissing")
    walk("—")
    assert page.is_disabled("#transfer")
    row = door(1)
    row.locator("input").fill("1.1")
    row.get_by_role("button", name="적용").click()
    walk("28 m")
    door(1).get_by_role("button", name="되돌리기").click()
    walk("—")
    # The same file opened by hand starts without the two assumptions.
    page.set_input_files("#file", "doors.ifc")
    expect(loc("#source option:checked")).to_have_text("내 도면")
    assert not page.is_checked("#useOverall") and not page.is_checked("#fillMissing")

    # Rooms beside a door: found across rotations, or refused with a reason.
    page.set_input_files("#file", "rotated.ifc")
    expect(loc("#total")).to_be_attached()
    page.wait_for_timeout(400)
    for n, pair in enumerate(("S1", "S2", "S1"), 1):
        expect(door(n)).to_contain_text("(추정)")
    expect(door(1)).to_contain_text("0.82 m")
    expect(door(3)).to_contain_text("기록 없음")
    for name, reason in [
        ("thick-wall", "문 중심이 벽·기둥 안"),
        ("occluded", "벽·기둥에 가림"),
        ("overlap", "공간이 겹치거나 경계에 닿음"),
    ]:
        page.set_input_files("#file", name + ".ifc")
        page.wait_for_timeout(400)
        expect(door(1)).to_contain_text(reason)
        expect(door(2)).to_contain_text("(추정)")
    # A space without a body has no level. The lists stay usable without it.
    text = Path("doors.ifc").read_text()
    bare, count = re.subn(
        r"(IFCSPACE\('[^']*',\$,'B',\$,\$,#\d+,)#\d+", r"\1$", text
    )
    assert count == 1
    page.set_input_files("#file", {"name": "bare.ifc", "buffer": bare.encode(), **NONE})
    page.wait_for_timeout(400)
    tab("rooms")
    assert "곳에 갈 수 있음" in read("#total")

with visit(width=390, height=844, lang="ja", has_touch=True, is_mobile=True) as v:
    page = v.open("building.html")
    for lang in ("ko", "en", "ja"):
        page.select_option("#language", lang)
        for name in ("doors", "points", "rooms"):
            page.click("#tab-" + name)
            v.fits()
    # Pressing a room low in the list leaves the list where it is.
    rows = page.locator("#roomRows .line")
    for n in (-1, 25):
        row = rows.nth(n)
        row.evaluate("(e) => e.scrollIntoView({ block: 'end' })")
        before = row.bounding_box()["y"]
        row.click(position={"x": 20, "y": 20})
        assert abs(row.bounding_box()["y"] - before) < 1.5, n
    # The drawing stays on screen while the list scrolls.
    page.locator("#roomRows .line").last.scroll_into_view_if_needed()
    box = page.locator("#stage").bounding_box()
    assert box["y"] >= 0 and box["y"] + box["height"] < 844
    # A switch above the drawing and the number it changes are on the screen together.
    for width, height in ((390, 844), (320, 640)):
        page.set_viewport_size({"width": width, "height": height})
        page.reload()
        page.wait_for_selector("html.ready")
        page.evaluate("scrollTo(0, 0)")
        page.set_checked("#outage", False)
        page.evaluate("scrollTo(0, 0)")
        page.check("#outage")
        assert page.inner_text("#total") in page.inner_text("#now")
        for name in ("#outage", "#now"):
            box = page.locator(name).bounding_box()
            assert 0 <= box["y"] and box["y"] + box["height"] <= height, (width, name, box)
    keys = page.evaluate("(e => [e.scrollWidth, e.clientWidth])(document.querySelector('#legend'))")
    assert keys[0] <= keys[1], keys
print("Plan check: rooms, doors, two points, own files, 3 languages, 5 widths OK")
