"""Serve only the public demo assets over loopback."""

from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ASSETS = {
    "/arrival": ("index.html", "text/html"),
    "/grid": ("grid.html", "text/html"),
    "/arrival.js": ("arrival.js", "text/javascript"),
    "/journey.js": ("journey.js", "text/javascript"),
    "/cutaway.js": ("cutaway.js", "text/javascript"),
    "/building": ("building.html", "text/html"),
    "/doors.ifc": ("doors.ifc", "application/octet-stream"),
    "/observations.json": ("observations.json", "application/json"),
    "/example.ifc": ("example.ifc", "application/octet-stream"),
    "/web-ifc-api.js": ("node_modules/web-ifc/web-ifc-api.js", "text/javascript"),
    "/web-ifc.wasm": ("node_modules/web-ifc/web-ifc.wasm", "application/wasm"),
    "/GLTFExporter.js": (
        "node_modules/three/examples/jsm/exporters/GLTFExporter.js",
        "text/javascript",
    ),
    "/gallery.dxf": ("gallery.dxf", "application/dxf"),
    "/studio": ("studio.html", "text/html"),
    "/atrium.json": ("atrium.json", "application/json"),
    **{
        "/" + name + ".js": (name + ".js", "text/javascript")
        for name in (
            "attributes",
            "attribute-panel",
            "calibration",
            "mobility",
            "return-trip",
            "flow",
            "geometry",
            "studio",
            "space",
            "building",
            "building-core",
            "ifc-worker",
        )
    },
    **{
        "/" + name: ("node_modules/three/build/" + name, "text/javascript")
        for name in ("three.module.min.js", "three.core.min.js")
    },
    "/": ("index.html", "text/html"),
    "/index.html": ("index.html", "text/html"),
    "/simulate.js": ("simulate.js", "text/javascript"),
    "/output/results.json": ("output/results.json", "application/json"),
}


class Demo(BaseHTTPRequestHandler):
    def do_GET(self):
        asset = ASSETS.get(self.path)
        if not asset or not Path(asset[0]).is_file():
            return self.send_error(404)
        body = Path(asset[0]).read_bytes()
        self.send_response(200)
        self.send_header(
            "Content-Type",
            (
                asset[1]
                if asset[1].startswith("application/")
                else asset[1] + "; charset=utf-8"
            ),
        )
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            (
                "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'self'"
                if self.path == "/ifc-worker.js"
                else "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'"
            ),
        )
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 8744), Demo).serve_forever()
