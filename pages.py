"""Shared by the browser checks. Run this file to run every check_*.py.

SITE=dist python3 pages.py    test the static build under a subfolder instead
ENGINE=webkit python3 pages.py    use another browser engine
"""

import contextlib
import functools
import os
import subprocess
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from itertools import combinations
from pathlib import Path

from playwright.sync_api import sync_playwright

import serve

ROOT = Path(__file__).resolve().parent
OUTPUT = Path(os.environ.get("WAYFINDING_OUTPUT", ROOT / "output"))
WIDTHS = (320, 390, 820, 1024, 1440)
# Text under 14 px and targets under 40 px are hard to use on a phone.
SMALL = """() => {
  const found = [];
  const seen = (e) => e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  for (const e of document.querySelectorAll("body *")) {
    if (!seen(e) || e.closest(".brand, svg, option, .sr")) continue;
    const text = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
    if (text && parseFloat(getComputedStyle(e).fontSize) < 14)
      found.push("text " + e.tagName + " " + e.textContent.trim().slice(0, 30));
    if (e.matches("button, select, summary, a.button, nav a, label.check")) {
      const r = e.getBoundingClientRect();
      if (r.height < 39.5) found.push("target " + (e.id || e.textContent.trim().slice(0, 30)) + " " + r.height);
    }
  }
  return found;
}"""


class Static(SimpleHTTPRequestHandler):
    """What a plain static host does: files under /demo/wayfinding/ only."""

    def translate_path(self, path):
        path = path.split("?")[0].split("#")[0]
        prefix = "/demo/wayfinding/"
        if not path.startswith(prefix):
            return str(ROOT / "outside")
        return super().translate_path("/" + path[len(prefix) :])

    def log_message(self, *_):
        pass


class Visit:
    def __init__(self, browser, page, url):
        self.browser, self.page, self.url = browser, page, url

    def open(self, name, query=""):
        self.page.goto(self.url + name + query)
        self.page.wait_for_selector("html.ready")
        return self.page

    def fits(self, widths=WIDTHS):
        """Nothing may leave the screen sideways; phones need readable sizes."""
        size = self.page.viewport_size
        for width in widths:
            self.page.set_viewport_size({"width": width, "height": 844})
            self.page.wait_for_timeout(60)
            wide = self.page.evaluate("document.documentElement.scrollWidth")
            assert wide <= width, f"{self.page.url} is {wide} px wide at {width}"
            small = self.page.evaluate(SMALL) if width < 500 else []
            assert not small, (width, small)
        self.page.set_viewport_size(size)

    def save(self, selector):
        with self.page.expect_download() as event:
            self.page.click(selector)
        return Path(event.value.path())


def apart(report):
    """No shared point, no head-on step, one robot in the lift at a time."""
    robots = [r["timetable"] for r in report["robots"] if r["possible"]]
    for a, b in combinations(robots, 2):
        for i, p in enumerate(a):
            for j, q in enumerate(b):
                stay = lambda v: v["leave"] if v["leave"] is not None else 1e9
                if p["at"] == q["at"]:
                    assert p["arrive"] >= stay(q) or q["arrive"] >= stay(p), (p, q)
                if i + 1 < len(a) and j + 1 < len(b):
                    c, d = a[i + 1], b[j + 1]
                    if p["at"] == d["at"] and q["at"] == c["at"]:
                        assert p["leave"] >= d["arrive"] or q["leave"] >= c["arrive"]
    rides = sorted(
        (p["leave"], c["arrive"])
        for r in robots
        for p, c in zip(r, r[1:])
        if p["at"][2] != c["at"][2]
    )
    for (_, end), (start, _) in zip(rides, rides[1:]):
        assert start >= end, "two robots in one lift"
    for r in robots:
        for p, c in zip(r, r[1:]):
            far = abs(p["at"][0] - c["at"][0]) + abs(p["at"][1] - c["at"][1])
            if p["at"][2] == c["at"][2]:
                assert far <= 1.0001 and c["arrive"] - p["leave"] >= far - 1e-6


@contextlib.contextmanager
def visit(width=1440, height=900, lang="ko", **options):
    engine = os.environ.get("ENGINE", "chromium")
    if os.environ.get("SITE"):
        folder = str(ROOT / os.environ["SITE"])
        handler, base = functools.partial(Static, directory=folder), "/demo/wayfinding/"
    else:
        handler, base = serve.Demo, "/"
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}/"
    OUTPUT.mkdir(exist_ok=True)
    try:
        with sync_playwright() as p:
            flags = ["--enable-unsafe-swiftshader"] if engine == "chromium" else []
            browser = getattr(p, engine).launch(args=flags)
            page = browser.new_page(
                viewport={"width": width, "height": height}, locale=lang, **options
            )
            page.set_default_timeout(8000)
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on(
                "console",
                lambda m: m.type == "error" and errors.append(m.text),
            )
            page.on(
                "request",
                lambda r: errors.append(r.method + " " + r.url)
                if r.method != "GET"
                or not r.url.startswith((origin, "blob:", "data:"))
                else None,
            )
            yield Visit(browser, page, origin[:-1] + base)
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    names = sys.argv[1:] or sorted(p.name for p in ROOT.glob("check_*.py"))
    failed = [n for n in names if subprocess.run([sys.executable, n], cwd=ROOT).returncode]
    sys.exit("failed: " + ", ".join(failed) if failed else 0)
