"""One-click Clerk browser sign-in via localhost loopback + PKCE (S256).

Zero secrets or database credentials live inside the desktop app. The browser
signs in via Clerk on Unravel's server, receives a 60s single-use code on
`127.0.0.1`, and this module exchanges it over HTTPS for a per-user `unr_...`
personal token.
"""

from __future__ import annotations

import base64
import hashlib
import http.server
import json
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from dataclasses import dataclass


SUCCESS_HTML = """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Connected to Unravel</title>
  <style>
    body {
      margin: 0; min-height: 100vh; display: grid; place-items: center;
      font-family: system-ui, -apple-system, sans-serif;
      background: linear-gradient(135deg, #fce7f3 0%, #eff6ff 55%, #ecfdf5 100%);
      color: #0f172a;
    }
    .card {
      background: rgba(255,255,255,0.86); backdrop-filter: blur(14px);
      border: 1px solid rgba(15,23,42,0.08); border-radius: 24px;
      padding: 36px 40px; max-width: 420px; text-align: center;
      box-shadow: 0 20px 50px -24px rgba(15,23,42,0.22);
    }
    h1 { margin: 0 0 8px; font-size: 24px; font-weight: 600; }
    p { margin: 0; color: #475569; line-height: 1.5; font-size: 15px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Connected to Unravel</h1>
    <p>Your Ubuntu desktop app is now signed in. You can safely close this browser tab.</p>
  </div>
</body>
</html>
"""

ERROR_HTML = """<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>Unravel Sign-In</title></head>
<body style="font-family:system-ui,sans-serif;padding:48px;text-align:center;color:#0f172a;">
  <h1>Sign-in could not be completed</h1>
  <p>Please return to the Unravel desktop app and try again.</p>
</body>
</html>
"""


def generate_pkce_pair() -> tuple[str, str]:
    """Return (code_verifier, code_challenge) per RFC 7636 S256."""
    verifier = secrets.token_urlsafe(48)
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    challenge = base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")
    return verifier, challenge


@dataclass
class AuthResult:
    token: str
    prefix: str
    label: str
    user_name: str
    user_email: str


class BrowserAuthFlow:
    """Cancellable one-shot localhost callback + PKCE code exchange."""

    def __init__(self, server_url: str, device_label: str) -> None:
        self.server_url = server_url.rstrip("/")
        self.device_label = device_label
        self._cancel = threading.Event()
        self._httpd: http.server.HTTPServer | None = None

    def cancel(self) -> None:
        self._cancel.set()
        if self._httpd is not None:
            try:
                self._httpd.shutdown()
            except Exception:
                pass

    def run(self, timeout_seconds: float = 600.0) -> AuthResult:
        verifier, challenge = generate_pkce_pair()
        state = secrets.token_urlsafe(24)
        received: dict[str, str] = {}
        done = threading.Event()

        class CallbackHandler(http.server.BaseHTTPRequestHandler):
            # Browsers open spare connections they may never send on (a
            # backup connection, a preconnect). A read timeout closes those
            # instead of letting one hold up the real callback.
            timeout = 5

            def log_message(self, format: str, *args) -> None:
                return

            def do_GET(self) -> None:
                parsed = urllib.parse.urlparse(self.path)
                if parsed.path != "/callback":
                    self.send_response(404)
                    self.end_headers()
                    return
                qs = urllib.parse.parse_qs(parsed.query)
                got_code = (qs.get("code") or [""])[0]
                got_state = (qs.get("state") or [""])[0]
                if not got_code or not secrets.compare_digest(got_state, state):
                    body = ERROR_HTML.encode("utf-8")
                    self.send_response(400)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return

                received["code"] = got_code
                body = SUCCESS_HTML.encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)
                done.set()

        # Threaded, so an idle connection can't block the one carrying the code.
        httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), CallbackHandler)
        httpd.daemon_threads = True
        self._httpd = httpd
        port = httpd.server_address[1]

        params = urllib.parse.urlencode(
            {
                "port": str(port),
                "state": state,
                "challenge": challenge,
                "device": self.device_label,
            }
        )
        connect_url = f"{self.server_url}/desktop/connect?{params}"
        webbrowser.open(connect_url)

        server = threading.Thread(target=httpd.serve_forever, kwargs={"poll_interval": 0.25}, daemon=True)
        server.start()
        try:
            # Wall-clock deadline: time spent inside a request counts too.
            deadline = time.monotonic() + timeout_seconds
            while not done.is_set() and not self._cancel.is_set() and time.monotonic() < deadline:
                done.wait(0.25)
        finally:
            try:
                httpd.shutdown()
                httpd.server_close()
            except Exception:
                pass
            self._httpd = None

        if self._cancel.is_set():
            raise RuntimeError("Sign-in cancelled.")
        if "code" not in received:
            raise TimeoutError(
                "Timed out waiting for browser sign-in. Try again, or create a token in "
                "Unravel → Settings → Desktop companion and paste it under Manual token."
            )

        return exchange_auth_code(self.server_url, received["code"], verifier)


def exchange_auth_code(server_url: str, code: str, code_verifier: str) -> AuthResult:
    url = f"{server_url.rstrip('/')}/api/desktop/auth/exchange"
    payload = json.dumps({"code": code, "codeVerifier": code_verifier}).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=payload,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "UnravelDesktop/1.0 (Ubuntu)",
        },
    )
    # A cold server can take a while to answer the first request, so the
    # exchange gets a generous timeout and one retry. The code lives 60s and
    # is only spent when the server answers, so a retry is safe.
    data: dict | None = None
    for attempt in (1, 2):
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            break
        except urllib.error.HTTPError as err:
            if err.code >= 500 and attempt == 1:
                time.sleep(2)
                continue
            detail = err.read().decode("utf-8", errors="replace")
            try:
                msg = json.loads(detail).get("error") or f"HTTP {err.code}"
            except Exception:
                msg = f"HTTP {err.code}"
            raise RuntimeError(f"Could not finish sign-in: {msg}") from err
        except (urllib.error.URLError, TimeoutError) as err:
            if attempt == 1:
                time.sleep(2)
                continue
            reason = getattr(err, "reason", err)
            raise RuntimeError(f"Could not reach {server_url}: {reason}") from err
    assert data is not None

    user = data.get("user") or {}
    return AuthResult(
        token=data["token"],
        prefix=data.get("prefix", ""),
        label=data.get("label", ""),
        user_name=user.get("name") or "",
        user_email=user.get("email") or "",
    )
