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
  flip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 0 0-14.3-3.9M4 4v3.5h3.5M4 14a8 8 0 0 0 14.3 3.9M20 20v-3.5h-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  timer: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 9.5v4l2.5 1.5M9.5 3h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 16l5-5 4 4 2.5-2.5 5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
};

// Look: a plain field camera. Solid bars around a letterboxed viewfinder, one functional accent
// (signal orange) for the main action, status shown as coloured text, no glass, glow or gradients.
const CSS = `
:host{--gt-accent:#ff6a1a;--gt-accent-ink:#1d0e04;--gt-bg:#0f0f0e;--gt-chrome:#1a1917;--gt-ink:#ecebe6;--gt-soft:#9b978e;--gt-line:#2e2c29;--gt-ok:#6cc47a;--gt-warn:#e3ad3b;--gt-bad:#f2604b;
  --gt-font:Archivo,"Helvetica Neue",Helvetica,Arial,sans-serif;
  display:grid;grid-template-rows:auto minmax(0,1fr) auto;position:relative;min-height:420px;height:100%;background:var(--gt-bg);color:var(--gt-ink);font:15px/1.4 var(--gt-font);overflow:hidden;border-radius:var(--gt-radius,0);contain:content;-webkit-tap-highlight-color:transparent}
*{box-sizing:border-box}
[hidden]{display:none!important}
svg{width:24px;height:24px;display:block}
button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;touch-action:manipulation;padding:0}
button:focus-visible,label:focus-within{outline:2px solid var(--gt-accent);outline-offset:2px}
button:disabled{opacity:.4;cursor:default}
.top{display:flex;align-items:center;gap:4px;height:calc(48px + env(safe-area-inset-top));padding:env(safe-area-inset-top) max(8px,env(safe-area-inset-right)) 0 max(16px,env(safe-area-inset-left));background:var(--gt-chrome);border-bottom:1px solid var(--gt-line)}
.gps{display:flex;align-items:center;gap:8px;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap}
.dot{width:7px;height:7px;background:var(--gt-bad)}
.dot.ok{background:var(--gt-ok)}.dot.warn{background:var(--gt-warn)}
.spacer{flex:1}
.icon{width:44px;height:44px;display:grid;place-items:center;color:var(--gt-ink)}
.timer{display:flex;align-items:center;gap:6px;height:44px;padding:0 10px;font-weight:500;font-variant-numeric:tabular-nums}
.timer svg{width:20px;height:20px}
.timer.on{color:var(--gt-accent)}
.view{position:relative;background:var(--gt-bg);overflow:hidden}
video,.shot{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.shot{object-fit:contain}
video.mirror{transform:scaleX(-1)}
.flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.flash.go{animation:flash .32s ease-out}
@keyframes flash{0%{opacity:.85}100%{opacity:0}}
.count{position:absolute;inset:0;display:grid;place-items:center;font:600 min(38vw,180px)/1 var(--gt-font);color:#fff;font-variant-numeric:tabular-nums;pointer-events:none;background:rgba(0,0,0,.25)}
.busy{position:absolute;left:0;right:0;top:0;height:3px;overflow:hidden;background:rgba(255,255,255,.08)}
.busy::after{content:"";position:absolute;top:0;bottom:0;width:35%;background:var(--gt-accent);animation:slide 1.1s ease-in-out infinite}
@keyframes slide{from{transform:translateX(-100%)}to{transform:translateX(300%)}}
.intro{position:absolute;left:0;right:0;bottom:0;padding:24px max(20px,env(safe-area-inset-left)) 28px}
.intro h2{margin:0 0 10px;font-size:26px;line-height:1.15;font-weight:600;letter-spacing:-.01em;max-width:15em}
.intro p{margin:0;color:var(--gt-soft);max-width:30em}
.panel{background:var(--gt-chrome);border-top:1px solid var(--gt-line);padding:0 max(16px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
.line{min-height:40px;display:flex;align-items:center;padding:8px 0;font-size:14px}
.line:has(.status:not([hidden])) .readout{display:none!important}
.readout{display:flex;gap:16px;width:100%;color:var(--gt-soft);font-variant-numeric:tabular-nums}
.readout[hidden]{display:flex!important;visibility:hidden}
.readout b{font-weight:500;color:var(--gt-ink)}
.readout .t{margin-left:auto}
.status{color:var(--gt-ink)}
.status.bad{color:var(--gt-bad)}
.introbar{padding:6px 0 4px}
.controls{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:6px 0 4px}
.controls .l{justify-self:start}.controls .r{justify-self:end}
.side{width:52px;height:52px;display:grid;place-items:center;border:1px solid var(--gt-line);border-radius:4px;color:var(--gt-ink);cursor:pointer}
.shutter{width:72px;height:72px;border-radius:50%;border:3px solid var(--gt-ink);padding:4px}
.shutter span{display:block;width:100%;height:100%;border-radius:50%;background:var(--gt-ink);transition:transform .1s ease-out,border-radius .15s ease-out,background-color .15s}
.shutter:active span{transform:scale(.92)}
.shutter.counting span{background:var(--gt-bad);border-radius:6px;transform:scale(.5)}
.btn{min-height:48px;padding:0 18px;border-radius:4px;font-weight:600}
.btn.main{width:100%;background:var(--gt-accent);color:var(--gt-accent-ink)}
.actions{display:flex;align-items:center;gap:4px;padding:6px 0 4px}
.actions .btn{padding:0 12px;color:var(--gt-ink);font-weight:500}
.actions .save{margin-left:auto;padding:0 22px;background:var(--gt-accent);color:var(--gt-accent-ink);font-weight:600}
.actions [aria-expanded=true]{color:var(--gt-accent)}
.details{max-height:38vh;overflow:auto;border-bottom:1px solid var(--gt-line);padding:4px 0 12px}
dl{display:grid;grid-template-columns:7em minmax(0,1fr);gap:6px 12px;margin:8px 0 0;font-size:14px}
dt{color:var(--gt-soft)}dd{margin:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
input[type=file]{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
@media (prefers-reduced-motion:reduce){.flash.go,.busy::after{animation:none}.shutter span{transition:none}}
`;

const TEMPLATE = `
<style>${CSS}</style>
<div class="top" id="top" part="top-bar">
  <span class="gps" id="gps" role="status" aria-live="polite"><span class="dot" id="dot"></span><span id="gpsText">Location off</span></span>
  <span class="spacer"></span>
  <button class="timer" id="timer" aria-label="Self-timer" hidden>${ICON.timer}<span id="timerText">Off</span></button>
  <button class="icon" id="settings" aria-label="Settings" hidden>${ICON.gear}</button>
</div>
<div class="view" part="viewport">
  <video id="video" playsinline muted autoplay hidden></video>
  <img class="shot" id="shot" alt="Stamped photo" hidden>
  <div class="flash" id="flash"></div>
  <div class="count" id="count" aria-live="assertive" hidden></div>
  <div class="busy" id="busy" hidden><span id="busyText" hidden></span></div>
  <div class="intro" id="intro" part="intro">
    <h2 id="introTitle">Photos that record where and when they were taken.</h2>
    <p id="introNote">Each picture gets the address, a small map, coordinates and the time printed on it, and the same details saved in the file. Your browser will ask for the camera and your location.</p>
  </div>
</div>
<div class="panel" part="panel">
  <div class="line">
    <div class="readout" id="live" aria-hidden="true" hidden></div>
    <div class="status" id="toast" role="alert" hidden></div>
  </div>
  <div class="details" id="details" hidden><dl id="facts"></dl></div>
  <div class="introbar" id="introBar"><button class="btn main" id="start" part="start-button">Open camera</button></div>
  <div class="controls" id="camBar" hidden>
    <label class="side l" id="pickWrap" aria-label="Stamp a photo from your gallery" title="Stamp a photo from your gallery">${ICON.image}<input type="file" id="pick" accept="image/jpeg,image/*"></label>
    <button class="shutter" id="shoot" aria-label="Take photo" disabled><span></span></button>
    <button class="side r" id="flip" aria-label="Switch camera">${ICON.flip}</button>
  </div>
  <div class="actions" id="resBar" hidden>
    <button class="btn" id="retake">Retake</button>
    <button class="btn" id="infoBtn" aria-expanded="false" aria-controls="details">Details</button>
    <button class="btn" id="share" hidden>Share</button>
    <button class="btn save" id="save" part="download-button">Save</button>
  </div>
</div>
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
    this._busyMsg = false;
    clearTimeout(this._toastT);
    if (!text) { t.hidden = true; return; }
    t.textContent = text; t.className = 'status' + (bad ? ' bad' : ''); t.hidden = false;
    if (ms) this._toastT = setTimeout(() => { t.hidden = true; }, ms);
  }

  _busy(text) {
    this.$('busy').hidden = !text;
    if (text) { this._toast(text, false, 0); this._busyMsg = true; }
    else if (this._busyMsg) this._toast('');
  }

  _showGps() {
    const L = this.location, dot = this.$('dot'), txt = this.$('gpsText'), live = this.$('live');
    if (!L.supported) { dot.className = 'dot'; txt.textContent = 'No location in this browser'; return; }
    if (L.error && L.error.code === 1) { dot.className = 'dot'; txt.textContent = 'Location blocked'; live.hidden = true; return; }
    if (!L.last) { dot.className = 'dot warn'; txt.textContent = L.watchId === null ? 'Location off' : 'Finding GPS…'; live.hidden = true; return; }
    const c = L.last.coords, age = L.age(), acc = Math.round(c.accuracy);
    dot.className = 'dot' + (age < 15 && acc <= 30 ? ' ok' : ' warn');
    txt.textContent = `GPS ±${acc} m` + (age >= 15 ? `, ${Math.round(age)} s old` : '');
    const now = new Date(), p = n => String(n).padStart(2, '0');
    const ns = c.latitude >= 0 ? 'N' : 'S', ew = c.longitude >= 0 ? 'E' : 'W';
    const part = (t, cls) => { const e = document.createElement(cls ? 'span' : 'b'); if (cls) e.className = cls; e.textContent = t; return e; };
    live.replaceChildren(part(`${Math.abs(c.latitude).toFixed(5)}° ${ns}`), part(`${Math.abs(c.longitude).toFixed(5)}° ${ew}`),
      part(`${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`, 't'));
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
    this.$('intro').hidden = true; this.$('introBar').hidden = true; this.$('camBar').hidden = false; this.$('timer').hidden = false;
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
    const fl = this.$('flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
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
    this.$('video').hidden = true; this.$('intro').hidden = true; this.$('introBar').hidden = true; this.$('live').hidden = true;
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
      this._toast(note ? 'Stamped. ' + note : 'Stamped. Tap Save to keep it.', false, note ? 6000 : 3000);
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
    } else { this.$('intro').hidden = false; this.$('introBar').hidden = false; if (this._resume) { this._resume = false; this.start(); } }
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
    catch (e) { if (e && e.name !== 'AbortError') this._toast('Sharing didn\'t work here. Use Save instead.', true); }
  }
}

if (!customElements.get('geo-tagger')) customElements.define('geo-tagger', GeoTaggerElement);
