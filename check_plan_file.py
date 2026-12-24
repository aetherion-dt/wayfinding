"""A plan drawn in Floorplan Engine opens here: rooms, directions, robots."""

import json
from pathlib import Path

from pages import OUTPUT, apart, visit

PLAN = json.loads(Path("clinic.json").read_text())


def file(plan):
    return {
        "name": "floorplan.json",
        "mimeType": "application/json",
        "buffer": json.dumps(plan).encode(),
    }


for size in ({}, dict(width=390, height=844, has_touch=True, is_mobile=True)):
    with visit(lang="en", **size) as v:
        page = v.open("index.html")
        read, who = page.inner_text, page.locator("#who button")
        page.set_input_files("#pick", file(PLAN))
        page.wait_for_selector("#sample:visible")
        assert "Your plan" in read("#building") and "8 rooms · 9 doors" in read("#buildingNote")
        page.select_option("#from", "1")
        page.select_option("#to", "3")
        page.screenshot(path=OUTPUT / f"plan-file-{size.get('width', 1440)}.png")
        assert read("#total") == "15.5 m" and page.locator("#steps button").count() == 5, read("#total")
        page.select_option("#to", "6")
        who.nth(1).click()
        assert "D6" in read("#why") and "0.80 m clear" in read("#why")
        page.select_option("#to", "8")
        assert "D8" in read("#why") and "step" in read("#why")
        v.fits()
        # The other pages take the plan over.
        v.open("building.html")
        page.select_option("#width", "0.9")
        assert "5 of 7 rooms reachable" in read("#total"), read("#total")
        assert page.input_value("#grid") == "0.5" and page.is_disabled("#grid")
        v.fits()
        v.open("robots.html")
        assert "Your plan" in read("#building")
        for _ in range(2):
            page.click("#add")
        report = json.loads(v.save("#save").read_text())
        assert all(r["possible"] for r in report["robots"]), report["robots"]
        apart(report)
        page.locator("#seek").evaluate("(n) => { n.value = n.max * 0.4; n.dispatchEvent(new Event('input')) }")
        page.screenshot(path=OUTPUT / f"plan-robots-{size.get('width', 1440)}.png")
        v.fits()
        # Faults are named, and the open plan stays.
        v.open("index.html")
        broken = json.loads(json.dumps(PLAN))
        broken["doors"][5]["y"] -= 300
        for plan, text in ((broken, "door 6 is not on a wall"), ({"schema": "x"}, "not a plan file")):
            page.set_input_files("#pick", file(plan))
            page.wait_for_selector("#fileMessage:visible")
            assert text in read("#fileMessage"), read("#fileMessage")
            assert "Your plan" in read("#building")
print("Plan file: same rooms, reasons, step by step, robots apart, faults named OK")
