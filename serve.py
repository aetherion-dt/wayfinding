"""Serve the files listed in site.json over loopback, and nothing else."""

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TYPES = {
    ".css": "text/css; charset=utf-8",
    ".dxf": "application/dxf",
    ".html": "text/html; charset=utf-8",
    ".ifc": "application/octet-stream",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json",
    ".png": "image/png",
    ".wasm": "application/wasm",
}
PAGE_POLICY = (
    "default-src 'self'; script-src 'self' 'unsafe-inline'; "
    "style-src 'self' 'unsafe-inline'; connect-src 'self'; "
    "object-src 'none'; frame-ancestors 'none'"
)
# Only the IFC reader needs eval, and it has no page to reach.
WORKER_POLICY = "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'self'"


def assets():
    """Map each public address to a file. Pages also answer without .html."""
    site = json.loads((ROOT / "site.json").read_text())
    found = {"/" + name: name for name in site["pages"] + site["files"]}
    found.update({"/" + name: path for name, path in site["vendor"].items()})
    found.update({"/" + name[: -len(".html")]: name for name in site["pages"]})
    found["/"] = found["/arrival"] = "index.html"
    return found


class Demo(BaseHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?")[0]
        name = assets().get(path)
        if not name or not (ROOT / name).is_file():
            return self.send_error(404)
        body = (ROOT / name).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", TYPES[Path(name).suffix])
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            WORKER_POLICY if path == "/ifc-worker.js" else PAGE_POLICY,
        )
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


if __name__ == "__main__":
    print("http://127.0.0.1:8744")
    ThreadingHTTPServer(("127.0.0.1", 8744), Demo).serve_forever()
