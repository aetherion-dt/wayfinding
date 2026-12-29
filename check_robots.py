"""Robots page. The exported timetables are checked here without the planner."""

import json

from pages import OUTPUT, apart, visit


with visit() as v:
    page = v.open("robots.html")
    read, loc = page.inner_text, page.locator
    page.screenshot(path=OUTPUT / "robots.png")

    def export():
        return json.loads(v.save("#save").read_text())

    first = export()
    assert first["simulated"] and len(first["robots"]) == 4
    apart(first)
    page.click("#doorTrial")
    assert page.input_value("#diffRobot") == "2"
    assert loc("#routeDiff b").all_text_contents() == [
        "98 → 128", "41 → 73", "2:06 → 3:35", "3:28 → 4:30"]
    assert float(page.input_value("#seek")) == 52
    page.click("#traceDoor")
    assert loc("#branchKeys span").all_text_contents() == ["이전 6 m", "우회 22 m"]
    for part in ("fork","crossing","rejoin"):
        loc("#"+part).press("Enter")
        assert loc("#"+part).get_attribute("aria-pressed") == "true"
    assert loc("#branchMap polyline").count() == 2
    assert float(page.input_value("#seek")) == 52
    apart(export())
    page.click("#overlay")
    assert loc("#overlay").get_attribute("aria-pressed") == "false"
    page.click("#splitTime")
    assert loc("#overlay").get_attribute("aria-pressed") == "true"
    page.click("#doorTrial")
    assert export() == first
    assert "0회" in loc("#compare button").nth(1).inner_text()
    assert loc("#liftReplay").is_hidden()
    page.select_option("#liftPick", index=3)
    assert loc("#liftReplay").get_attribute("href") == (
        "/demo/elevator-lab/?lang=ko&fromFloor=1&toFloor=2&rideSec=17&waitSec=5&job=delivery")
    assert loc("#lanes .selectedRide").get_attribute("data-n") == "2"
    for i, t in enumerate((70, 75, 83, 92)):
        phase = loc("#liftPhases button").nth(i)
        phase.press("Enter")
        assert float(page.input_value("#seek")) == t
        assert phase.get_attribute("aria-current") == "step"
    alone = loc("#compare button").nth(0)
    assert "6회" in alone.inner_text()
    alone.click()
    assert loc("#liftReplay").get_attribute("href") is None
    assert "마주친 곳" == read("#waitsTitle") and loc("#waits li").count() == 6
    loc("#compare button").nth(1).click()
    assert "기다린 곳" == read("#waitsTitle")

    # The list, the slider and the clock are one time.
    loc("#waits button").nth(2).click()
    assert "기다리는 중" in read("#jobs")
    page.locator("#seek").focus()
    page.keyboard.press("Home")
    assert read("#clock").startswith("0:00")
    page.click("#play")
    page.wait_for_timeout(400)
    page.click("#play")
    assert float(page.input_value("#seek")) > 1

    # Priority, a stopped lift, a closed door and a wider robot.
    loc(".sooner").nth(3).click()
    apart(export())
    page.click("#reset")
    page.check("#outage")
    blocked = export()
    assert not blocked["robots"][0]["possible"]
    assert "승강기" in blocked["robots"][0]["reason"] and "승강기" in read("#jobs")
    page.uncheck("#outage")
    page.select_option("#shut", "35")
    page.select_option("#diffRobot","0")
    assert loc("#traceDoor").is_hidden()
    assert not export()["robots"][0]["possible"] and "D35" in read("#jobs")
    loc("#closed button").click()
    page.select_option("#width", "1.2")
    apart(export())
    page.click("#reset")
    assert export() == first
    for _ in range(2):
        page.click("#add")
    assert page.is_disabled("#add") and len(export()["robots"]) == 6
    apart(export())
    # A reload keeps the jobs and the limits; the first example clears them.
    page.check("#outage")
    page.select_option("#width", "0.9")
    page.select_option("#shut", "35")
    held = export()
    page.reload()
    page.wait_for_selector("#jobs > li")
    assert export() == held
    page.click("#reset")
    assert "?" not in page.url

    # A file without enough rooms is said to be so, and the sample stays.
    v.open("index.html")
    page.set_input_files("#pick", "example.ifc")
    page.wait_for_selector("#sample:visible")
    v.open("robots.html")
    assert loc("#problem").is_visible() and loc("#jobs > li").count() == 4

with visit(width=390, height=844, lang="en", has_touch=True, is_mobile=True) as v:
    page = v.open("robots.html")
    for lang in ("ko", "en", "ja"):
        page.select_option("#language", lang)
        v.fits()
    page.locator("#jobs button").nth(1).tap()
    v.fits()
print("Robots: timetables kept apart, reasons, priority, limits, 3 languages OK")
