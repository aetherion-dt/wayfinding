"""The entry page: ask for a room, read the way, then put something in it."""

from pages import OUTPUT, visit

with visit() as v:
    page = v.open("index.html")
    read, who = page.inner_text, page.locator("#who button")
    assert "29 m" in who.nth(0).inner_text() and "44 m" in who.nth(1).inner_text()
    assert read("#total") == "29 m" and "D24" not in read("#why")
    page.screenshot(path=OUTPUT / "find.png")

    preview = page.locator("#preview")
    assert preview.is_hidden()
    page.click("#next")
    assert read("#preview span") == "2" and "왼쪽" in preview.inner_text()
    assert "1층 · 108 복도" in preview.inner_text()
    assert "표지판" in read("#routeCheck")
    preview.press("Enter")
    assert read("#now").startswith("2/") and "왼쪽" in read("#now")
    page.click("#back")
    page.click("#back")
    assert preview.is_hidden()
    who.nth(1).click()
    assert read("#total") == "44 m" and "D24" in read("#why")
    # The number says what it leaves out, and a short way keeps both ends in sight.
    assert "두 방 안에서" in read("#facts")
    # Step by step: the text, the list and the buttons agree.
    steps = page.locator("#steps button").count()
    for i in range(1, steps):
        page.click("#next")
        assert read("#now").startswith(f"{i}/{steps - 1}")
        assert page.locator("#steps [aria-current=step]").count() == 1
        assert "지금 구간" in read("#legend")
    assert page.is_disabled("#next")
    assert preview.is_hidden() and page.is_hidden("#routeCheck")
    page.locator("#steps button").last.click()

    page.check("#outage")
    assert read("#total") == "휠체어로 갈 수 없습니다" and "승강기" in read("#why")
    page.locator("#why button").click()
    assert not page.is_checked("#outage") and read("#total") == "44 m"

    # Closing a door in the list says which door is the reason.
    who.nth(0).click()
    page.select_option("#shut", "24")
    assert "24" in page.url and "D24" in read("#closed")
    detour = read("#total")
    assert detour != "29 m"
    page.reload()
    page.wait_for_selector("html.ready")
    assert read("#total") == detour, "the address keeps the question"
    page.locator("#closed button").first.click()
    assert read("#total") == "29 m"
    page.click("#swap")
    assert read("#total") == "29 m"
    # Another room after the last step: the drawing leaves the old floor.
    page.click("#swap")
    for _ in range(7):
        page.click("#next")
    floors = page.locator("#stage [aria-pressed=true]")
    assert floors.inner_text() == "3층"
    page.select_option("#to", label="101 회의실")
    assert floors.inner_text() == "전체"
    # The same when the floor was chosen by hand.
    page.locator("#stage").get_by_role("button", name="3층").click()
    page.select_option("#to", label="111 로비")
    assert floors.inner_text() == "전체"

    # Tapping the drawing offers the same choices.
    page.locator("#stage canvas").scroll_into_view_if_needed()
    page.locator("#stage").get_by_role("button", name="3층").click()
    box = page.locator("#stage canvas").bounding_box()
    page.mouse.click(box["x"] + box["width"] * 0.7, box["y"] + box["height"] * 0.3)
    assert page.locator("#stage .say, #stage [role=dialog]").count()

    # Addresses from someone else, in other languages, and a broken one.
    v.open("index.html", "?from=112&to=213&who=wheels&lang=en")
    # A width nobody recorded is "not known", a narrow door or a stopped lift is "no".
    assert "no recorded clear width" in read("#why")
    assert read("#total") == "Measure first" and "not known" in who.nth(1).inner_text()
    page.check("#outage")
    assert read("#total") == "No step-free way" and "no route" in who.nth(1).inner_text()
    v.open("index.html", "?from=nowhere&to=307&closed=x-9999&lang=ja")
    assert page.locator("#to option:checked").inner_text().startswith("307")

    # An own file replaces the sample and follows to the other pages.
    page.set_input_files("#pick", "example.ifc")
    page.wait_for_selector("#sample:visible")
    page.set_input_files(
        "#pick",
        {"name": "x.ifc", "mimeType": "text/plain", "buffer": b"not a model"},
    )
    page.wait_for_selector("#fileMessage:visible")
    assert page.locator("#sample").is_visible(), "a bad file keeps the open one"

with visit(width=390, height=844, lang="en", has_touch=True, is_mobile=True) as v:
    page = v.open("index.html")
    for lang in ("ko", "en", "ja"):
        page.select_option("#language", lang)
        assert page.evaluate("document.documentElement.lang") == lang
        v.fits()
    page.click("#theme")
    v.fits()
    # Closing a door does not push the drawing away.
    top = page.locator("#stage").bounding_box()["y"]
    page.select_option("#shut", "24")
    assert page.is_visible("#closed button")
    assert page.locator("#stage").bounding_box()["y"] == top
print("Entry page: route, reasons, address, own file, three languages, five widths OK")

with visit(width=390, height=844, has_touch=True, reduced_motion="reduce") as v:
    for width, height in [(390, 844), (820, 1180), (1440, 900)]:
        v.page.set_viewport_size({"width": width, "height": height})
        for lang, turn, cue in [("ko", "왼쪽", "표지판"), ("en", "left", "signs"), ("ja", "左", "案内表示")]:
            page = v.open("index.html", "?lang=" + lang)
            page.tap("#next")
            preview = page.locator("#preview")
            assert "108" in preview.inner_text() and turn in preview.inner_text()
            assert cue in page.inner_text("#routeCheck")
            assert preview.bounding_box()["height"] >= 44
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            preview.press("Enter")
            assert page.inner_text("#now").startswith("2/")
            page.tap("#back")
            page.tap("#back")
            assert page.is_hidden("#routeCheck")
