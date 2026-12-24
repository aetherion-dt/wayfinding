"""What all pages share: opening on a slow line, and the fields after Back."""

import json

from pages import ROOT, visit

PAGES = json.loads((ROOT / "site.json").read_text())["pages"]
# What each page waits for before it can show anything of its own.
LATE = {"arrival.html": "arrival.js", "studio.html": "atrium.json", "grid.html": "garages.json"}
WORKING = """() => [...document.querySelectorAll("main :is(button, select, input, canvas, svg)")]
  .filter((e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })).length"""
PLACES = """() => {
  const places = () => [...document.querySelectorAll("header, main, main > *, main [id]")]
    .filter((e) => e.checkVisibility())
    .map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.tagName, Math.round(r.top + scrollY), Math.round(r.height)].join(" "); });
  window.places = places;
  new MutationObserver((_, watch) => {
    if (!document.documentElement.classList.contains("ready")) return;
    watch.disconnect();
    window.atFirst = places();
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ["class"] });
}"""
FIELDS = """() => [...document.querySelectorAll("select, input:not([type=file])")]
  .map((e) => (e.id || e.className) + "=" + (e.type === "checkbox" ? e.checked : e.value))
  .join("\\n")"""

# On a slow line the title comes first, in the language of the visitor. The
# rest follows in one piece when it works, and nothing moves afterwards.
for size in (dict(width=390, height=844), dict(width=1440, height=900)):
    with visit(lang="ko", **size) as v:
        page = v.page
        page.add_init_script(f"({PLACES})()")
        for name in PAGES:
            held, late = [], "**/" + LATE.get(name, "office.json")
            page.route(late, lambda route: held.append(route))
            page.goto(v.url + name, wait_until="commit")
            page.wait_for_selector("#language")
            for _ in range(160):
                if not held:
                    page.wait_for_timeout(50)
            assert held, name
            page.wait_for_timeout(200)
            assert page.evaluate("getComputedStyle(document.body).opacity") == "1", name
            # The sentence below the title of the grid page holds its results.
            for title in ("h1", "#language", ".lead")[: 2 if name == "grid.html" else 3]:
                assert page.is_visible(title), (name, title)
            assert page.evaluate("document.documentElement.lang") == "ko"
            top = page.locator("h1").bounding_box()
            assert not page.evaluate(WORKING), (name, "shows controls that do not work yet")
            held.pop().continue_()
            page.unroute(late)
            page.wait_for_selector("html.ready", timeout=30000)
            page.wait_for_timeout(900)
            assert page.evaluate(WORKING), name
            assert page.locator("h1").bounding_box() == top, (name, "the title moved")
            first, now = page.evaluate("[window.atFirst, window.places()]")
            assert first == now, (name, size["width"], [p for p in zip(first, now) if p[0] != p[1]][:5])

with visit(lang="en") as v:
    page = v.page
    # Browsers refill the fields on Back, and mix them up when scripts add some.
    for name in PAGES:
        usual = v.open(name).evaluate(FIELDS)
        page.click("nav a:not([aria-current])")
        page.wait_for_url(lambda url: name not in url)
        page.go_back()
        page.wait_for_url(lambda url: name in url)
        page.wait_for_selector("html.ready")
        assert page.evaluate(FIELDS) == usual, (name, usual, page.evaluate(FIELDS))
print("All pages: title first, nothing moves, same fields after Back OK")
