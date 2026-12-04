// Light dimmer card — built like garage-climate-card.js: the lamp image sits
// on the left and fades out to the right, a vertical slider with tick marks
// runs on the right, brightness shows under the header.
//
//   - type: custom:light-dimmer-card
//     entity: light.game_room
//     name: Lights            # optional, defaults to friendly_name
//     area: Game room         # optional, state line prefix ("Game room | 40 %")
//     image_on: /local/assets/lights-on.jpg    # optional
//     image_off: /local/assets/lights-off.jpg  # optional
//
// Tap the header to toggle, hold it for more-info, drag (or tap) the
// slider to dim. Works from 1×1 (~175px) up to 1×2 (233×472).
// Plain custom element, no dependencies: cheap enough for the wall display.

const HOLD_MS = 500;

class LightDimmerCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._dragging = false;
    this._pending = null;     // brightness % while dragging
    this._optimistic = null;  // { pct, until } after a commit, until HA catches up
  }

  setConfig(config) {
    if (!config.entity) throw new Error('light-dimmer-card: define an entity');
    this._config = {
      image_on: '/local/assets/lights-on.jpg',
      image_off: '/local/assets/lights-off.jpg',
      ...config,
    };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._update();
  }

  getCardSize() { return 4; }

  get _state() { return this._hass?.states[this._config.entity]; }

  _render() {
    const ticks = Array.from({ length: 11 }, (_, i) => 100 - i * 10)
      .map(v => `<div class="tick"><div class="tick-line ${v % 50 === 0 ? 'major' : ''}"></div><span class="tick-val">${v % 50 === 0 ? v : ''}</span></div>`)
      .join('');
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; height: 100%; }
        .card {
          position: relative;
          height: 100%;
          min-height: 160px;
          box-sizing: border-box;
          border-radius: 16px;
          overflow: hidden;
          background: #1e2022;
          font-family: 'Poppins', sans-serif;
          user-select: none;
          -webkit-user-select: none;
          container-type: size;
        }
        /* lamp photo: centred at 30% of the width, full height */
        .bg {
          position: absolute; top: 0; left: 30%; height: 100%; width: auto;
          transform: translateX(-50%);
          pointer-events: none; z-index: 0;
          transition: opacity 0.4s ease;
        }
        /* same fade as the heat pump card: image left, card colour right */
        .shade {
          position: absolute; inset: 0; pointer-events: none; z-index: 1;
          background: linear-gradient(90deg, rgba(30,32,34,0) 0%, rgba(30,32,34,0.35) 45%, rgba(30,32,34,0.92) 72%, rgba(30,32,34,0.98) 100%);
        }
        .top {
          position: absolute; left: 13px; top: 13px; right: 13px; z-index: 2;
        }
        .header { display: flex; gap: 9px; align-items: flex-start; cursor: pointer; }
        .icon-cell {
          background: #141414; border-radius: 16px; padding: 6px;
          width: 36px; height: 36px; box-sizing: content-box;
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .icon {
          width: 26px; height: 26px; background: #ffffff;
          -webkit-mask: url('/local/assets/icons/lightbulb-light.svg') center / contain no-repeat;
          mask: url('/local/assets/icons/lightbulb-light.svg') center / contain no-repeat;
          transition: background 0.3s;
        }
        .on .icon { background: #01E4E9; }
        .text { min-width: 0; padding-top: 2px; }
        .name { color: white; font-size: 18px; font-weight: 500; line-height: 1.3; }
        .state {
          color: #5b5b5c; font-size: 12px; line-height: 1.3;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .value {
          margin: 10px 0 0 4px;
          color: white; font-size: 20px; font-weight: 500; line-height: 1;
          text-shadow: 0 2px 12px rgba(0,0,0,0.7);
        }
        .value .unit { font-size: 10px; opacity: 0.5; vertical-align: super; margin-left: 2px; }
        /* slider: same build as garage-climate-card (10px track, 28px thumb,
           ticks on the right), with a 44px wide hit area */
        .slider {
          position: absolute; left: 66%; top: 50%; transform: translateY(-50%);
          width: 44px; height: min(240px, 62%);
          margin-top: 24px;
          z-index: 3; touch-action: none; cursor: pointer;
        }
        .track {
          position: absolute; left: 50%; top: 0; height: 100%; width: 10px;
          transform: translateX(-50%); border-radius: 5px;
          background: rgba(255,255,255,0.07);
        }
        .fill {
          position: absolute; left: 0; bottom: 0; width: 100%; border-radius: 5px;
          background: linear-gradient(to top, #0E898C, #38f2e9);
          transition: height 0.15s ease;
        }
        .thumb {
          position: absolute; left: 50%; width: 28px; height: 28px; border-radius: 50%;
          transform: translate(-50%, 50%);
          background: #ffffff;
          box-shadow: 0 2px 12px rgba(0,0,0,0.5), 0 0 0 3px rgba(255,255,255,0.15);
          transition: bottom 0.15s ease, transform 0.1s ease, background 0.3s;
        }
        .off .thumb { background: #5b5b5c; }
        .dragging .thumb { transform: translate(-50%, 50%) scale(1.15); transition: transform 0.1s ease; }
        .dragging .fill { transition: none; }
        .ticks {
          position: absolute; right: -16px; top: 0; height: 100%;
          display: flex; flex-direction: column; justify-content: space-between;
          pointer-events: none;
        }
        .tick { display: flex; align-items: center; gap: 3px; height: 0; }
        .tick-line { width: 5px; height: 1px; background: rgba(255,255,255,0.15); }
        .tick-line.major { width: 8px; background: rgba(255,255,255,0.3); }
        .tick-val { font-size: 7px; color: rgba(255,255,255,0.25); min-width: 14px; }
        .unavailable { opacity: 0.5; }
        /* 1×1 tile on a phone: no value line, slider fills the lower part */
        @container (max-height: 220px) {
          .value { display: none; }
          .slider { height: auto; top: 62px; bottom: 12px; transform: none; margin-top: 0; left: 62%; }
          .ticks { display: none; }
        }
      </style>
      <div class="card" id="card">
        <img class="bg" id="bg" alt="">
        <div class="shade"></div>
        <div class="top">
          <div class="header" id="header">
            <div class="icon-cell"><div class="icon"></div></div>
            <div class="text">
              <div class="name" id="name"></div>
              <div class="state" id="state"></div>
            </div>
          </div>
          <div class="value" id="value"></div>
        </div>
        <div class="slider" id="slider">
          <div class="track" id="track">
            <div class="fill" id="fill"></div>
            <div class="thumb" id="thumb"></div>
          </div>
          <div class="ticks">${ticks}</div>
        </div>
      </div>`;
    this._bind();
  }

  _bind() {
    const $ = id => this.shadowRoot.getElementById(id);
    const header = $('header'), slider = $('slider'), track = $('track'), card = $('card');

    // Header: tap = toggle, hold = more-info
    let holdTimer = null, held = false;
    header.addEventListener('pointerdown', () => {
      held = false;
      holdTimer = setTimeout(() => { held = true; this._moreInfo(); }, HOLD_MS);
    });
    const cancelHold = () => clearTimeout(holdTimer);
    header.addEventListener('pointerleave', cancelHold);
    header.addEventListener('pointercancel', cancelHold);
    header.addEventListener('pointerup', () => {
      cancelHold();
      if (!held) this._call('toggle');
    });

    // Slider: drag or tap anywhere on the 44px strip
    const pctAt = e => {
      const r = track.getBoundingClientRect();
      const p = 1 - (e.clientY - r.top) / r.height;
      return Math.round(Math.min(1, Math.max(0, p)) * 100);
    };
    slider.addEventListener('pointerdown', e => {
      e.preventDefault();
      slider.setPointerCapture(e.pointerId);
      this._dragging = true;
      card.classList.add('dragging');
      this._pending = pctAt(e);
      this._paint(this._pending, true);
    });
    slider.addEventListener('pointermove', e => {
      if (!this._dragging) return;
      this._pending = pctAt(e);
      this._paint(this._pending, true);
    });
    const end = () => {
      if (!this._dragging) return;
      this._dragging = false;
      card.classList.remove('dragging');
      const pct = this._pending;
      this._pending = null;
      if (pct === null) return;
      this._optimistic = { pct, until: Date.now() + 4000 };
      if (pct <= 0) this._call('turn_off');
      else this._call('turn_on', { brightness_pct: pct });
    };
    slider.addEventListener('pointerup', end);
    slider.addEventListener('pointercancel', end);
  }

  _call(service, data = {}) {
    if (!this._hass) return;
    this._hass.callService('light', service, { entity_id: this._config.entity, ...data });
  }

  _moreInfo() {
    this.dispatchEvent(new CustomEvent('hass-more-info', {
      detail: { entityId: this._config.entity }, bubbles: true, composed: true,
    }));
  }

  _brightness(st) {
    if (!st || st.state !== 'on') return 0;
    const b = st.attributes.brightness;
    return b == null ? 100 : Math.max(1, Math.round(b / 2.55));
  }

  _update() {
    const st = this._state;
    if (!this.shadowRoot.getElementById('card') || this._dragging) return;
    let pct = this._brightness(st);
    const o = this._optimistic;
    if (o && Date.now() < o.until && pct !== o.pct) pct = o.pct; else this._optimistic = null;
    this._paint(pct, st?.state === 'on' || pct > 0, st);
  }

  _paint(pct, on, st = this._state) {
    const $ = id => this.shadowRoot.getElementById(id);
    const c = this._config;
    const card = $('card');
    const lit = on && pct > 0;
    const unavailable = !st || st.state === 'unavailable';
    card.classList.toggle('on', lit);
    card.classList.toggle('off', !lit);
    card.classList.toggle('unavailable', unavailable);
    const src = lit ? c.image_on : c.image_off;
    const bg = $('bg');
    if (bg.getAttribute('src') !== src) bg.setAttribute('src', src);
    $('name').textContent = c.name || st?.attributes?.friendly_name || 'Lights';
    const label = unavailable ? 'Unavailable' : lit ? `${pct} %` : 'Off';
    $('state').textContent = c.area ? `${c.area} | ${label}` : label;
    $('value').innerHTML = lit ? `${pct}<span class="unit">%</span>` : `Off`;
    $('fill').style.height = `${pct}%`;
    $('thumb').style.bottom = `${pct}%`;
  }
}

customElements.define('light-dimmer-card', LightDimmerCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'light-dimmer-card',
  name: 'Light Dimmer Card',
  description: 'Image tile with a vertical brightness slider',
});
