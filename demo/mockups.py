"""Compose the screenshots in demo/screens/ into device mockups.

    python screenshots.py        # first: raw screenshots
    python mockups.py            # then: demo/mockups/*.png

Pure HTML/CSS device frames rendered with headless Chromium, so there is
nothing to install beyond Playwright and no third-party artwork involved.
"""
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
SCREENS = HERE / "screens"
OUT = HERE / "mockups"

BASE_CSS = """
*{box-sizing:border-box;margin:0}
body{font-family:'Poppins',system-ui,sans-serif;color:#fff;overflow:hidden}
.bg{position:absolute;inset:0;background:
  radial-gradient(900px 600px at 15% 10%,rgba(1,228,233,.18),transparent 60%),
  radial-gradient(800px 600px at 90% 95%,rgba(242,161,74,.14),transparent 60%),#0b0d0e}
.phone{position:absolute;width:300px;height:620px;border-radius:46px;background:#050607;padding:11px;
  box-shadow:0 0 0 2px #2a2e31,0 0 0 4px #0a0b0c,0 40px 80px rgba(0,0,0,.6),inset 0 0 0 2px #1b1e20}
.phone .scr{width:100%;height:100%;border-radius:36px;overflow:hidden;background:#0d0f10;position:relative}
.phone .scr img{width:100%;height:100%;object-fit:cover;object-position:top;display:block}
.phone .isl{position:absolute;top:10px;left:50%;transform:translateX(-50%);width:84px;height:24px;border-radius:14px;background:#000;z-index:2}
.wall{position:absolute;border-radius:22px;background:#0a0b0c;padding:16px;
  box-shadow:0 0 0 2px #2b2f32,0 50px 90px rgba(0,0,0,.65),inset 0 0 0 2px #1a1d1f}
.wall img{display:block;width:100%;border-radius:10px}
.cap{position:absolute;font-weight:600;letter-spacing:-.02em}
.cap small{display:block;font-weight:300;opacity:.6;font-size:.45em;letter-spacing:0;margin-top:.4em}
"""


def uri(name):
    return "data:image/png;base64," + base64.b64encode((SCREENS / f"{name}.png").read_bytes()).decode()


def phone(name, x, y, rot=0, scale=1):
    return (f'<div class="phone" style="left:{x}px;top:{y}px;transform:rotate({rot}deg) scale({scale})">'
            f'<div class="isl"></div><div class="scr"><img src="{uri(name)}"></div></div>')


def wall(name, x, y, w):
    return f'<div class="wall" style="left:{x}px;top:{y}px;width:{w}px"><img src="{uri(name)}"></div>'


MOCKUPS = {
    # name: (width, height, html body)
    "phone-trio": (1600, 900, lambda: (
        phone("mobile-garage", 250, 150, -6) + phone("mobile-home", 650, 90, 0, 1.08) + phone("mobile-car", 1060, 150, 6)
        + '<div class="cap" style="left:60px;top:40px;font-size:30px">Mobile dashboard</div>')),
    "phone-single": (900, 1100, lambda: phone("mobile-home", 270, 170, 0, 1.4)),
    "tablet-wall": (1600, 900, lambda: (
        wall("tablet-home", 200, 90, 1200)
        + '<div class="cap" style="left:200px;top:700px;font-size:44px">Wall tablet<small>960 × 472 · Shelly Wall Display X2i</small></div>')),
    "tablet-christmas": (1600, 900, lambda: (
        wall("tablet-home-christmas", 200, 90, 1200)
        + '<div class="cap" style="left:200px;top:700px;font-size:44px">Christmas<small>The room photo switches to the Christmas set from 11 December</small></div>')),
    "tablet-pair": (1600, 1100, lambda: (
        wall("tablet-garage", 90, 80, 900) + wall("tablet-bedroom", 610, 560, 900))),
    "hero-og": (1200, 630, lambda: (
        wall("tablet-home", 40, 130, 760) + phone("mobile-home", 830, 70, 4, 0.82)
        + '<div class="cap" style="left:40px;top:34px;font-size:34px">Home Assistant dashboard<small>Reusable cards · button-card templates</small></div>')),
}


def main():
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, (w, h, body) in MOCKUPS.items():
            needed = [f for f in ("tablet-home", "tablet-home-christmas", "tablet-garage", "tablet-bedroom", "mobile-home", "mobile-garage", "mobile-car")]
            if not all((SCREENS / f"{n}.png").exists() for n in needed):
                raise SystemExit("run screenshots.py first (missing " + ", ".join(n for n in needed if not (SCREENS / f"{n}.png").exists()) + ")")
            pg = b.new_page(viewport={"width": w, "height": h}, device_scale_factor=2)
            pg.set_content(f"<style>{BASE_CSS}</style><div class='bg'></div>{body()}")
            pg.wait_for_timeout(300)
            data = pg.screenshot()
            for attempt in range(5):  # Windows occasionally refuses the write (virus scanner)
                try:
                    (OUT / f"{name}.png").write_bytes(data)
                    break
                except OSError:
                    pg.wait_for_timeout(500)
            print("saved", name)
        b.close()


if __name__ == "__main__":
    main()
