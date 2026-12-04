# Home Assistant Dashboard

An automation-first Home Assistant dashboard for a wall-mounted tablet and your phone. The house runs itself, so the dashboard mostly shows what's going on. The room images change with your lights, the time of day and even the season, and there are only a few buttons for the things you actually tap.

I run it on a [Shelly Wall Display X2i](https://lazyadmin.nl/smart-home/shelly-wall-display-x2i-review/), but the layout is a simple CSS grid, so you can adapt it to any tablet.

![Social card](images/social-card.png)

| Wall display | Phone |
|---|---|
| ![Tablet](images/tablet-dashboard.png) | ![Phone](images/phone-home.png) |

**Full write-up:** [How to Create a Home Assistant Dashboard that Actually Looks Good](https://lazyadmin.nl/smart-home/home-assistant-dashboard/). It covers the design decisions, grid math, the scene tracker pattern and the automations behind it.

## Why this dashboard

- **The images follow your house.** Turn on the lights and the room image lights up. At night it goes dark, cozy mode makes it warm, and in December the living room gets a Christmas tree.
- **Automation first.** Lights, ventilation, heating and charging run on sensors and energy prices. The dashboard shows you what they're doing and gives you a few scene buttons, not 40 toggles.
- **Light on wall displays.** The wall views avoid charts and other render-heavy cards, so they stay responsive on low-powered tablets and wall displays.
- **Wall and phone.** A wall layout (960 x 472 on the Shelly, adjustable for your tablet) and a phone dashboard with a view per room, plus dedicated car, ventilation and garage frost pages.
- **Reusable cards.** Every tile is a template. A card in your dashboard is 4 or 5 lines, and the sensor-heavy cards read their entities from one file.
- **Try it before you install it.** A Docker demo with fake entities runs the full dashboard without touching your own Home Assistant.

## Features

**Rooms**
- **Room hero:** a big room image with the clock and up to four scene buttons. It switches between day, lights on, night and cozy images, and to a Christmas set from 11 to 31 December. Shipped rooms: living room, garage, game room and bedroom.
- **Lights:** tiles for indoor lights, outdoor lights and scene toggles, with an image for on and off. There's also a tall light card with a brightness slider.
- **Curtains, robot vacuum and TV:** image tiles that change with the state (open or closed, docked or cleaning, on or off).
- **Media:** speaker tile with play/pause and an optional radio preset button.

**Climate and energy**
- **Energy price:** today's price timeline with the current price and the day's range.
- **Weather:** current conditions and today's high and low, in the same style as the price card.
- **Ventilation:** a full card for heat-recovery (FTX) units with temperatures, CO2, fan modes and airflow. The phone version is a compact tile that opens the full card.
- **Garage frost planner:** keeps a garage, shed or cabin above a minimum temperature for the lowest price. It learns how fast the space cools down and heats up, plans the heating in the cheapest hours, and shows the planned and running blocks on the price chart.
- **Heat pump:** a custom climate card with a vertical temperature slider that shifts from blue to amber, plus power, fan mode and swing buttons.

**Car**
- **Car tile:** battery, electric range and charging state, with an image that changes when the car is plugged in. On the phone it opens a dedicated car page.

## Quick start: just the dashboards

You don't need the automations to use the dashboards.

1. **Install the HACS cards** (Frontend): button-card, layout-card, card-mod, stack-in-card and kiosk-mode. Add price-timeline-card if you want the energy price card.
2. **Copy the files:** `dashboards/` (including `card_templates/`) to `/config/dashboards/`, `assets/` to `/config/www/assets/` and `themes/` to `/config/themes/`. Register the three custom cards (`garage-climate-card.js`, `light-dimmer-card.js`, `scroll-track-card.js`) as JavaScript module resources.
3. **Map your entities** in `dashboards/card_templates/entities.yaml`. Leave a key empty (`""`) to hide that field. Tiles like lights, curtains and the vacuum take their entity directly in the dashboard YAML.
4. **Register the dashboards** in `configuration.yaml` (one `mode: yaml` entry per file, see `demo/config/configuration.yaml`). Reload YAML, apply the `luxury_dashboard` theme and open a dashboard. Add `?kiosk` to the URL on a wall display to hide the header and sidebar.

The weather and garage frost cards need their packages from `config/packages/`. See [Automations and backend](#automations-and-backend).

## Try it without your own Home Assistant

```bash
cd demo
docker compose up -d
python seed.py                 # onboards a demo user and fills fake entities
# open http://localhost:8124/tablet-home/home  (demo / demo-password-123)
python screenshots.py          # regenerate screenshots (pip install playwright)
python mockups.py              # phone and tablet mockups
```

Needs the HACS cards in `demo/config/www/community/` (see `demo/README.md`). All screenshots in this README come from this demo.

## Build your own cards

Every card is a [button-card](https://github.com/custom-cards/button-card) template in `dashboards/card_templates/`:

```yaml
- type: custom:button-card
  template: curtain_tile
  entity: cover.bedroom_curtains
  variables: { area: Bedroom }
```

| Card | Template |
|---|---|
| Lights (indoor, outdoor, scene toggle) | `light_tile` |
| Tall light with brightness slider | `light-dimmer-card` (custom element) |
| Curtains / blinds | `curtain_tile` |
| Robot vacuum | `vacuum_tile` |
| Speaker / radio preset | `media_tile` |
| TV (tile or tall) | `tv_tile` |
| Room hero with clock and scene buttons | `room_hero` + `room_images` |
| Weather, car, ventilation, garage frost | `weather_tile`, `car_summary_tile`, `ventilation_full`, `frost_full` |

Full reference with every variable: **[docs/CARDS.md](docs/CARDS.md)**.

## More screenshots

The phone dashboard, one view per room plus car, ventilation and garage frost pages:

![Mobile dashboard](images/mobile-dashboard.png)

In December the living room switches to the Christmas set automatically:

![Christmas](images/tablet-christmas.png)

Garage and bedroom wall pages:

![Garage and bedroom](images/tablet-garage-bedroom.png)

## Customizing

- **Images:** every tile and hero takes its images from variables (`image_on`, `image_off`, `img_day`, `img_lights_on`, ...). Drop your own files in `assets/` and set the variable. Shipped sets: living room (day, lights, night, cozy, Christmas), bedroom, garage, game room (light x TV), curtains open/closed, robot vacuum idle/cleaning and TV on/off. The room images are generated with ChatGPT. The easiest way to make matching ones is to upload one of the shipped images and describe your own room.
- **Scene buttons:** up to four per room hero, each a `scene_button` with an `icon_file` from `assets/icons/` (Phosphor light icons).
- **Christmas:** the living room hero uses the Christmas images from 11 to 31 December. Set `xmas: "on"` or `"off"` to force it.
- **New rooms:** copy `bedroom_dashboard.yaml` and change the hero variables and tiles. It's about 70 lines.
- **Other displays:** the wall dashboards are `layout-card` grids at 960 x 472 CSS pixels (the X2i's 1440 x 720 divided by 1.5, minus browser chrome). Run `console.log(window.innerWidth + 'x' + window.innerHeight)` in the browser console on your display and adjust `grid-template-columns` and `grid-template-rows`.
- **Your own card:** see "Writing your own" in [docs/CARDS.md](docs/CARDS.md).

## Automations and backend

The repo also includes the automations behind the dashboards. All of them are optional:

- **Lux-based lighting:** indoor lights react to the wall display's light sensor instead of sunset times, and outdoor lights use sun elevation.
- **Garage frost planner:** the package behind the frost card (`config/packages/garage_frost.yaml`).
- **Garden irrigation:** a rolling 5-day water budget based on rain and evapotranspiration (ET0), using Open-Meteo and a public Netatmo station.
- **Robot mower rain gate:** pauses the mower schedule after rain until the grass is dry. Ships in dry-run mode.

Setup, the irrigation model and the mower gate are explained in **[docs/AUTOMATIONS.md](docs/AUTOMATIONS.md)**. If you use the automations, the full list of placeholder entity IDs is in **[docs/ENTITIES.md](docs/ENTITIES.md)**.

## Tested on

- Home Assistant 2026.x
- Shelly Wall Display X2i (wall views)
- iPhone and Android in the Home Assistant app (phone dashboard)

## Troubleshooting

- **Images not loading:** check that the files are in `/config/www/assets/` and the filenames match exactly (case-sensitive).
- **Custom cards showing errors:** check that the HACS cards above are installed, and look in the browser console.
- **Theme not applying:** reload themes in Developer Tools and hard-refresh the browser.
- **Card fields empty:** check that the entities in `entities.yaml` have real values in Developer Tools → States.

## Credits and support

The wall design is based on the work from [Handj on Dribbble](https://dribbble.com/shots/20757344-Smart-Home-Concept-Design-originality). The room images are generated with ChatGPT, and the templates, phone dashboard and demo were built with the help of Claude.

If this saves you some evenings, you can buy me a coffee:

<a href="https://www.buymeacoffee.com/LazyAdmin"><img src="images/bmc-button.png" /></a>

## License

See [LICENSE](LICENSE). Feel free to fork, adapt, and share.
