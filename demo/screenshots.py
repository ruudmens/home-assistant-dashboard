"""Render the demo dashboards to PNG with headless Chromium.

    pip install playwright && playwright install chromium
    python screenshots.py [name ...]        # default: every shot

Needs the demo running and seeded (docker compose up -d; python seed.py).
Output goes to demo/screens/. Shots are defined in SHOTS below.
"""
import json
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

import seed
from states import build

URL = seed.URL
OUT = Path(__file__).with_name("screens")

# name: (path, viewport, scenario, device_scale_factor, mobile)
SHOTS = {
    "tablet-home": ("/tablet-home/home", (960, 472), "evening", 2, False),
    "tablet-home-day": ("/tablet-home/home", (960, 472), "day", 2, False),
    "tablet-home-christmas": ("/tablet-home/home", (960, 472), "xmas", 2, False),
    "tablet-garage": ("/tablet-garage/garage", (960, 472), "evening", 2, False),
    "tablet-bedroom": ("/tablet-bedroom/bedroom", (960, 472), "evening", 2, False),
    "tablet-bedroom-night": ("/tablet-bedroom/bedroom", (960, 472), "day", 2, False),
    "tablet-game-room": ("/tablet-game-room/game-room", (960, 472), "tv", 2, False),
    "mobile-home": ("/mobile-dashboard/home", (390, 844), "evening", 3, True),
    "mobile-garage": ("/mobile-dashboard/garage", (390, 844), "evening", 3, True),
    "mobile-game-room": ("/mobile-dashboard/game-room", (390, 844), "tv", 3, True),
    "mobile-car": ("/mobile-dashboard/car", (390, 844), "evening", 3, True),
    "mobile-ventilation": ("/mobile-dashboard/ventilation", (390, 844), "evening", 3, True),
    "mobile-garage-frost": ("/mobile-dashboard/garage-frost", (390, 844), "evening", 3, True),
}


XMAS_JS = """(() => { const D0 = Date, off = new D0('2026-12-20T19:00:00').getTime() - D0.now();
  class D extends D0 { constructor(...a) { a.length ? super(...a) : super(D0.now() + off); } static now() { return D0.now() + off; } }
  window.Date = D; })();"""
XMAS_SHOTS = {"tablet-home-christmas"}


def main(names):
    OUT.mkdir(exist_ok=True)
    seed.wait()
    tok = seed.tokens()
    hass_tokens = json.dumps({
        "access_token": tok["access_token"], "token_type": "Bearer", "expires_in": tok["expires_in"],
        "hassUrl": URL, "clientId": seed.CLIENT, "expires": tok["expires"], "refresh_token": tok["refresh_token"],
    })
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name in names:
            path, (w, h), scenario, dsf, mobile = SHOTS[name]
            seed.seed(scenario)
            ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=dsf,
                                      is_mobile=mobile, has_touch=mobile, color_scheme="dark")
            ctx.add_init_script(f"localStorage.setItem('hassTokens', {json.dumps(hass_tokens)});"
                                "localStorage.setItem('selectedTheme', JSON.stringify({theme: 'luxury_dashboard'}));")
            if name in XMAS_SHOTS:
                ctx.add_init_script(XMAS_JS)
            page = ctx.new_page()
            logs = []
            page.on("console", lambda m: logs.append(m.text) if m.type == "error" else None)
            page.goto(URL + path + "?kiosk", wait_until="networkidle")
            time.sleep(6)  # cards render, images load, charts settle
            page.screenshot(path=str(OUT / f"{name}.png"))
            print("saved", name, f"({len(logs)} console errors)")
            for l in logs[:5]:
                print("   ", l[:200])
            ctx.close()
        browser.close()


if __name__ == "__main__":
    main(sys.argv[1:] or list(SHOTS))
