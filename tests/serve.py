"""Local-only production check at / and /pawledger/."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory="dist", **kwargs)

    def translate_path(self, path):
        if path.startswith("/pawledger/"):
            path = path[len("/pawledger"):]
        return super().translate_path(path)

    def do_GET(self):
        if self.path == "/frame":
            html = b'<link rel="icon" href="/paw.svg"><style>*{margin:0;border:0}</style><iframe width="100%" height="100%" src="/pawledger/"></iframe>'
            self.send_response(200)
            self.send_header("Content-type", "text/html")
            self.end_headers()
            self.wfile.write(html)
        else:
            super().do_GET()


if __name__ == "__main__":
    assert Path("dist/index.html").exists()
    ThreadingHTTPServer(("127.0.0.1", 48173), Handler).serve_forever()
