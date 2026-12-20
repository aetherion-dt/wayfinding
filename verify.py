import json
from playwright.sync_api import sync_playwright

data = json.load(open("output/results.json"))
assert len(data) == 30
for a in data:
    g = a["graph"]
    d = {5: 0}
    for n in range(30):
        for i, adj in enumerate(g):
            if i not in d and any(d.get(j) == n for j in adj):
                d[i] = n + 1
    for i in d.keys() - {5}:
        assert a["arrow"][i] in g[i] and d[a["arrow"][i]] == d[i] - 1
    for s in a["layouts"]:
        assert len(set(s)) == len(s) == 5 and 5 not in s
    for k, row in enumerate(a["rows"]):
        runs = row["runs"]
        assert len(runs) == 100 and row["miss"] == sum(r[2] == None for r in runs)
        for t, (p, w, z) in enumerate(runs):
            assert p[0] == 24 and len(p) <= 25 and (p[-1] == 5 or len(p) == 25)
            assert z == ((len(p) - 1 - d[24]) * 8 if p[-1] == 5 else None)
            assert w == sum(d[j] > d[i] for i, j in zip(p, p[1:]))
            seen = {
                j
                for h, i in enumerate(a["layouts"][k % 3])
                if k // 3 != 1 or h != t % 5
                for j in a["view"][i]
            }
            for i, j in zip(p, p[1:]):
                assert j in g[i] and (i not in seen or j == a["arrow"][i])
with sync_playwright() as p:
    b = p.chromium.launch()
    page = b.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(e))
    page.goto("http://127.0.0.1:8744/grid")
    page.wait_for_selector("#map g")
    assert page.evaluate(
        """data.every(d => d.rows.every((r,k) =>
      JSON.stringify(r) === JSON.stringify(simulate(d,d.layouts[k%3],Math.floor(k/3)))))"""
    )
    assert page.evaluate(
        """data.slice(20).every(d=>d.controls.length===20 &&
        d.controls.every(c=>simulate(d,c.signs,0).miss===c.miss))"""
    )
    for route in ["/.git/config", "/README.md", "/output/stats"]:
        assert page.request.get("http://127.0.0.1:8744" + route).status == 404
    page.click("#review summary")
    assert page.locator("#bench tr").count() == 11
    for width in [320, 375, 768, 800, 1024, 1440]:
        page.set_viewport_size(dict(width=width, height=900))
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.click("#review summary")
    page.evaluate("pos=16;draw()")
    original = page.evaluate("JSON.stringify(row(plan))")
    for i in [16, 0, 0, 16]:
        page.locator("#map g[onclick]").nth(i).click()
        if i == 0 and page.evaluate("pick==-1"):
            assert "EXIT" not in page.inner_text("#scene")
            assert page.evaluate("edit && edit.miss !== row(plan).miss")
            with page.expect_download() as event:
                page.get_by_text("현재 배치 JSON ↓").click()
            report = json.loads(event.value.path().read_text())
            assert report["currentResults"] == page.evaluate("edit")
            assert [item["node"] for item in report["signs"]] == page.evaluate("s")
            page.click('[aria-label="다음 회차"]')
            assert page.evaluate("trial===3")
            page.click('[aria-label="이전 회차"]')
            assert page.evaluate("trial===2")
            page.click("#differentRun")
            assert page.evaluate(
                "edit.runs[trial][0].join() !== row(plan).runs[trial][0].join()"
            )
            assert page.locator("#map polyline").count() == 2
            for rule in [1, 2, 0]:
                page.select_option("#mode", index=rule)
                assert page.evaluate(
                    "s.includes(0) && JSON.stringify(edit) === JSON.stringify(simulate(a,s,mode.selectedIndex))"
                )
            page.get_by_text("실패 경로", exact=True).click()
            assert page.evaluate("edit.runs[trial][2] == null")
            assert page.evaluate("JSON.stringify(row(plan))") == original
    assert page.evaluate("!edit && s.join() === a.layouts[plan].join()")
    assert "EXIT" in page.inner_text("#scene") or page.evaluate("pos==24")
    page.click("footer button")
    page.click("#move button")
    assert page.evaluate("pos!=24 && blind")
    page.click("footer button")
    page.select_option("#mode", index=1)
    page.click("#plans button:nth-child(2)")
    page.get_by_text("실패 경로", exact=True).click()
    assert page.evaluate("row(plan).runs[trial][2]==null")
    assert not errors, errors
    b.close()
print("27000 routes + 200 random controls + UI + asset allowlist OK")
