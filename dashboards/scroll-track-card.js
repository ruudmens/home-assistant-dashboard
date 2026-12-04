// Horizontal scroll track for the tablet dashboards.
// Wraps any card in a horizontally scrollable strip and adds a very soft
// rubber-band bounce when you drag past the first/last tile.
//
// Usage:
//   - type: custom:scroll-track-card
//     view_layout: { grid-column: 2 / 3, grid-row: 1 / 2 }
//     card: { type: custom:layout-card, ... }

const MAX_PULL = 28;     // px the content may be pulled past the edge
const RESISTANCE = 0.22; // finger travel -> content travel
const RETURN_MS = 700;   // slow, gentle settle
const MAX_FLING = 34;    // px of overshoot when a fling hits the end
const FLING_GAIN = 14;   // overshoot px per (px/ms) of scroll speed

class ScrollTrackCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._hass = null;
    this._child = null;
    this._edgeStart = null;
    this._edge = 0; // -1 = pulling past start, 1 = pulling past end
  }

  setConfig(config) {
    if (!config.card) throw new Error('scroll-track-card needs a card');
    this._config = config;
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; width: 100%; height: 100%; }
        .scroller {
          width: 100%;
          height: 100%;
          overflow-x: auto;
          overflow-y: hidden;
          overscroll-behavior-x: contain;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
        }
        .scroller::-webkit-scrollbar { display: none; }
        .content {
          width: max-content;
          height: 100%;
          will-change: transform;
        }
        .content.settling {
          transition: transform ${RETURN_MS}ms cubic-bezier(0.22, 1, 0.36, 1);
        }
      </style>
      <div class="scroller" id="scroller"><div class="content" id="content"></div></div>
    `;
    this._scroller = this.shadowRoot.getElementById('scroller');
    this._content = this.shadowRoot.getElementById('content');
    this._attachBounce();
    this._buildChild();
  }

  async _buildChild() {
    const helpers = await window.loadCardHelpers();
    const el = await helpers.createCardElement(this._config.card);
    this._child = el;
    if (this._hass) el.hass = this._hass;
    this._content.innerHTML = '';
    this._content.appendChild(el);
  }

  set hass(hass) {
    this._hass = hass;
    if (this._child) this._child.hass = hass;
  }

  getCardSize() {
    return this._child?.getCardSize?.() ?? 1;
  }

  _attachBounce() {
    const s = this._scroller;
    let startX = 0;
    let touching = false;
    let lastLeft = s.scrollLeft, lastT = performance.now(), vel = 0;

    // Momentum fling: when the scroll reaches either end while still moving,
    // let the content slide out a little and settle back softly.
    s.addEventListener('scroll', () => {
      const now = performance.now();
      const dt = now - lastT;
      const max = s.scrollWidth - s.clientWidth;
      if (dt > 0) vel = 0.6 * vel + 0.4 * ((s.scrollLeft - lastLeft) / dt);
      const hitStart = s.scrollLeft <= 0 && lastLeft > 0;
      const hitEnd = s.scrollLeft >= max - 1 && lastLeft < max - 1;
      lastLeft = s.scrollLeft; lastT = now;
      if (touching || (!hitStart && !hitEnd) || Math.abs(vel) < 0.15) return;
      const over = Math.min(MAX_FLING, Math.abs(vel) * FLING_GAIN);
      this._fling(hitStart ? over : -over);
    }, { passive: true });

    s.addEventListener('touchstart', (e) => {
      touching = true;
      this._anim?.cancel();
      startX = e.touches[0].clientX;
      this._edgeStart = null;
      this._edge = 0;
      this._content.classList.remove('settling');
    }, { passive: true });

    s.addEventListener('touchmove', (e) => {
      const x = e.touches[0].clientX;
      const max = s.scrollWidth - s.clientWidth;
      const atStart = s.scrollLeft <= 0;
      const atEnd = s.scrollLeft >= max - 1;
      const dx = x - startX;

      // Which edge are we pushing against?
      let edge = 0;
      if (atStart && dx > 0) edge = -1;
      else if (atEnd && dx < 0) edge = 1;

      if (edge === 0) {
        if (this._edge !== 0) this._release();
        startX = x; // re-anchor so a later edge hit starts from zero
        return;
      }
      if (edge !== this._edge || this._edgeStart === null) {
        this._edge = edge;
        this._edgeStart = x;
      }
      const pull = Math.abs(x - this._edgeStart) * RESISTANCE;
      const eased = MAX_PULL * (1 - Math.exp(-pull / MAX_PULL)); // soft cap
      this._content.style.transform = `translateX(${-edge * eased}px)`;
    }, { passive: true });

    const end = () => { touching = false; this._release(); };
    s.addEventListener('touchend', end, { passive: true });
    s.addEventListener('touchcancel', end, { passive: true });
  }

  _fling(offset) {
    this._anim?.cancel();
    this._anim = this._content.animate([
      { transform: 'translateX(0)', easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' },
      { transform: `translateX(${offset}px)`, offset: 0.22, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      { transform: 'translateX(0)' },
    ], { duration: 1000 });
  }

  _release() {
    this._edge = 0;
    this._edgeStart = null;
    this._content.classList.add('settling');
    this._content.style.transform = 'translateX(0)';
  }
}

customElements.define('scroll-track-card', ScrollTrackCard);

window.customCards = window.customCards || [];
window.customCards.push({
  type: 'scroll-track-card',
  name: 'Scroll Track Card',
  description: 'Horizontally scrolling strip with a soft edge bounce',
});
