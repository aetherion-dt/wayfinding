"""What all pages share: the fields after Back."""

import json

from pages import ROOT, visit

PAGES = json.loads((ROOT / "site.json").read_text())["pages"]
FIELDS = """() => [...document.querySelectorAll("select, input:not([type=file])")]
  .map((e) => (e.id || e.className) + "=" + (e.type === "checkbox" ? e.checked : e.value))
  .join("\\n")"""

with visit(lang="en") as v:
    page = v.page
    # Browsers refill the fields on Back, and mix them up when scripts add some.
    for name in PAGES:
        v.open(name)
        page.wait_for_load_state("networkidle")
        usual = page.evaluate(FIELDS)
        page.click("nav a:not([aria-current])")
        page.wait_for_selector("html.ready")
        page.go_back()
        page.wait_for_load_state("networkidle")
        assert page.evaluate(FIELDS) == usual, (name, usual, page.evaluate(FIELDS))
print("All pages: same fields after Back OK")
