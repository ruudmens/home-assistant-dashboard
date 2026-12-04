"""Onboard the demo Home Assistant (first run) and seed the fake states.

    python seed.py [scenario]      scenario: evening (default) | tv | day

Tokens are cached in .tokens.json (gitignored) for screenshots.py.
"""
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from states import build

URL = "http://localhost:8124"
CLIENT = URL + "/"
TOK = Path(__file__).with_name(".tokens.json")


def call(path, data=None, token=None, form=False):
    body, headers = None, {}
    if data is not None:
        if form:
            body = urllib.parse.urlencode(data).encode()
            headers["Content-Type"] = "application/x-www-form-urlencoded"
        else:
            body = json.dumps(data).encode()
            headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = "Bearer " + token
    req = urllib.request.Request(URL + path, data=body, headers=headers)
    with urllib.request.urlopen(req, timeout=30) as r:
        raw = r.read()
        return json.loads(raw) if raw else {}


def wait():
    for _ in range(150):
        try:
            call("/api/onboarding")
            return
        except urllib.error.HTTPError:
            return  # 404 once onboarding is finished: the server is up
        except Exception:
            time.sleep(2)
    sys.exit("Home Assistant did not come up on " + URL)


def tokens():
    if TOK.exists():
        t = json.loads(TOK.read_text())
        try:
            r = call("/auth/token", {"grant_type": "refresh_token", "refresh_token": t["refresh_token"],
                                     "client_id": CLIENT}, form=True)
            t.update(r)
            t["expires"] = int(time.time() * 1000) + r["expires_in"] * 1000
            TOK.write_text(json.dumps(t))
            return t
        except urllib.error.HTTPError:
            pass
    try:
        steps = {s["step"]: s["done"] for s in call("/api/onboarding")}
    except urllib.error.HTTPError:
        steps = {}
    if steps.get("user") is False:
        code = call("/api/onboarding/users", {"client_id": CLIENT, "name": "Demo", "username": "demo",
                                               "password": "demo-password-123", "language": "en"})["auth_code"]
        r = call("/auth/token", {"grant_type": "authorization_code", "code": code, "client_id": CLIENT}, form=True)
        for step, body in (("core_config", {}), ("analytics", {}),
                           ("integration", {"client_id": CLIENT, "redirect_uri": CLIENT + "?auth_callback=1"})):
            try:
                call("/api/onboarding/" + step, body, token=r["access_token"])
            except Exception as e:  # a step may already be done
                print("onboarding", step, e)
        r["expires"] = int(time.time() * 1000) + r["expires_in"] * 1000
        TOK.write_text(json.dumps(r))
        return r
    sys.exit("Already onboarded but no .tokens.json: delete demo/config/.storage and restart the container.")


def seed(scenario="evening"):
    t = tokens()
    states = build(scenario)
    for eid, (state, attrs) in states.items():
        call("/api/states/" + eid, {"state": state, "attributes": attrs}, token=t["access_token"])
    return len(states)


if __name__ == "__main__":
    scenario = sys.argv[1] if len(sys.argv) > 1 else "evening"
    wait()
    n = seed(scenario)
    print(f"seeded {n} entities ({scenario}). Open {URL}  (user demo / demo-password-123)")
