"""Moving signs on a plan, walking past them and opening other plans."""

import json
import os

from playwright.sync_api import expect

from pages import OUTPUT, visit


class Plan:
    """The plan canvas, addressed in metres of the building."""

    def __init__(self, v, size=(36, 24)):
        self.v, self.page, self.size = v, v.page, size

    def at(self, x, z):
        box = self.page.locator("#map").bounding_box()
        w, h = self.size
        k = min((box["width"] - 28) / w, (box["height"] - 28) / h)
        return (
            box["x"] + box["width"] / 2 + (x - w / 2) * k,
            box["y"] + box["height"] / 2 + (z - h / 2) * k,
        )

    def press(self, *spot):
        self.page.mouse.click(*self.at(*spot))

    def drag(self, start, end):
        self.page.mouse.move(*self.at(*start))
        self.page.mouse.down()
        self.page.mouse.move(*self.at(*end), steps=6)
        self.page.mouse.up()

    def saved(self):
        return json.loads(self.v.save("#save").read_text())

    def signs(self):
        return [s["position"] for s in self.saved()["signs"]]


with visit() as v:
    page = v.open("studio.html")
    read, loc, plan = page.inner_text, page.locator, Plan(v)
    expect(loc("#way-forks")).to_contain_text("86%")
    assert "11%" in read("#way-even") and page.is_disabled("#way-mine")
    page.wait_for_timeout(300)
    page.screenshot(path=OUTPUT / "signs.png")

    # The slider says how many signs are enough, and that count is.
    assert "7개면" in read("#enough")
    loc("#budget").focus()
    page.keyboard.press("ArrowRight")
    assert "100%" in read("#way-forks") and read("#count") == "7"
    page.click("#undo")

    # Drag a sign, press-press another one, use the keys for a third; undo all.
    first = plan.signs()
    assert first[0] == [5, 15]
    plan.drag((5, 15), (3, 15))
    assert plan.signs()[0] == [3, 15] and page.is_enabled("#way-mine")
    assert loc("#way-mine").get_attribute("aria-pressed") == "true"
    plan.press(3, 15)
    expect(loc("#hint")).to_contain_text("놓을 곳")
    plan.press(3, 17)
    assert plan.signs()[0] == [3, 17]
    loc("#map").focus()
    for key in ["ArrowUp", "ArrowUp", "ArrowLeft", "Enter", "ArrowUp", "Enter"]:
        page.keyboard.press(key)
    assert plan.signs()[0] == [3, 15], plan.signs()
    plan.press(3, 15)
    plan.press(*first[1])
    plan.press(*first[1])
    assert plan.signs()[0] == [3, 15]
    for _ in range(3):
        page.click("#undo")
    assert plan.signs() == first and page.is_disabled("#way-mine")

    # More signs join mine; fewer drop the last ones. One drag, one undo.
    plan.drag((5, 15), (3, 15))
    mine = plan.signs()
    loc("#budget").focus()
    page.keyboard.press("ArrowRight")
    page.keyboard.press("ArrowRight")
    assert read("#count") == "8" and plan.signs()[:6] == mine
    page.click("#undo")
    page.click("#undo")
    assert plan.signs() == mine and read("#count") == "6"
    # Down and up again brings my signs back, not automatic ones.
    loc("#budget").focus()
    for key in ["ArrowLeft"] * 4 + ["ArrowRight"] * 4:
        page.keyboard.press(key)
    assert plan.signs() == mine
    # So does a reload, and Back from the next page.
    page.reload()
    expect(loc("#way-mine")).to_have_attribute("aria-pressed", "true")
    assert plan.signs() == mine
    page.click("a[data-page='grid.html']")
    page.wait_for_selector("#ways button")
    page.go_back()
    expect(loc("#way-mine")).to_have_attribute("aria-pressed", "true")
    assert plan.signs() == mine
    page.goto(v.url + "studio.html")
    expect(loc("#way-forks")).to_contain_text("86%")

    # Start and goal move too, and a place behind a wall is refused.
    plan.drag((31, 3), (29, 13))
    assert plan.saved()["goal"] == [29, 13]
    top = loc("#map").bounding_box()["y"]
    plan.drag((29, 13), (3, 3))
    assert "이어지지 않" in read("#hint") and plan.saved()["goal"] == [29, 13]
    assert loc("#map").bounding_box()["y"] == top, "a refusal moves the plan"
    page.click("#undo")
    assert plan.saved()["goal"] == [31, 3] and "끌어 옮기세요" in read("#hint")

    # Somebody who never arrives, then somebody who does.
    page.click("#lost")
    lost = plan.saved()
    assert lost["trial"] == 2 and lost["tour"][-1] != lost["goal"]
    assert "못 찾음" in read("#trips")
    page.click("#prev")
    assert "도착" in read("#trips")
    loc("#seek").press("End")
    expect(loc("#hud")).to_contain_text("도착")
    page.click("#home")
    expect(loc("#progress")).to_have_text("0 / 44 m")
    page.click("#tour")
    page.wait_for_timeout(900)
    page.click("#tour")
    assert not read("#progress").startswith("0 /")

    # Look and walk around in 3D.
    page.click("#home")
    before = loc("#eye").screenshot()
    box = loc("#eye").bounding_box()
    page.mouse.move(box["x"] + 200, box["y"] + 150)
    page.mouse.down()
    page.mouse.move(box["x"] + 300, box["y"] + 150, steps=4)
    page.mouse.up()
    assert loc("#eye").screenshot() != before
    page.click("#home")
    page.click("#up")
    expect(loc("#progress")).to_have_text("경로 밖")
    page.click("#left")
    for _ in range(4):
        page.click("#up")
    expect(loc("#hud")).to_contain_text("벽")
    loc("#heat").check()
    plan.press(17, 15)
    expect(loc("#hud")).to_contain_text("안 보이는")

    # A DXF of my own: unit and wall layer are read from the file.
    page.set_input_files("#file", "gallery.dxf")
    expect(loc("#readout")).to_contain_text("24 × 16 m")
    assert page.input_value("#layer") == "WALL"
    expect(loc("#kept")).to_contain_text("다시 열어")
    assert page.input_value("#units") == "0.001"
    page.select_option("#units", "1")
    expect(loc("#notice")).to_contain_text("4~500")
    page.select_option("#units", "0.001")
    expect(loc("#notice")).to_be_hidden()
    hall = Plan(v, (24, 16))
    hall.drag(tuple(hall.saved()["goal"]), (21, 3))
    assert hall.saved()["goal"] == [21, 3]
    mine = hall.saved()
    glb = v.save("#glb")
    assert glb.read_bytes()[:4] == b"glTF"
    (OUTPUT / "signs.glb").write_bytes(glb.read_bytes())

    # What was saved opens again; a broken file changes nothing.
    page.reload()
    page.wait_for_selector("html.ready")
    expect(loc("#way-forks")).to_contain_text("86%")
    page.set_input_files(
        "#file",
        {
            "name": "signs.json",
            "mimeType": "application/json",
            "buffer": json.dumps(mine).encode(),
        },
    )
    expect(loc("#way-mine")).to_have_attribute("aria-pressed", "true")
    assert hall.saved() == mine
    for text in [b'{"walls":[]}', b"no plan"]:
        page.set_input_files(
            "#file",
            {"name": "x.json", "mimeType": "application/json", "buffer": text},
        )
        expect(loc("#notice")).to_contain_text("그대로")
        assert hall.saved() == mine
    page.select_option("#plan", "gallery")
    expect(loc("#way-forks")).to_contain_text("100%")
    page.wait_for_url("**plan=gallery*")

with visit(width=390, height=844, lang="en", has_touch=True, is_mobile=True) as v:
    page = v.open("studio.html")
    for lang in ("ko", "ja", "en"):
        page.select_option("#language", lang)
        v.fits()
    if os.environ.get("ENGINE", "chromium") == "chromium":
        # A finger on a sign moves the sign, not the page.
        plan, touch = Plan(v), page.context.new_cdp_session(page)
        page.locator("#map").scroll_into_view_if_needed()
        top = page.evaluate("scrollY")
        (x, y), (u, w) = plan.at(5, 15), plan.at(5, 19)

        def finger(kind, *spot):
            points = [{"x": spot[0], "y": spot[1]}] if spot else []
            touch.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": points})

        finger("touchStart", x, y)
        for i in range(1, 6):
            finger("touchMove", x + (u - x) * i / 5, y + (w - y) * i / 5)
        finger("touchEnd")
        expect(page.locator("#way-mine")).to_have_attribute("aria-pressed", "true")
        assert page.evaluate("scrollY") == top
        assert plan.signs()[0] == [5, 19]
print("Signs: drag, press, keys, undo, lost visitors, 3D walk, DXF, JSON, GLB OK")
