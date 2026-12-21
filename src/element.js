// <geo-tagger>: a drop-in camera that stamps photos with the device's live GPS position and time.
//
//   <script type="module" src="https://cdn.jsdelivr.net/npm/geo-tagger/src/element.js"></script>
//   <geo-tagger style="height:100dvh"></geo-tagger>
//
// Attributes: google-maps-key, map-type, offline, timer (0|3|10), facing (environment|user),
// no-upload, no-share, settings-button, no-branding, branding-label, branding-footer, file-suffix.
// Properties: caption, places, note, branding, options (any GeoTagger option).
// Events: geotag-stamped, geotag-download, geotag-error, geotag-settings, geotag-timerchange.
// Methods: start(), stop(), capture(), stampFile(file), retake(), download(), share(), restamp().

import { GeoTagger, NoLocationError } from './geotagger.js';
import { Camera } from './camera.js';
import { formatWhen } from './time.js';

const ICON = {
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" fill="currentColor"/><circle cx="12" cy="10" r="2.6" fill="var(--gt-bg)"/></svg>',
  flip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h11l-3-3M20 17H9l3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  timer: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 9v4l2.5 2.5M9 2h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="10" r="2" fill="currentColor"/><path d="M21 16l-5-5-8 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 20h14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M12 3L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6M12 7.5v.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
};

const CSS = `
:host{--gt-accent:#22c55e;--gt-accent-ink:#04210f;--gt-bg:#0b0d10;--gt-ink:#f4f6f8;--gt-soft:#a7afbb;--gt-glass:rgba(16,19,24,.62);--gt-line:rgba(255,255,255,.14);--gt-warn:#f5b041;--gt-bad:#ef4444;--gt-font:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  display:block;position:relative;min-height:420px;height:100%;background:var(--gt-bg);color:var(--gt-ink);font:15px/1.45 var(--gt-font);overflow:hidden;border-radius:var(--gt-radius,0);contain:content;-webkit-tap-highlight-color:transparent}
*{box-sizing:border-box}
[hidden]{display:none!important}
svg{width:24px;height:24px;display:block}
button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;touch-action:manipulation}
button:focus-visible,label:focus-within{outline:3px solid var(--gt-accent);outline-offset:3px}
button:disabled{opacity:.45;cursor:default}
.view{position:absolute;inset:0;background:#000}
video,.shot{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.shot{object-fit:contain;background:#000}
video.mirror{transform:scaleX(-1)}
.bar{position:absolute;left:0;right:0;display:flex;align-items:center;gap:10px;padding:12px max(14px,env(safe-area-inset-right)) 12px max(14px,env(safe-area-inset-left))}
.top{top:0;padding-top:max(12px,env(safe-area-inset-top));background:linear-gradient(rgba(0,0,0,.55),transparent)}
.bottom{bottom:0;padding-bottom:max(18px,env(safe-area-inset-bottom));justify-content:space-between;background:linear-gradient(transparent,rgba(0,0,0,.65))}
.pill{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px 0 12px;border-radius:999px;background:var(--gt-glass);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);font-weight:600;font-size:14px;white-space:nowrap}
.dot{width:9px;height:9px;border-radius:50%;background:var(--gt-bad);box-shadow:0 0 0 3px rgba(239,68,68,.25)}
.dot.ok{background:var(--gt-accent);box-shadow:0 0 0 3px rgba(34,197,94,.25)}
.dot.warn{background:var(--gt-warn);box-shadow:0 0 0 3px rgba(245,176,65,.25)}
.spacer{flex:1}
.round{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:var(--gt-glass);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.round.lg{width:52px;height:52px}
.tbtn{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border-radius:999px;background:var(--gt-glass);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);font-weight:600;font-size:14px}
.tbtn.on{background:var(--gt-accent);color:var(--gt-accent-ink)}
.tbtn svg{width:18px;height:18px}
.shutter{width:78px;height:78px;border-radius:50%;border:4px solid #fff;padding:5px;background:transparent;transition:transform .12s}
.shutter span{display:block;width:100%;height:100%;border-radius:50%;background:#fff;transition:background .2s,transform .12s}
.shutter:active span{transform:scale(.9)}
.shutter.counting span{background:var(--gt-bad);border-radius:10px;transform:scale(.55)}
.live{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(max(18px,env(safe-area-inset-bottom)) + 118px);max-width:calc(100% - 28px);padding:8px 14px;border-radius:12px;background:var(--gt-glass);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);font:500 13px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;text-align:center;color:#e8ecf1}
.count{position:absolute;inset:0;display:grid;place-items:center;font:700 min(42vw,200px)/1 var(--gt-font);color:#fff;text-shadow:0 6px 30px rgba(0,0,0,.6);pointer-events:none}
.busy{position:absolute;inset:0;display:grid;place-items:center;background:rgba(0,0,0,.45)}
.busy div{display:flex;flex-direction:column;align-items:center;gap:14px;font-weight:600}
.spin{width:38px;height:38px;border-radius:50%;border:3px solid rgba(255,255,255,.25);border-top-color:#fff;animation:sp 0.9s linear infinite}
@keyframes sp{to{transform:rotate(360deg)}}
.intro{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;background:radial-gradient(120% 80% at 50% 0%,#17331f 0%,var(--gt-bg) 60%)}
.intro .mark{width:72px;height:72px;margin:0 auto 18px;border-radius:22px;display:grid;place-items:center;background:var(--gt-accent);color:var(--gt-accent-ink);box-shadow:0 12px 40px rgba(34,197,94,.35)}
.intro .mark svg{width:38px;height:38px;--gt-bg:var(--gt-accent)}
.intro h2{margin:0 0 6px;font-size:24px;line-height:1.2}
.intro p{margin:0 auto 22px;color:var(--gt-soft);max-width:330px}
.cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:52px;padding:0 26px;border-radius:14px;background:var(--gt-accent);color:var(--gt-accent-ink);font-weight:700;font-size:16px}
.ghost{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 18px;border-radius:14px;background:var(--gt-glass);font-weight:600}
.fine{margin-top:16px;font-size:13px;color:var(--gt-soft)}
.actions{display:flex;gap:10px;width:100%}
.actions .cta{flex:1}
.toast{position:absolute;left:50%;top:calc(max(12px,env(safe-area-inset-top)) + 54px);transform:translateX(-50%);max-width:calc(100% - 28px);padding:10px 14px;border-radius:12px;background:rgba(20,24,30,.92);border-left:4px solid var(--gt-accent);font-size:14px;box-shadow:0 8px 30px rgba(0,0,0,.4)}
.toast.bad{border-left-color:var(--gt-bad)}
.sheet{position:absolute;left:0;right:0;bottom:0;max-height:70%;overflow:auto;padding:18px max(18px,env(safe-area-inset-right)) max(22px,env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left));background:rgba(14,17,21,.97);border-top:1px solid var(--gt-line);border-radius:20px 20px 0 0}
.sheet h3{margin:0 0 10px;font-size:16px}
dl{display:grid;grid-template-columns:7.5em minmax(0,1fr);gap:6px 12px;margin:0}
dt{color:var(--gt-soft)}dd{margin:0;overflow-wrap:anywhere}
input[type=file]{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
label.round{cursor:pointer}
@media (prefers-reduced-motion:reduce){.spin{animation-duration:2.4s}.shutter span{transition:none}}
`;

const TEMPLATE = `
<style>${CSS}</style>
<div class="view" part="viewport">
  <video id="video" playsinline muted autoplay hidden></video>
  <img class="shot" id="shot" alt="Stamped photo" hidden>
</div>
<div class="intro" id="intro" part="intro">
  <div>
    <div class="mark">${ICON.pin}</div>
    <h2 id="introTitle">Geo-tagged camera</h2>
    <p>Every photo is stamped with your live GPS position, the address, a map and the time it was taken.</p>
    <button class="cta" id="start" part="start-button">Start camera</button>
    <div class="fine" id="introNote">Allow camera and location access when your browser asks.</div>
  </div>
</div>
<div class="count" id="count" aria-live="assertive" hidden></div>
<div class="live" id="live" aria-hidden="true" hidden></div>
<div class="bar top" id="top">
  <span class="pill" id="gps" role="status" aria-live="polite"><span class="dot" id="dot"></span><span id="gpsText">Waiting for location</span></span>
  <span class="spacer"></span>
  <button class="tbtn" id="timer" aria-label="Self-timer" hidden>${ICON.timer}<span id="timerText">Off</span></button>
  <button class="round" id="settings" aria-label="Settings" hidden>${ICON.gear}</button>
</div>
<div class="bar bottom" id="camBar" hidden>
  <label class="round lg" id="pickWrap" aria-label="Stamp a photo from your gallery" title="Stamp a photo from your gallery">${ICON.image}<input type="file" id="pick" accept="image/jpeg,image/*"></label>
  <button class="shutter" id="shoot" aria-label="Take photo" disabled><span></span></button>
  <button class="round lg" id="flip" aria-label="Switch camera">${ICON.flip}</button>
</div>
<div class="bar bottom" id="resBar" hidden>
  <div class="actions">
    <button class="round lg" id="retake" aria-label="Retake">${ICON.back}</button>
    <button class="cta" id="save" part="download-button">${ICON.down}<span>Download</span></button>
    <button class="round lg" id="share" aria-label="Share" hidden>${ICON.share}</button>
    <button class="round lg" id="infoBtn" aria-label="Photo details" aria-expanded="false">${ICON.info}</button>
  </div>
</div>
<div class="sheet" id="details" hidden><h3>Photo details</h3><dl id="facts"></dl></div>
<div class="busy" id="busy" hidden><div><span class="spin"></span><span id="busyText">Working…</span></div></div>
<div class="toast" id="toast" role="alert" hidden></div>
`;

const BOOL = v => v !== null && v !== 'false';

export class GeoTaggerElement extends HTMLElement {
  static get observedAttributes() {
    return ['google-maps-key', 'map-type', 'offline', 'timer', 'facing', 'no-upload', 'no-share', 'settings-button',
      'no-branding', 'branding-label', 'branding-footer', 'file-suffix'];
  }

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.innerHTML = TEMPLATE;
    this.$ = id => this.root.getElementById(id);
    this.tagger = new GeoTagger();
    this.camera = new Camera(this.$('video'));
    this.result = null;
    this.countdown = null;
    this._caption = []; this._places = []; this._note = ''; this._branding = null; this._options = {};
    this.timerSecs = 0;
    this._bind();
  }

  // ---- properties ----
  get caption() { return this._caption; }
  set caption(v) { this._caption = Array.isArray(v) ? v : []; this._sync(); }
  get places() { return this._places; }
  set places(v) { this._places = Array.isArray(v) ? v : []; this._sync(); }
  get note() { return this._note; }
  set note(v) { this._note = v || ''; this._sync(); }
  get branding() { return this._branding; }
  set branding(v) { this._branding = v || null; this._sync(); }
  get options() { return this._options; }
  set options(v) { this._options = v || {}; this._sync(); }
  get location() { return this.tagger.location; }

  attributeChangedCallback(name) {
    if (name === 'timer') this._setTimer(+this.getAttribute('timer') || 0, false);
    this._sync();
  }

  _sync() {
    const a = n => this.getAttribute(n);
    const branding = { ...(this._branding || {}) };
    if (this.hasAttribute('no-branding')) branding.show = false;
    if (a('branding-label') !== null) branding.label = a('branding-label');
    if (a('branding-footer') !== null) branding.footer = a('branding-footer');
    this.tagger.configure({
      googleMapsKey: a('google-maps-key') || '',
      mapType: a('map-type') || 'hybrid',
      offline: BOOL(a('offline')),
      fileSuffix: a('file-suffix') || 'geotag',
      caption: this._caption, places: this._places, note: this._note,
      branding: Object.keys(branding).length ? branding : undefined,
      ...this._options
    });
    this.$('pickWrap').hidden = this.hasAttribute('no-upload');
    this.$('settings').hidden = !this.hasAttribute('settings-button');
  }

  connectedCallback() {
    document.addEventListener('visibilitychange', this._onVis);
    this._sync();
    this._setTimer(+this.getAttribute('timer') || 0, false);
    this.camera.facing = this.getAttribute('facing') === 'user' ? 'user' : 'environment';
    this._tick = setInterval(() => this._showGps(), 1000);
    if (navigator.permissions) {
      navigator.permissions.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted') this.location.start(); }).catch(() => {});
    }
  }

  disconnectedCallback() {
    clearInterval(this._tick); this._cancelCountdown(); this.camera.stop(); this.location.stop();
    document.removeEventListener('visibilitychange', this._onVis);
  }

  // ---- wiring ----
  _bind() {
    const $ = this.$;
    $('start').addEventListener('click', () => this.start());
    $('shoot').addEventListener('click', () => this._pressShutter());
    $('flip').addEventListener('click', () => this._flip());
    $('timer').addEventListener('click', () => this._setTimer([0, 3, 10][([0, 3, 10].indexOf(this.timerSecs) + 1) % 3], true));
    $('settings').addEventListener('click', () => this._emit('geotag-settings'));
    $('retake').addEventListener('click', () => this.retake());
    $('save').addEventListener('click', () => this.download());
    $('share').addEventListener('click', () => this.share());
    $('infoBtn').addEventListener('click', () => {
      const d = $('details'); d.hidden = !d.hidden; $('infoBtn').setAttribute('aria-expanded', String(!d.hidden));
    });
    $('pick').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) this.stampFile(f); });
    this.location.addEventListener('fix', () => { this._showGps(); this._updateShutter(); });
    this.location.addEventListener('error', () => this._showGps());
    this.tagger.addEventListener('progress', e => this._busy(e.detail.step === 'location' ? 'Getting a sharp GPS fix…' : 'Finding the place…'));
    this._onVis = () => {
      if (document.hidden) { this._cancelCountdown(); if (this.camera.active) { this.camera.stop(); this._resume = true; } }
      else if (this._resume && !this.result) { this._resume = false; this.start(); }
    };
  }

  _emit(type, detail, cancelable = false) { return this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true, cancelable })); }

  _toast(text, bad = false, ms = 4200) {
    const t = this.$('toast');
    clearTimeout(this._toastT);
    if (!text) { t.hidden = true; return; }
    t.textContent = text; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false;
    if (ms) this._toastT = setTimeout(() => { t.hidden = true; }, ms);
  }

  _busy(text) { this.$('busyText').textContent = text || ''; this.$('busy').hidden = !text; }

  _showGps() {
    const L = this.location, dot = this.$('dot'), txt = this.$('gpsText'), live = this.$('live');
    if (!L.supported) { dot.className = 'dot'; txt.textContent = 'No location in this browser'; return; }
    if (L.error && L.error.code === 1) { dot.className = 'dot'; txt.textContent = 'Location blocked'; live.hidden = true; return; }
    if (!L.last) { dot.className = 'dot warn'; txt.textContent = L.watchId === null ? 'Location off' : 'Finding GPS…'; live.hidden = true; return; }
    const c = L.last.coords, age = L.age(), acc = Math.round(c.accuracy);
    dot.className = 'dot' + (age < 15 && acc <= 30 ? ' ok' : ' warn');
    txt.textContent = `GPS ±${acc} m` + (age >= 15 ? ` · ${Math.round(age)} s ago` : '');
    const now = new Date(), p = n => String(n).padStart(2, '0');
    const ns = c.latitude >= 0 ? 'N' : 'S', ew = c.longitude >= 0 ? 'E' : 'W';
    live.textContent = `${Math.abs(c.latitude).toFixed(5)}°${ns}  ${Math.abs(c.longitude).toFixed(5)}°${ew}  ·  ${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`;
    live.hidden = !this.camera.active || !!this.result;
  }

  _updateShutter() { if (!this.countdown) this.$('shoot').disabled = !(this.camera.active && this.location.last); }

  _setTimer(secs, user) {
    this.timerSecs = [0, 3, 10].includes(secs) ? secs : 0;
    this.$('timerText').textContent = this.timerSecs ? this.timerSecs + ' s' : 'Off';
    this.$('timer').classList.toggle('on', !!this.timerSecs);
    this.$('shoot').setAttribute('aria-label', this.timerSecs ? `Take photo in ${this.timerSecs} seconds` : 'Take photo');
    if (user) this._emit('geotag-timerchange', { seconds: this.timerSecs });
  }

  _beep(long) {
    try {
      this._audio = this._audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = this._audio.createOscillator(), g = this._audio.createGain();
      o.frequency.value = long ? 1320 : 880; g.gain.value = 0.15;
      o.connect(g); g.connect(this._audio.destination);
      o.start(); o.stop(this._audio.currentTime + (long ? 0.35 : 0.12));
    } catch (e) { /* no audio */ }
  }

  _cancelCountdown() {
    if (!this.countdown) return;
    clearInterval(this.countdown); this.countdown = null;
    this.$('count').hidden = true; this.$('shoot').classList.remove('counting');
    this.$('flip').disabled = false; this.$('timer').disabled = false;
    this._updateShutter();
  }

  _pressShutter() {
    if (this.countdown) { this._cancelCountdown(); return; }
    if (!this.camera.active) return;
    if (!this.timerSecs) { this.capture(); return; }
    let left = this.timerSecs;
    if (this._audio && this._audio.state === 'suspended') this._audio.resume();
    this.$('flip').disabled = true; this.$('timer').disabled = true;
    this.$('shoot').classList.add('counting'); this.$('shoot').setAttribute('aria-label', 'Cancel timer');
    this.$('count').textContent = left; this.$('count').hidden = false; this._beep(false);
    this.countdown = setInterval(() => {
      left -= 1;
      if (left > 0) { this.$('count').textContent = left; this._beep(false); return; }
      this._cancelCountdown(); this._setTimer(this.timerSecs, false); this._beep(true); this.capture();
    }, 1000);
  }

  async _flip() {
    this.$('flip').disabled = true;
    try { await this.camera.flip(); this.$('video').classList.toggle('mirror', this.camera.facing === 'user'); }
    catch (e) { this._toast('That camera didn\'t open.', true); }
    this.$('flip').disabled = false;
  }

  // ---- public API ----

  /** Open the camera and start watching the location. */
  async start() {
    this.location.start();
    try { await this.camera.start(); }
    catch (e) {
      this._toast('The camera didn\'t open. Allow camera access for this site, then try again. (' + (e && e.name || e) + ')', true, 0);
      this._emit('geotag-error', { error: e, stage: 'camera' });
      return false;
    }
    const v = this.$('video');
    v.hidden = false; v.classList.toggle('mirror', this.camera.facing === 'user');
    this.$('intro').hidden = true; this.$('camBar').hidden = false; this.$('timer').hidden = false;
    this._toast('');
    this._updateShutter(); this._showGps();
    return true;
  }

  /** Stop the camera and location watch. */
  stop() { this._cancelCountdown(); this.camera.stop(); this.location.stop(); }

  /** Take a photo now (ignores the timer). Resolves with the result, or null on failure. */
  async capture() {
    if (!this.camera.active) return null;
    this.$('shoot').disabled = true;
    const when = new Date();
    try {
      const bmp = await this.camera.grab();
      const result = await this.tagger.stampFrame(bmp, when);
      this._show(result);
      return result;
    } catch (e) {
      this._busy('');
      this._toast(e && e.code ? 'No GPS fix yet, so the photo wasn\'t stamped. Try again in a moment.' : 'Something went wrong taking the photo. (' + (e && e.message || e) + ')', true);
      this._emit('geotag-error', { error: e, stage: 'capture' });
      return null;
    } finally { this._updateShutter(); }
  }

  /** Stamp a photo file using the GPS and time saved inside it. */
  async stampFile(file) {
    try {
      this._busy('Reading the photo…');
      const result = await this.tagger.stampFile(file);
      this._show(result);
      return result;
    } catch (e) {
      this._busy('');
      this._toast(e instanceof NoLocationError
        ? 'This photo has no location saved in it, so it can\'t be stamped. Turn on location tags in your camera app, or take the photo here.'
        : 'This photo couldn\'t be read. Use a JPEG straight from the camera. (' + (e && e.message || e) + ')', true, 7000);
      this._emit('geotag-error', { error: e, stage: 'file' });
      return null;
    }
  }

  /** Redraw the current result after changing caption, note or branding. */
  async restamp() {
    if (!this.result) return null;
    this._sync();
    const r = await this.tagger.render(this.result);
    this._show(r, true);
    return r;
  }

  _show(result, quiet) {
    this._busy('');
    this.result = result;
    const img = this.$('shot');
    if (this._url) URL.revokeObjectURL(this._url);
    this._url = URL.createObjectURL(result.blob);
    img.src = this._url; img.hidden = false;
    this.$('video').hidden = true; this.$('intro').hidden = true; this.$('live').hidden = true;
    this.$('camBar').hidden = true; this.$('resBar').hidden = false; this.$('timer').hidden = true;
    const file = new File([result.blob], result.fileName, { type: 'image/jpeg' });
    this.$('share').hidden = this.hasAttribute('no-share') || !(navigator.canShare && navigator.canShare({ files: [file] }));
    const f = result.facts, pl = result.place, dl = this.$('facts');
    dl.textContent = '';
    [['Place', pl.desc && pl.desc.line ? pl.desc.line : 'No address found, so only coordinates are shown'],
      ['Address from', pl.source || (this.tagger.options.offline ? 'Nothing (offline mode)' : 'Nothing')],
      ['Coordinates', `${f.lat.toFixed(6)}, ${f.lon.toFixed(6)}`],
      ['Taken', formatWhen(f.when, f.offset, this.tagger.options.time)],
      ['Accuracy', f.acc ? '±' + Math.round(f.acc) + ' m' : 'Not reported'],
      ['Source', f.source]].forEach(([k, v]) => {
      const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; dl.append(a, b);
    });
    if (!quiet) {
      const note = result.mapNote || (!result.map && !this.tagger.options.offline ? 'The map didn\'t load, so a simple map is shown.' : '');
      this._toast(note ? 'Stamped. ' + note : 'Stamped. Download or share it.', false, note ? 6000 : 2600);
    }
    this._emit('geotag-stamped', result);
  }

  /** Go back to the camera. */
  retake() {
    this.result = null; this._toast('');
    this.$('shot').hidden = true; this.$('resBar').hidden = true; this.$('details').hidden = true;
    this.$('infoBtn').setAttribute('aria-expanded', 'false');
    if (this.camera.active) {
      this.$('video').hidden = false; this.$('camBar').hidden = false; this.$('timer').hidden = false; this._showGps();
    } else { this.$('intro').hidden = false; if (this._resume) { this._resume = false; this.start(); } }
  }

  /** Save the stamped photo as a file. */
  download() {
    if (!this.result) return;
    if (!this._emit('geotag-download', this.result, true)) return; // cancelled by a listener
    const a = document.createElement('a'); a.href = URL.createObjectURL(this.result.blob); a.download = this.result.fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    this._toast('Saved as ' + this.result.fileName + (/iPhone|iPad/.test(navigator.userAgent) ? '. On iPhone it goes to Files; use Share to put it in Photos.' : '.'), false, 5000);
  }

  /** Open the system share sheet with the stamped photo. */
  async share() {
    if (!this.result) return;
    try { await navigator.share({ files: [new File([this.result.blob], this.result.fileName, { type: 'image/jpeg' })] }); }
    catch (e) { if (e && e.name !== 'AbortError') this._toast('Sharing didn\'t work here. Use Download instead.', true); }
  }
}

if (!customElements.get('geo-tagger')) customElements.define('geo-tagger', GeoTaggerElement);
