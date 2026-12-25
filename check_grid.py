"""Five signs on 30 car parks: edit, compare, follow and find the exit."""

import json

from playwright.sync_api import expect

from pages import OUTPUT, ROOT, visit

GARAGES = json.loads((ROOT / "garages.json").read_text())


def spot(page, i):
    box = page.locator(f'#map [data-node="{i}"] .halo').bounding_box()
    return box["x"] + box["width"] / 2, box["y"] + box["height"] / 2


def drag(page, a, b):
    page.mouse.move(*spot(page, a))
    page.mouse.down()
    page.mouse.move(*spot(page, b), steps=5)
    page.mouse.up()


with visit() as v:
    page = v.open("grid.html")
    read, loc = page.inner_text, page.locator
    expect(loc("#bench tr")).to_have_count(10)
    page.screenshot(path=OUTPUT / "grid.png")
    assert "58.5%, 큰 갈림길에 78.4%, 최적화로 93.7%" in read("#lead")
    assert "57.1%" in read("#control")
    ways = loc("#ways button")
    for k in range(3):
        kept = 100 - GARAGES[25]["rows"][k]["miss"]
        assert ways.nth(k).inner_text().split("\n")[1].startswith(f"{kept}%")
    assert ways.nth(3).is_disabled()

    def saved():
        return json.loads(v.save("#save").read_text())

    # Move sign 16 to 0 with the mouse, back with two presses.
    first = saved()
    assert 16 in [s["node"] for s in first["signs"]]
    drag(page, 16, 0)
    changed = saved()
    assert changed["placement"] == "mine"
    assert 0 in [s["node"] for s in changed["signs"]]
    assert changed["results"]["miss"] > first["results"]["miss"]
    expect(ways.nth(3)).to_have_attribute("aria-pressed", "true")
    page.click("#other")
    trial = int(read("#trial").split("/")[0].split()[-1]) - 1
    assert changed["routes"][trial]["path"] != first["routes"][trial]["path"]
    page.mouse.click(*spot(page, 0))
    page.mouse.click(*spot(page, 16))
    assert saved() == first and ways.nth(3).is_disabled()

    # The same with the keyboard, then undo. The exit takes no sign.
    loc('#map [data-node="16"]').focus()
    for key in ["Enter", "ArrowUp", "ArrowUp", "Enter"]:
        page.keyboard.press(key)
    assert 4 in [s["node"] for s in saved()["signs"]]
    page.click("#reset")
    assert saved() == first
    drag(page, 16, 5)
    assert saved() == first

    # Every condition keeps my change and has its own result.
    drag(page, 16, 0)
    seen = set()
    for rule in ("1", "2", "0"):
        page.select_option("#rule", rule)
        now = saved()
        assert now["placement"] == "mine"
        seen.add((now["rule"], now["results"]["wrong"]))
    assert len(seen) == 3

    # Somebody who gets lost; then follow somebody for a few steps.
    page.click("#lost")
    assert "못 찾음" in loc("#trips span").first.inner_text()
    page.click("#follow")
    page.wait_for_timeout(1000)
    page.click("#follow")
    # Where the solver does worse than the forks.
    loc("#bench tr").nth(2).get_by_role("button").click()
    assert page.input_value("#site") == "22"
    assert saved()["results"]["miss"] == 38

    # Without the map: go where the signs point.
    page.select_option("#site", "25")
    page.click("#blind")
    expect(loc("#map")).to_be_hidden()
    expect(loc("#cover")).to_be_visible()
    route = first["routes"][2]["path"]
    for a, b in zip(route, route[1:]):
        page.click(f'#move [data-step="{b - a}"]')
    expect(loc("#seen")).to_contain_text("출구에 도착")
    expect(loc("#seen")).to_contain_text(f"{(len(route) - 1) * 8} m")
    page.click("#blind")
    expect(loc("#map")).to_be_visible()

with visit(width=390, height=844, lang="ja", has_touch=True, is_mobile=True) as v:
    page = v.open("grid.html")
    expect(page.locator("#bench tr")).to_have_count(10)
    for lang in ("ko", "en", "ja"):
        page.select_option("#language", lang)
        v.fits()
    # Following a visitor changes the word on the button, not the place of anything.
    places = """() => ["#follow", "#prev", "#trips", "#tests"].map((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [r.x, r.y + scrollY].map(Math.round);
    })"""
    for width in (390, 320):
        page.set_viewport_size({"width": width, "height": 844})
        for lang in ("ko", "en", "ja"):
            page.select_option("#language", lang)
            before = page.evaluate(places)
            page.tap("#follow")
            page.wait_for_timeout(1000)
            during = page.evaluate(places)
            page.tap("#follow")
            assert before == during, (width, lang, before, during)
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("scrollTo(0, 0)")
    page.touchscreen.tap(*spot(page, 16))
    page.touchscreen.tap(*spot(page, 10))
    expect(page.locator("#ways button").nth(3)).to_have_attribute(
        "aria-pressed", "true"
    )
print("Grid: ten test car parks, edits, conditions, exceptions, blind walk OK")
