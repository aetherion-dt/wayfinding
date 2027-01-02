"""Exercise the synthetic crossing without importing a building."""
from pages import visit

with visit(has_touch=True, reduced_motion="reduce") as v:
    p = v.open("robots.html")
    p.tap("#corner summary")
    initial = p.input_value("#seek")
    for width, height in [(390,844), (820,1180), (1440,900)]:
        p.set_viewport_size({"width":width, "height":height})
        for lang in ("ko","en","ja"):
            p.select_option("#language", lang)
            for _ in range(2):
                p.tap("#theme")
                p.tap("#crossFree")
                p.tap("#crossPass")
                assert "A+B" in p.text_content("#crossMap")
                assert p.is_disabled("#crossWait")
                p.tap("#crossA")
                p.tap("#crossSight")
                assert p.input_value("#crossTime") == "2.5"
                p.press("#crossTime","ArrowLeft")
                assert p.input_value("#crossTime") == "2"
                blocked = p.inner_text("#crossStatus")
                p.tap("#crossWall")
                assert p.inner_text("#crossStatus") != blocked
                p.tap("#crossSight")
                assert p.input_value("#crossTime") == "0"
                p.tap("#crossWall")
                for first in ["A","B"]:
                    p.tap("#cross"+first)
                    p.press("#crossWait","Enter")
                    assert p.input_value("#crossTime") == "4"
                    assert ("B" if first=="A" else "A") in p.inner_text("#crossStatus")
                    p.tap("#crossPass")
                    assert p.input_value("#crossTime") == "7"
                assert p.input_value("#seek") == initial
                assert p.locator("#crossGrid").bounding_box()["height"] < height
                v.fits([width])
    p.tap("#corner summary")
    p.tap("#doorTrial")
    assert "98 → 128" in p.inner_text("#routeDiff")
    p.tap("#doorTrial")
    p.select_option("#liftPick",index=3)
    assert "rideSec=17&waitSec=5" in p.get_attribute("#liftReplay","href")
print("Crossing: visibility, reservations, touch, keys, 3 widths × 3 languages × 2 themes OK")
