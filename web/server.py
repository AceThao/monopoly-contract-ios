#!/usr/bin/env python3
"""Serve the phone site and share one table across phones by its code.

Accounts and passwords stay in each browser. Only the table itself is shared.
"""
import json
import os
import re
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STORE = Path(os.environ.get("TABLE_STORE", ROOT.parent / ".table-sync.json"))
CODE = re.compile(r"^[A-Z0-9]{4}$")
LOCK = threading.Lock()
ROOMS = {}


def load_rooms():
    if not STORE.exists():
        return
    try:
        saved = json.loads(STORE.read_text())
    except (OSError, json.JSONDecodeError):
        return
    if isinstance(saved, dict):
        ROOMS.update(saved)


def write_rooms():
    STORE.write_text(json.dumps(ROOMS))


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        path = self.path.split("?", 1)[0]
        if path.startswith("/api/"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        code = self.table_code()
        if code is None:
            super().do_GET()
            return
        if code == "":
            self.send_error(404)
            return
        with LOCK:
            room = ROOMS.get(code)
        if not room:
            self.send_json(404, {"error": "No table uses that code."})
            return
        self.send_json(200, {"rev": room["rev"], "slice": room["slice"]})

    def do_PUT(self):
        code = self.table_code()
        if not code:
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_error(400)
            return
        if length < 0 or length > 1_000_000:
            self.send_error(413)
            return
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
        except json.JSONDecodeError:
            self.send_error(400)
            return
        slice_ = body.get("slice")
        rev = body.get("rev")
        table = slice_.get("table") if isinstance(slice_, dict) else None
        if not isinstance(rev, int) or rev < 0 or not isinstance(table, dict):
            self.send_error(400)
            return
        if table.get("code") != code or not table.get("id"):
            self.send_error(400)
            return
        slice_ = public_slice(slice_)
        with LOCK:
            room = ROOMS.get(code)
            if room is None:
                if rev != 0:
                    self.send_json(409, {"rev": 0, "slice": None})
                    return
                current = {"rev": 1, "slice": slice_}
            elif room["rev"] != rev:
                self.send_json(409, {"rev": room["rev"], "slice": room["slice"]})
                return
            else:
                current = {"rev": rev + 1, "slice": slice_}
            ROOMS[code] = current
            write_rooms()
        self.send_json(200, current)

    def table_code(self):
        path = self.path.split("?", 1)[0]
        prefix = "/api/tables/"
        if not path.startswith(prefix):
            return None
        code = path[len(prefix):].upper()
        if not CODE.fullmatch(code):
            return ""
        return code

    def send_json(self, status, payload):
        raw = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)


def public_slice(slice_):
    shared = dict(slice_)
    shared.pop("accounts", None)
    shared.pop("seen", None)
    return shared


def main():
    load_rooms()
    port = int(os.environ.get("PORT", "8080"))
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()


if __name__ == "__main__":
    main()
