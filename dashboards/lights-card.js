// Lights card — every light of a room in one panel, one row per light.
// Same look as light_tile and light-dimmer-card: lamp photo behind the
// header, icon cells, the dimmer card's turquoise gradient.
//
//   - type: custom:lights-card
//     name: Lights                       # optional
//     scene_on: scene.lights_on          # optional: "All on" runs this scene
//     scene_off: scene.lights_off        # optional: "All off" runs this scene
//     more_info: light.living_room       # optional: hold the header for more-info
//     image_on: /local/assets/lights-on.jpg     # optional: photo behind the header
//     image_off: /local/assets/lights-off.jpg   # optional (any light on / all off)
//     lights:
//       - { entity: light.ceiling, name: Ceiling, icon: lightbulb-light }
//       - { entity: switch.floor_lamp, name: Floor lamp, icon: lamp-light }
//     extras:                            # optional, below a line
//       - { entity: switch.night_light, name: Night light, hint: Hallway }
//
// Row: icon, name with the state below, and on the right the control:
//   - a light with brightness: a slim slider (drag or tap = brightness,
//     far left = off), no handle; the track grows while you drag
//   - anything else (plugs, switches, on/off lights): a power button that
//     lights up while on
// Tap the left part of a row = toggle, hold it = more-info (colour,
// colour temperature). Header: "2 of 5 on" and one button: "All off" while
// any light is on, else "All on". Without scene_on / scene_off the button
// switches the lights themselves (homeassistant.turn_on / turn_off).
// Extras are not counted and not switched by the header button.
// Icons: file name in /local/assets/icons/ without .svg.
// Rows share the card height (36–60 px); if they do not fit, the list scrolls.
// Plain custom element, no dependencies.

const HOLD_MS = 500;
const MOVE_PX = 6;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

class LightsCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._slide = null;       // active slider gesture
    this._optimistic = {};    // entity_id → { pct, until } after a commit, until HA catches up
  }

  setConfig(config) {
    if (!Array.isArray(config.lights) || !config.lights.length) {
      throw new Error('lights-card: define lights (list of { entity, name, icon })');
    }
    this._config = {
      name: 'Lights',
      image_on: '/local/assets/lights-on.jpg',
      image_off: '/local/assets/lights-off.jpg',
      extras: [],
      ...config,
    };
    this._render();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    // slider or power button depends on the entity: build the rows again
    // once the states are known
    if (first) this._render(); else this._update();
  }

  getCardSize() { return 2 + this._config.lights.length + (this._config.extras?.length || 0); }

  // ── rendering ───────────────────────────────────────────────────────────
  _rowHtml(item) {
    const dim = this._dimmable(this._st(item.entity));
    const control = dim
      ? `<div class="slider"><div class="track"><div class="fill"></div></div></div>`
      : `<button class="power" type="button" aria-label="On / Off"><div class="icon" style="--icon: url('/local/assets/icons/power-light.svg')"></div></button>`;
    return `
      <div class="row ${dim ? 'dim' : 'onoff'}" data-id="${esc(item.entity)}">
        <div class="main">
          <div class="icon-cell"><div class="icon" style="--icon: url('/local/assets/icons/${esc(item.icon || 'lightbulb-light')}.svg')"></div></div>
          <div class="text">
            <div class="name">${esc(item.name || item.entity)}</div>
            <div class="state"></div>
          </div>
        </div>
        ${control}
      </div>`;
  }

  _render() {
    const c = this._config;
    if (!c) return;
    const hint = item => item.hint ? ` | ${item.hint}` : '';
    this._hints = Object.fromEntries([...c.lights, ...(c.extras || [])].map(i => [i.entity, hint(i)]));
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; height: 100%; }
        .card {
          position: relative; overflow: hidden;
          height: 100%; box-sizing: border-box;
          display: flex; flex-direction: column; gap: 10px;
          padding: 13px;
          border-radius: 16px;
          background: #1e2022;
          font-family: 'Poppins', sans-serif;
          user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
          container-type: size;
        }
        /* lamp photo behind the header, faded into the card colour like
           light-dimmer-card */
        .bg {
          position: absolute; top: 0; right: 0; width: min(62%, 280px); height: 120px;
          background: center 40% / cover no-repeat;
          pointer-events: none; z-index: 0;
        }
        .shade {
          position: absolute; top: 0; right: 0; width: min(62%, 280px); height: 120px;
          pointer-events: none; z-index: 1;
          background:
            linear-gradient(180deg, transparent 30%, #1e2022 100%),
            linear-gradient(90deg, #1e2022 0%, rgba(30, 32, 34, 0.55) 40%, rgba(30, 32, 34, 0.1) 100%);
        }
        .head, .list { position: relative; z-index: 2; }

        .head { display: flex; align-items: flex-start; gap: 9px; flex-shrink: 0; }
        .head-main { display: flex; align-items: flex-start; gap: 9px; min-width: 0; flex: 1; cursor: pointer; }
        .icon-cell {
          background: #141414; border-radius: 16px; padding: 6px;
          width: 36px; height: 36px; box-sizing: content-box; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
        }
        .icon {
          flex-shrink: 0; width: 26px; height: 26px;
          background: #ffffff;
          -webkit-mask: var(--icon, url('/local/assets/icons/lightbulb-light.svg')) center / contain no-repeat;
          mask: var(--icon, url('/local/assets/icons/lightbulb-light.svg')) center / contain no-repeat;
          transition: background 0.3s;
        }
        .head.on .icon-cell .icon { background: #01E4E9; }
        .title { min-width: 0; padding-top: 2px; }
        .title .name { font-size: 18px; line-height: 1.3; }
        .count { color: #5b5b5c; font-size: 12px; line-height: 1.3; white-space: nowrap; }
        .all {
          flex-shrink: 0; height: 34px; padding: 0 14px; border: none; border-radius: 12px;
          background: #141414; color: #ffffff;
          font: 500 13px 'Poppins', sans-serif; cursor: pointer; white-space: nowrap;
          display: flex; align-items: center; gap: 6px;
        }
        .all .icon { width: 18px; height: 18px; }
        .all.on .icon { background: #01E4E9; }

        .list {
          flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain;
          display: flex; flex-direction: column;
          scrollbar-width: none;
          /* room for the glow of a lit power button (the scroll box clips it) */
          margin: 0 -8px; padding: 0 8px;
        }
        .list::-webkit-scrollbar { display: none; }
        .sep { flex-shrink: 0; height: 1px; margin: 4px 0; background: rgba(255, 255, 255, 0.08); }

        /* one row = a small tile: icon cell, name, state line, control */
        .row {
          flex: 1 0 44px; max-height: 60px;
          display: flex; align-items: center; gap: 12px;
          transition: opacity 0.2s;
        }
        .main {
          flex: 1; min-width: 0; height: 100%;
          display: flex; align-items: center; gap: 9px;
          cursor: pointer;
        }
        .row .icon-cell { border-radius: 12px; padding: 5px; width: 26px; height: 26px; }
        .row .icon { width: 20px; height: 20px; }
        .row.on .icon { background: #01E4E9; }
        .text { flex: 1; min-width: 0; }
        .name {
          color: #ffffff; font-size: 15px; font-weight: 500; line-height: 1.25;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .state {
          color: #5b5b5c; font-size: 12px; line-height: 1.25;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
          font-variant-numeric: tabular-nums;
        }

        /* slider: slim track with the light-dimmer-card gradient, no handle
           (thicker while dragged). Hit area = full row height. pan-y: a
           vertical swipe still scrolls the page */
        .slider {
          position: relative; flex: 0 0 44%; min-width: 96px; max-width: 220px; height: 100%;
          display: flex; align-items: center; cursor: pointer;
          padding: 0 12px; box-sizing: border-box;
          touch-action: pan-y;
        }
        .track {
          position: relative; width: 100%; height: 6px; border-radius: 999px;
          background: rgba(255, 255, 255, 0.09);
          transition: height 0.15s ease;
        }
        .fill {
          position: absolute; left: 0; top: 0; bottom: 0; width: 0; border-radius: inherit;
          background: linear-gradient(to right, #0E898C, #38f2e9);
          transition: width 0.15s ease;
        }
        .row.sliding .fill { transition: none; }
        .row.sliding .track { height: 10px; }

        /* power button for plugs and switches: the "All" button, square.
           On = the icon and a soft ring light up in the accent colour */
        .power {
          flex-shrink: 0; width: 40px; height: 34px; padding: 0; border: none; border-radius: 12px;
          background: #141414; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: background 0.2s, box-shadow 0.2s;
        }
        .power .icon { width: 18px; height: 18px; background: #ffffff; }
        .row.on .power {
          background: #13292b;
          box-shadow: 0 0 0 1px rgba(1, 228, 233, 0.45), 0 0 14px rgba(1, 228, 233, 0.3);
        }
        .row.on .power .icon { background: #01E4E9; }
        .row.unavailable { opacity: 0.5; }
        .row.unavailable .main, .row.unavailable .slider, .row.unavailable .power { cursor: default; }

        /* short card */
        @container (max-height: 330px) {
          .card { gap: 8px; padding: 11px; }
          .head .icon-cell { padding: 4px; width: 30px; height: 30px; }
          .head .icon-cell .icon { width: 22px; height: 22px; }
          .title .name { font-size: 16px; }
          .row { flex-basis: 36px; gap: 10px; }
          .row .icon-cell { padding: 4px; width: 22px; height: 22px; }
          .row .icon { width: 18px; height: 18px; }
          .name { font-size: 14px; line-height: 1.15; }
          .state { font-size: 11px; line-height: 1.15; }
          .sep { margin: 2px 0; }
        }
        /* narrow card: the header button shows only its icon */
        @container (max-width: 300px) {
          .slider { flex-basis: 40%; min-width: 84px; padding: 0 10px; }
          .all { padding: 0 10px; }
          .all .label { display: none; }
        }
      </style>
      <div class="card" id="card">
        <div class="bg" id="bg"></div>
        <div class="shade"></div>
        <div class="head" id="head">
          <div class="head-main" id="headMain">
            <div class="icon-cell"><div class="icon" style="--icon: url('/local/assets/icons/${esc(c.icon || 'lightbulb-light')}.svg')"></div></div>
            <div class="title">
              <div class="name">${esc(c.name)}</div>
              <div class="count" id="count"></div>
            </div>
          </div>
          <button class="all" id="all" type="button">
            <div class="icon" style="--icon: url('/local/assets/icons/power-light.svg')"></div>
            <span class="label" id="allLabel"></span>
          </button>
        </div>
        <div class="list" id="list">
          ${c.lights.map(l => this._rowHtml(l)).join('')}
          ${c.extras?.length ? `<div class="sep"></div>${c.extras.map(l => this._rowHtml(l)).join('')}` : ''}
        </div>
      </div>`;
    this._bind();
    this._update();
  }

  // ── state helpers ───────────────────────────────────────────────────────
  _st(id) { return this._hass?.states[id]; }

  _dimmable(st) {
    if (!st || !st.entity_id.startsWith('light.')) return false;
    const modes = st.attributes.supported_color_modes || [];
    return modes.some(m => m !== 'onoff');
  }

  _pct(st) {
    if (!st || st.state !== 'on') return 0;
    const b = st.attributes.brightness;
    return b == null ? 100 : Math.max(1, Math.round(b / 2.55));
  }

  _isOn(st) { return st?.state === 'on'; }
  _usable(st) { return !!st && st.state !== 'unavailable'; }

  // ── interaction ─────────────────────────────────────────────────────────
  _bind() {
    const $ = id => this.shadowRoot.getElementById(id);

    // header: tap the button = all on / all off, hold the title = more-info
    $('all').addEventListener('click', () => this._all());
    this._holdable($('headMain'),
      null,
      () => this._moreInfo(this._config.more_info || this._config.lights[0].entity));

    for (const row of this.shadowRoot.querySelectorAll('.row')) {
      const id = row.dataset.id;
      row.addEventListener('contextmenu', e => e.preventDefault());
      // left part: tap = toggle, hold = more-info
      this._holdable(row.querySelector('.main'),
        () => this._usable(this._st(id)) && this._call(id, 'toggle'),
        () => this._moreInfo(id));
      const btn = row.querySelector('.power');
      if (btn) btn.addEventListener('click', () => this._usable(this._st(id)) && this._call(id, 'toggle'));
      const slider = row.querySelector('.slider');
      if (slider) this._bindSlider(row, slider, id);
    }
  }

  // tap / hold on an element; a move cancels both (the page scrolls)
  _holdable(el, onTap, onHold) {
    let g = null;
    el.addEventListener('pointerdown', e => {
      g = { x: e.clientX, y: e.clientY, held: false };
      g.timer = setTimeout(() => { if (g) { g.held = true; onHold?.(); } }, HOLD_MS);
    });
    el.addEventListener('pointermove', e => {
      if (g && Math.hypot(e.clientX - g.x, e.clientY - g.y) > MOVE_PX) { clearTimeout(g.timer); g = null; }
    });
    el.addEventListener('pointerup', () => {
      if (!g) return;
      clearTimeout(g.timer);
      if (!g.held) onTap?.();
      g = null;
    });
    const drop = () => { if (g) { clearTimeout(g.timer); g = null; } };
    el.addEventListener('pointercancel', drop);
    el.addEventListener('pointerleave', drop);
  }

  // slider: tap = jump to the value, drag sideways = follow the finger.
  // A vertical swipe is left to the browser (pointercancel → discard).
  _bindSlider(row, slider, id) {
    const track = slider.querySelector('.track');
    const pctAt = x => {
      const r = track.getBoundingClientRect();
      return Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * 100);
    };
    slider.addEventListener('pointerdown', e => {
      if (!this._usable(this._st(id))) return;
      e.preventDefault();
      slider.setPointerCapture(e.pointerId);
      this._slide = { id, row, pct: pctAt(e.clientX) };
      row.classList.add('sliding');
      this._paintRow(row, this._st(id), this._slide.pct, this._slide.pct > 0);
    });
    slider.addEventListener('pointermove', e => {
      const s = this._slide;
      if (!s || s.id !== id) return;
      s.pct = pctAt(e.clientX);
      this._paintRow(row, this._st(id), s.pct, s.pct > 0);
    });
    slider.addEventListener('pointerup', () => {
      const s = this._slide;
      if (!s || s.id !== id) return;
      this._slide = null;
      row.classList.remove('sliding');
      this._optimistic[id] = { pct: s.pct, until: Date.now() + 4000 };
      if (s.pct <= 0) this._call(id, 'turn_off');
      else this._call(id, 'turn_on', { brightness_pct: s.pct });
      this._update();
    });
    slider.addEventListener('pointercancel', () => {
      if (this._slide?.id !== id) return;
      this._slide = null;
      row.classList.remove('sliding');
      this._update();
    });
  }

  _call(id, service, data = {}) {
    if (!this._hass) return;
    const domain = id.split('.')[0];
    this._hass.callService(domain, service, { entity_id: id, ...data });
  }

  _all() {
    if (!this._hass) return;
    const c = this._config;
    const ids = c.lights.map(l => l.entity);
    const anyOn = ids.some(id => this._isOn(this._st(id)));
    const scene = anyOn ? c.scene_off : c.scene_on;
    if (scene) this._hass.callService('scene', 'turn_on', { entity_id: scene });
    else this._hass.callService('homeassistant', anyOn ? 'turn_off' : 'turn_on', { entity_id: ids });
  }

  _moreInfo(id) {
    this.dispatchEvent(new CustomEvent('hass-more-info', {
      detail: { entityId: id }, bubbles: true, composed: true,
    }));
  }

  // ── painting ────────────────────────────────────────────────────────────
  _shownPct(id, st) {
    let pct = this._pct(st);
    const o = this._optimistic[id];
    if (o && Date.now() < o.until && pct !== o.pct) pct = o.pct;
    else delete this._optimistic[id];
    return pct;
  }

  _paintRow(row, st, pct, on) {
    const id = row.dataset.id;
    const unavailable = !this._usable(st);
    const dim = row.classList.contains('dim');
    row.classList.toggle('on', on && !unavailable);
    row.classList.toggle('off', !on || unavailable);
    row.classList.toggle('unavailable', unavailable);
    if (dim) row.querySelector('.fill').style.width = `${on && !unavailable ? pct : 0}%`;
    const label = !st ? 'Not found'
      : unavailable ? 'Unavailable'
      : !on ? 'Off'
      : dim ? `${pct}%` : 'On';
    row.querySelector('.state').textContent = label + (this._hints?.[id] || '');
  }

  _update() {
    if (!this._hass || !this.shadowRoot.getElementById('card')) return;
    const c = this._config;
    const rows = [...this.shadowRoot.querySelectorAll('.row')];
    // a light that reported its brightness support only later: rebuild once
    if (!this._slide && rows.some(r => r.classList.contains('dim') !== this._dimmable(this._st(r.dataset.id))
        && this._usable(this._st(r.dataset.id)))) {
      this._render();
      return;
    }
    for (const row of rows) {
      const id = row.dataset.id;
      if (this._slide?.id === id) continue;
      const st = this._st(id);
      const pct = this._shownPct(id, st);
      const o = this._optimistic[id];
      this._paintRow(row, st, pct, o ? o.pct > 0 : this._isOn(st));
    }
    const sts = c.lights.map(l => this._st(l.entity));
    const on = sts.filter(s => this._isOn(s)).length;
    const $ = id => this.shadowRoot.getElementById(id);
    $('count').textContent = on === 0 ? 'All off' : on === sts.length ? 'All on' : `${on} of ${sts.length} on`;
    $('head').classList.toggle('on', on > 0);
    const img = on > 0 ? c.image_on : c.image_off;
    const url = img.startsWith('/') ? img : `/local/assets/${img}`;
    if ($('bg').dataset.img !== url) { $('bg').dataset.img = url; $('bg').style.backgroundImage = `url('${url}')`; }
    $('all').classList.toggle('on', on > 0);
    $('allLabel').textContent = on > 0 ? 'All off' : 'All on';
  }
}

customElements.define('lights-card', LightsCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'lights-card',
  name: 'Lights Card',
  description: 'Every light of a room in one panel: slider for dimmable lights, power button for the rest',
});
