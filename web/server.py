#!/usr/bin/env python3
"""Serve the phone site and share one table across phones by its code.

Accounts and passwords stay in each browser. Only the table itself is shared.
"""
import json
import os
import re
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STORE = Path(os.environ.get("TABLE_STORE", ROOT.parent / ".table-sync.json"))
CODE = re.compile(r"^[A-Z0-9]{4}$")
HOLD_SECONDS = 24 * 60 * 60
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


def drop_expired(code, room, now):
    """Caller holds LOCK. A code with players stays. An empty game is kept for 24 hours."""
    if not room:
        return None
    if active_seats(room.get("slice")):
        return room
    stamp = room.get("emptyAt")
    if not isinstance(stamp, (int, float)):
        room["emptyAt"] = now
        write_rooms()
        return room
    if now - float(stamp) >= HOLD_SECONDS:
        ROOMS.pop(code, None)
        write_rooms()
        return None
    return room


def update_room(code, rev, slice_, now=None):
    """Share the table. Returns (status, payload). Does not drop contracts while the code is held."""
    now = time.time() if now is None else now
    slice_ = public_slice(slice_)
    seated = active_seats(slice_)
    with LOCK:
        room = drop_expired(code, ROOMS.get(code), now)
        room_open = bool(room and active_seats(room.get("slice")))
        if not seated:
            if room_open and room["rev"] != rev:
                return 409, {"rev": room["rev"], "slice": room["slice"]}
            if room is None:
                return 200, {"rev": 0, "released": True, "slice": None}
            room["slice"] = slice_
            if not isinstance(room.get("emptyAt"), (int, float)):
                room["emptyAt"] = now
            room["rev"] = int(room.get("rev") or 0) + 1
            ROOMS[code] = room
            write_rooms()
            return 200, {"rev": room["rev"], "slice": room["slice"], "held": True}
        if room is None:
            if rev != 0:
                return 409, {"rev": 0, "released": True, "slice": None}
            current = {"rev": 1, "slice": slice_, "emptyAt": None}
            ROOMS[code] = current
            write_rooms()
            return 200, {"rev": 1, "slice": slice_}
        if rev == 0 or room.get("rev") != rev:
            return 409, {"rev": room["rev"], "slice": room["slice"]}
        room["slice"] = slice_
        room["emptyAt"] = None
        room["rev"] = int(room["rev"]) + 1
        ROOMS[code] = room
        write_rooms()
        return 200, {"rev": room["rev"], "slice": slice_}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def guess_type(self, path):
        base = str(path).split("?", 1)[0].split("#", 1)[0]
        name = base.rsplit("/", 1)[-1]
        if base.endswith("/") or name in ("", "index.html") or base.endswith(".html"):
            return "text/html; charset=utf-8"
        if base.endswith(".js"):
            return "text/javascript; charset=utf-8"
        if base.endswith(".css"):
            return "text/css; charset=utf-8"
        guessed = super().guess_type(path)
        if guessed == "text/html":
            return "text/html; charset=utf-8"
        return guessed

    def end_headers(self):
        path = self.path.split("?", 1)[0]
        if path.startswith("/api/") or path.endswith((".html", ".js", ".css")) or path in ("/", "/sw.js"):
            self.send_header("Cache-Control", "no-store")
        if path == "/" or path.endswith("/") or path.endswith(".html"):
            self.send_header("Content-Disposition", "inline")
            self.send_header("X-Content-Type-Options", "nosniff")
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
            room = drop_expired(code, ROOMS.get(code), time.time())
            payload = None if not room else {"rev": room["rev"], "slice": room["slice"]}
        if not payload:
            self.send_json(404, {"error": "No table uses that code."})
            return
        payload["slice"] = public_slice(payload["slice"])
        self.send_json(200, payload)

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
        status, current = update_room(code, rev, slice_)
        self.send_json(status, current)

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


def active_seats(slice_):
    if not isinstance(slice_, dict):
        return []
    return [seat for seat in (slice_.get("seats") or []) if isinstance(seat, dict) and not seat.get("removed")]


def public_slice(slice_):
    shared = dict(slice_)
    shared.pop("accounts", None)
    shared.pop("seen", None)
    shared.pop("quickNotes", None)
    return shared


def main():
    load_rooms()
    port = int(os.environ.get("PORT", "8080"))
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()


if __name__ == "__main__":
    main()
