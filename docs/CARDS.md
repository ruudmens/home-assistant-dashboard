# Card reference

Every card in this repo is a [button-card](https://github.com/custom-cards/button-card) **template** (button-card ≥ 7.0.0), except the four small custom elements in `dashboards/*.js`. A dashboard card is a few lines: the template name, the entity, and a handful of `variables`. All the look and logic lives in `dashboards/card_templates/`.

```yaml
button_card_templates: !include_dir_merge_named card_templates   # once, at the top of a dashboard
```

Two kinds of cards:

| Kind | Where its entities come from |
|---|---|
| **Tiles** (`tiles.yaml`, `tv.yaml`) | The card's own `entity:` plus `variables:` on the card |
| **Cards with many sensors** (car, ventilation, frost, weather, price) | One shared map, `card_templates/entities.yaml`. Map a key to your entity once; leave it `""` to hide that field |

Images are looked up in `/config/www/assets/`. A bare file name (`lights-on.jpg`) means `/local/assets/lights-on.jpg`; a path starting with `/` is used as is. Drop in your own pictures with the same sizes and you are done.

## Tiles

### `light_tile`: lights, indoor or outdoor

![light tile](../images/cards/light-tile.png)

```yaml
- type: custom:button-card
  template: light_tile
  entity: light.living_room
  name: All Lights
  variables:
    area: Indoor                    # state line: "Indoor | On"
    scene_on: scene.lights_on       # optional: tap runs a scene instead of toggling
    scene_off: scene.sleep_mode     # optional: tap runs this scene while the light is on
```

| Variable | Default | |
|---|---|---|
| `area` | `""` | Prefix of the state line |
| `image_on` / `image_off` | `lights-on.jpg` / `lights-off.jpg` | Photo for each state. Outdoor look: `outdoor-spot-on.jpg` / `-off.jpg`; carport: `carport-lights-on.jpg` / `-off.jpg` |
| `accent` | `#01E4E9` | Icon colour while on |
| `icon_file` | `lightbulb-light` | Any file in `assets/icons/` without `.svg` |
| `scene_on`, `scene_off` | `""` | See above |
| `label_on`, `label_off` | `On`, `Off` | Words in the state line |

Tap toggles (or runs the scene), hold opens more-info.

### `light-dimmer-card`: tall tile with a brightness slider

`dashboards/light-dimmer-card.js`, a plain custom element with no dependencies. Register it as a Lovelace resource.

```yaml
- type: custom:light-dimmer-card
  entity: light.game_room
  name: Lights
  area: Game room
  image_on: /local/assets/lights-on.jpg     # optional
  image_off: /local/assets/lights-off.jpg   # optional
```

Tap the header to toggle, hold for more-info, drag or tap the slider to dim. Works from 1×1 (~175 px) to 1×2 (233 × 472).

### `lights-card`: every light of a room in one panel

![lights card](../images/cards/lights-card.png)

`dashboards/lights-card.js`, a plain custom element with no dependencies. Register it as a Lovelace resource. Fits a 2×2 tile (5–6 rows); with more rows the list scrolls.

```yaml
- type: custom:lights-card
  name: Lights                        # optional
  scene_on: scene.lights_on           # optional: "All on" runs this scene
  scene_off: scene.sleep_mode         # optional: "All off" runs this scene
  more_info: light.living_room        # optional: hold the header for more-info
  lights:
    - { entity: light.ceiling, name: Ceiling, icon: lightbulb-light }
    - { entity: light.tv_backlight, name: TV backlight, icon: television-simple-light }
    - { entity: light.coffee_bar, name: Coffee bar, icon: coffee-light }
    - { entity: switch.floor_lamp, name: Floor lamp, icon: lamp-light }
    - { entity: switch.string_lights, name: String lights, icon: sparkle-light }
  extras:                             # optional: below a line, not counted or switched by the header button
    - { entity: switch.night_light, name: Night light, hint: Hallway }
```

| Option | Default | |
|---|---|---|
| `lights` | required | `entity`, `name`, `icon` (file in `assets/icons/` without `.svg`), `hint` (added to the state line) |
| `extras` | `[]` | Same keys. For switches that belong to more than one room |
| `name` | `Lights` | Header title |
| `scene_on`, `scene_off` | `""` | Without them the header button switches the lights themselves |
| `more_info` | first light | Entity for a hold on the header (a light group works well) |
| `image_on` / `image_off` | `lights-on.jpg` / `lights-off.jpg` | Photo behind the header: on while any light is on |

A light with brightness gets a slim slider (tap or drag, far left = off); anything else (plugs, switches, on/off lights) gets a power button that lights up while on. The card picks the control from the entity's `supported_color_modes`. Tap the left part of a row to toggle, hold it for more-info (colour, colour temperature).

### `curtain_tile`: curtains, blinds, any cover

![curtain tile](../images/cards/curtain-tile.png)

```yaml
- type: custom:button-card
  template: curtain_tile
  entity: cover.bedroom_curtains
  name: Curtains
  variables: { area: Bedroom }
```

Shows `curtains-open.png` while the cover is open or opening and `curtains-closed.png` otherwise; the state line reads `Open 60%` when the cover reports a position. Tap runs `cover.toggle`. Same variables as `light_tile` (swap `image_on` / `image_off` for your own photos).

### `vacuum_tile`: robot vacuum

```yaml
- type: custom:button-card
  template: vacuum_tile
  entity: vacuum.robot_vacuum
  name: Vacuum
  variables: { battery: sensor.robot_vacuum_battery }   # optional, else the vacuum's own battery attribute
```

The photo changes to `robot-vacuum-cleaning.png` while cleaning. Tap starts cleaning, or sends it back to the dock if it is cleaning.

### `media_tile`: speaker or radio preset

```yaml
- type: custom:button-card
  template: media_tile
  entity: media_player.living_room_media_player
  name: Speaker
  variables:
    area: Living Room
    preset_name: Radio                              # shown while playing
    preset_button: button.living_room_radio_preset  # optional: tap starts this preset
    ignore_source: TV                               # optional: this source doesn't count as music
```

Tap pauses while playing; otherwise it presses `preset_button`, or plays the player when no preset is set. Background: `image` (default `media-player-bg.jpg`).

### `tv_tile`: TV, one tile (1×1 / 2×1) or tall (1×2)

![tv tile](../images/cards/tv-tile.png)

```yaml
- type: custom:button-card
  template: tv_tile
```

Entity: `tv` in `entities.yaml`. Optional `tv_power` (a plug's power sensor, or a binary sensor) handles TVs that don't report their state. Shows `tv-on.png` / `tv-off.png`. Size follows the tile (container units).

### `room_hero` + `room_images`: the room photo

![room hero](../images/cards/room-hero.png)

Tablet: photo, clock, date and up to four scene buttons.

```yaml
- type: custom:button-card
  template: [room_hero, room_images]
  view_layout: { grid-column: 1 / 3, grid-row: 1 / 3 }
  variables:
    light: light.living_room
    cozy: input_boolean.scene_cozy          # optional
    img_day: livingroom-2.png               # lights off, daytime
    img_lights_on: livingroom-2-on.jpg
    img_night: livingroom-2-night-off.jpg   # optional
    img_cozy: livingroom-2-cozy.png         # optional
  custom_fields:
    scene1:
      card:
        type: custom:button-card
        template: scene_button
        entity: input_boolean.scene_cozy    # tracker: icon lights up while the scene is active
        variables: { icon_file: coffee-light, scene: scene.cozy_mode }
```

Phone: `template: [mobile_room_image, room_images]` with the same variables plus `name: Living room`.

The photo picks, in order: **cozy** scene, **lights on**, **night** (sun below the horizon), **day**. An optional Christmas set (`xmas_day`, `xmas_lights_on`, `xmas_night`) takes over from 11 December; force it with `xmas: "on"` or turn it off with `xmas: "off"`.

Rooms we ship photos for:

| Room | Variables |
|---|---|
| Living room | `livingroom-2.png`, `-on.jpg`, `-night-off.jpg`, `-cozy.png` (+ Christmas) |
| Bedroom | `img_day: bedroom_lights_off.png`, `img_lights_on: bedroom_lights_on.png` |
| Garage | `img_day: garage-light-on.png` |
| Game room | `tv: media_player.game_room_tv`, `img_pattern: gaming_lounge_lights_{light}_tv_{tv}.png` (one photo per light × TV combination) |

### `scene_button`: the round-corner buttons in the hero

`entity` is a tracker (`input_boolean`) that is on while the scene is active; `variables`: `scene`, optional `scene_off` (runs when tapped while active), `icon_file`, `accent`.

## Cards with many sensors

All entities map in `card_templates/entities.yaml`.

| Template | Size | What it shows |
|---|---|---|
| `weather_tile` | 1×1 | Condition, temperature, high/low, 24 h curve. Fed by `config/packages/weather_card.yaml` |
| `car_summary_tile` | 1×1 | Total range, fuel, charging pulse and the car photo. Any car integration: map `car_*` |
| `car_hero`, `car_charge_card`, `car_lock_button`, `car_preheat_button` | mobile page | The full car page |
| `ventilation_full` / `ventilation_compact` | 2×2 wall / 2×1 phone | Heat-recovery unit: temperatures, fan, CO₂, boost, away. Map `vent_*` (Heru, Flexit, Nilan, …) |
| `frost_full` | 2×2 wall / phone | Garage frost planner with the price chart. Needs `config/packages/garage_frost.yaml` |
| `garage-climate-card` | 1×2 | Heat pump with a vertical slider (`dashboards/garage-climate-card.js`) |

Cards with `size: wall` in `variables` are the wall version; the default is the phone version.

## Writing your own

1. Copy the closest template in `card_templates/` and rename it.
2. Inherit `image_tile` (or `mobile_tile`) for the look, set `variables`, override what differs.
3. Keep entity IDs out of the template: take them from `entity:` or `variables:`.

[button-card templates documentation](https://github.com/custom-cards/button-card#configuration-templates)
