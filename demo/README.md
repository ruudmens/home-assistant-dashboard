# Demo

A throwaway Home Assistant (Docker) with fake entities, used for screenshots and for trying the dashboards.

1. Download the HACS cards into `config/www/community/` (button-card, layout-card, card-mod, stack-in-card, kiosk-mode, price-timeline-card) as `<name>.js`. Latest releases from their GitHub repos work.
2. `docker compose up -d`, then `python seed.py`.
3. Screenshots: `pip install playwright websockets && playwright install chromium`, `python screenshots.py`, `python mockups.py`.

`states.py` holds the fake entities (scenarios: evening, tv, day). Re-run `seed.py` after a restart.
