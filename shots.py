"""Take the pictures in docs/ from the running pages. Needs Playwright."""

from playwright.sync_api import expect

from pages import ROOT, visit

with visit(width=1280, height=800, lang="en") as v:

    def shoot(name):
        v.page.mouse.move(0, 0)
        v.page.evaluate("document.activeElement?.blur()")
        v.page.wait_for_timeout(900)
        v.page.screenshot(path=ROOT / "docs" / f"{name}.png")

    page = v.open("index.html", "?from=112&to=301&who=wheels")
    expect(page.locator("#steps li").first).to_be_visible()
    shoot("route")
    page = v.open("building.html")
    expect(page.locator(".line").first).to_be_visible()
    shoot("plan-check")
    page = v.open("robots.html")
    expect(page.locator(".job").first).to_be_visible()
    shoot("robots")
    page = v.open("arrival.html")
    expect(page.locator("#bars button").first).to_be_visible()
    shoot("arrivals")
    page = v.open("studio.html")
    expect(page.locator("#way-forks")).to_contain_text("86%")
    shoot("signs")
    page = v.open("grid.html")
    expect(page.locator("#bench tr")).to_have_count(10)
    shoot("grid")
