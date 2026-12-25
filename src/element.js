// <geo-tagger>: a drop-in camera that stamps photos with the device's live GPS position and time.
//
//   <script type="module" src="https://cdn.jsdelivr.net/npm/terrastamp/src/element.js"></script>
//   <geo-tagger style="height:100dvh"></geo-tagger>
//
// Attributes: google-maps-key, map-type, offline, timer (seconds, 0 to 60), facing (environment|user),
// no-upload, no-share, settings-button, no-branding, branding-label, branding-footer, file-suffix,
// lang, stamp-fields, stamp-position, stamp-scale, date-format, clock, format, quality, no-exif,
// fence-mode (record|require), fence-dwell (seconds), max-accuracy (metres), coord-format, hash.
// CSS variables: --gt-accent, --gt-accent-ink, --gt-bg, --gt-chrome, --gt-ink, --gt-soft, --gt-line,
// --gt-ok, --gt-warn, --gt-bad, --gt-font, --gt-font-display, --gt-title-weight, --gt-radius, and for the stamp drawn on the photo:
// --gt-stamp-panel, --gt-stamp-ink, --gt-stamp-muted, --gt-stamp-badge, --gt-stamp-font.
// Properties: caption, places, fences, note, branding, options (any GeoTagger option).
// Events: geotag-stamped, geotag-download, geotag-error, geotag-settings, geotag-timerchange,
// geotag-fence.
// Methods: start(), stop(), capture(), stampFile(file), retake(), download(), share(), restamp().

import { GeoTagger, NoLocationError, OutsideFenceError, LowAccuracyError } from './geotagger.js';
import { GeofenceMonitor, normalizeFences, checkFences, describeFence } from './geofence.js';
import { formatCoords, bearingDegrees } from './coords.js';
import { distanceMetres } from './geolocation.js';
import { Camera } from './camera.js';
import { formatWhen } from './time.js';

const ICON = {
  flip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10a8 8 0 0 0-14.3-3.9M4 4v3.5h3.5M4 14a8 8 0 0 0 14.3 3.9M20 20v-3.5h-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  timer: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 9.5v4l2.5 1.5M9.5 3h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  gear: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  image: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 16l5-5 4 4 2.5-2.5 5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>'
};

// Look: outlined controls on hard shadows over blue-black, like wayfinding signs. Cobalt is an area or
// the main action, amber is you, and nothing else is coloured. No glass, glow or gradients.
const CSS = `
:host{--gt-accent:#2453dc;--gt-accent-ink:#fff;--gt-bg:#0c0f17;--gt-chrome:#0c0f17;--gt-ink:#eff2f6;--gt-soft:#a2aab8;--gt-line:#333a48;--gt-ok:#6fcf9b;--gt-warn:#f6b72c;--gt-bad:#ff8177;
  --gt-font:Geist,"Helvetica Neue",Helvetica,Arial,sans-serif;--gt-font-display:var(--gt-font);
  display:grid;grid-template-rows:auto minmax(0,1fr) auto;grid-template-columns:minmax(0,1fr);position:relative;min-height:420px;height:100%;background:var(--gt-bg);color:var(--gt-ink);font:15px/1.4 var(--gt-font);overflow:hidden;border-radius:var(--gt-radius,0);contain:content;-webkit-tap-highlight-color:transparent}
*{box-sizing:border-box}
[hidden]{display:none!important}
svg{width:24px;height:24px;display:block}
button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;touch-action:manipulation;padding:0}
button:focus-visible,label:focus-within{outline:3px solid var(--gt-warn);outline-offset:2px}
button:disabled{opacity:.4;cursor:default}
.top{display:flex;align-items:center;gap:4px;height:calc(54px + env(safe-area-inset-top));padding:env(safe-area-inset-top) max(8px,env(safe-area-inset-right)) 0 max(16px,env(safe-area-inset-left));background:var(--gt-chrome);border-bottom:2px solid var(--gt-ink)}
.gps{display:flex;align-items:center;gap:8px;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap}
.dot{width:9px;height:9px;border-radius:50%;background:var(--gt-bad)}
.dot.ok{background:var(--gt-ok)}.dot.warn{background:var(--gt-warn)}
.spacer{flex:1}
.icon{width:44px;height:44px;display:grid;place-items:center;color:var(--gt-ink)}
.timer{display:flex;align-items:center;gap:6px;height:44px;padding:0 10px;font-weight:500;font-variant-numeric:tabular-nums}
.timer svg{width:20px;height:20px}
.timer.on{color:var(--gt-chrome);background:var(--gt-ink);border-radius:8px;height:36px;margin:4px 0}
.view{position:relative;background:var(--gt-bg);overflow:hidden;container-type:size}
video,.shot{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.shot{object-fit:contain}
video.mirror{transform:scaleX(-1)}
.flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.flash.go{animation:flash .32s ease-out}
@keyframes flash{0%{opacity:.85}100%{opacity:0}}
.count{position:absolute;inset:0;display:grid;place-items:center;font:400 min(48vw,220px)/1 var(--gt-font-display);color:#fff;font-variant-numeric:tabular-nums;pointer-events:none;background:rgba(0,0,0,.25)}
.busy{position:absolute;left:0;right:0;top:0;height:3px;overflow:hidden;background:rgba(255,255,255,.08)}
.busy::after{content:"";position:absolute;top:0;bottom:0;width:35%;background:var(--gt-warn);animation:slide 1.1s ease-in-out infinite}
@keyframes slide{from{transform:translateX(-100%)}to{transform:translateX(300%)}}
.intro{position:absolute;left:0;right:0;bottom:0;padding:24px max(20px,env(safe-area-inset-left)) 28px}
.sample{display:flex;overflow:hidden;width:min(calc(100% - 6px),340px);margin:0 0 32px;border:2px solid var(--gt-ink);border-radius:10px;box-shadow:6px 6px 0 var(--gt-accent)}
.sample svg{flex:none;width:104px;align-self:stretch;height:auto}
.sample div{display:grid;align-content:center;gap:1px;padding:12px 14px;font-size:14px;line-height:1.4;color:var(--gt-soft)}
.sample b{font-size:16px;line-height:1.25;font-weight:600;color:var(--gt-ink);padding-bottom:3px}
@container (max-height:430px) and (max-width:799px){.sample{display:none}}
.intro h2{margin:0 0 12px;font:var(--gt-title-weight,600) clamp(30px,9vw,44px)/1.1 var(--gt-font-display);text-wrap:balance;max-width:14em}
.intro p{margin:0;color:var(--gt-soft);max-width:30em}
.panel{min-width:0;background:var(--gt-chrome);border-top:2px solid var(--gt-line);padding:0 max(16px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
.line{min-height:40px;display:flex;align-items:center;padding:8px 0;font-size:14px}
.line:has(.status:not([hidden])) .readout{display:none!important}
.readout{display:flex;gap:16px;width:100%;color:var(--gt-soft);font-variant-numeric:tabular-nums}
.readout[hidden]{display:flex!important;visibility:hidden}
.readout b{font-weight:500;color:var(--gt-ink)}
.readout .t{margin-left:auto}
.fence{display:flex;align-items:center;gap:12px;padding:0 0 12px;font-size:15px;line-height:1.35;font-weight:500;overflow-wrap:anywhere}
.fence.ok{color:var(--gt-ok)}.fence.bad{color:var(--gt-bad)}
.radar{flex:none;width:64px;height:64px;border:2px solid var(--gt-line);border-radius:8px}
.radar circle{vector-effect:non-scaling-stroke}
.radar .area{fill:var(--gt-accent);fill-opacity:.35;stroke:var(--gt-ink);stroke-width:2}
.radar .path{stroke:var(--gt-soft);stroke-width:1.5;stroke-dasharray:2 2}
.radar .you{fill:#f6b72c;stroke:var(--gt-bg);stroke-width:1.5}
.status{color:var(--gt-ink)}
.status.bad{color:var(--gt-bad)}
@container (min-width:800px){
.intro{top:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:1fr auto auto 1fr;column-gap:56px;max-width:1080px;margin:0 auto}
.intro h2{grid-area:2/1}.intro p{grid-area:3/1}
.sample{grid-area:1/2/5/3;align-self:center;width:calc(100% - 6px);max-width:460px;margin:0}
.sample svg{width:150px}.sample div{font-size:16px;padding:20px}.sample b{font-size:20px}
}
.introbar{padding:6px 0 8px}
.controls{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:6px 0 4px}
.controls .l{justify-self:start}.controls .shutter{grid-column:2}.controls .r{grid-column:3;justify-self:end}
.side{width:50px;height:50px;display:grid;place-items:center;border-radius:50%;border:2px solid var(--gt-ink);color:var(--gt-ink);cursor:pointer}
.side:active{background:var(--gt-ink);color:var(--gt-chrome)}
.shutter{width:76px;height:76px;border-radius:50%;background:var(--gt-ink);padding:6px}
.shutter span{display:grid;place-items:center;width:100%;height:100%;border-radius:50%;background:var(--gt-ink);border:3px solid var(--gt-chrome);color:var(--gt-chrome);font:600 19px/1 var(--gt-font);font-variant-numeric:tabular-nums;transition:transform .1s ease-out,border-radius .15s ease-out,background-color .15s}
.shutter.counting span{font-size:0}
.shutter:active span{transform:scale(.92)}
.shutter.counting span{background:var(--gt-bad);border-radius:6px;transform:scale(.5)}
.btn{min-height:48px;padding:0 18px;border-radius:8px;border:2px solid transparent;font-weight:600}
.btn.main,.actions .save{background:var(--gt-accent);color:var(--gt-accent-ink);border-color:var(--gt-ink);box-shadow:4px 4px 0 var(--gt-ink);transition:transform .08s,box-shadow .08s}
.btn.main:active,.actions .save:active{transform:translate(4px,4px);box-shadow:0 0 0 var(--gt-ink)}
.btn.main{display:block;width:calc(100% - 4px);max-width:460px;margin:0 auto}
.actions{display:flex;align-items:center;gap:4px;padding:6px 4px 8px 0}
.actions .btn{padding:0 12px;color:var(--gt-ink);font-weight:500}
.actions .save{margin-left:auto;padding:0 26px;font-weight:600}
.actions [aria-expanded=true]{background:var(--gt-ink);color:var(--gt-chrome)}
.dial{padding:2px 0 10px;border-bottom:1px solid var(--gt-line);margin-bottom:6px}
.dialhead{display:flex;align-items:baseline;gap:10px;padding:4px 0 6px}
.dialhead span{color:var(--gt-soft);font-size:14px}
.dialhead output{font:var(--gt-title-weight,600) 28px/1 var(--gt-font-display);font-variant-numeric:tabular-nums;color:var(--gt-ink)}
.dialhead button{margin-left:auto;min-height:40px;padding:0 4px 0 12px;color:var(--gt-ink);font-weight:600;text-decoration:underline;text-underline-offset:4px}
.ruler{position:relative;height:64px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior-x:contain;touch-action:pan-x;cursor:grab;
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent);mask-image:linear-gradient(90deg,transparent,#000 22%,#000 78%,transparent)}
.ruler::-webkit-scrollbar{display:none}
.ruler:focus-visible{outline:none}
.dial:focus-within .needle{box-shadow:0 0 0 2px var(--gt-chrome),0 0 0 4px var(--gt-ink)}
.track{display:flex;width:max-content;height:100%}
.tick{flex:none;width:14px;height:100%;position:relative;scroll-snap-align:center}
.tick::before{content:"";position:absolute;left:6px;top:4px;width:2px;height:10px;background:var(--gt-soft);border-radius:1px}
.tick.major::before{height:20px;background:var(--gt-ink)}
.tick b{position:absolute;top:30px;left:7px;transform:translateX(-50%);font-weight:500;font-size:13px;color:var(--gt-soft);font-variant-numeric:tabular-nums}
.dialwrap{position:relative}
.needle{position:absolute;left:50%;top:0;width:3px;height:26px;margin-left:-1.5px;background:var(--gt-warn);border-radius:2px;pointer-events:none;z-index:1}
.details{max-height:38vh;overflow:auto;border-bottom:1px solid var(--gt-line);padding:4px 0 12px}
dl{display:grid;grid-template-columns:7em minmax(0,1fr);gap:6px 12px;margin:8px 0 0;font-size:14px}
dt{color:var(--gt-soft)}dd{margin:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
input[type=file]{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
@media (prefers-reduced-motion:reduce){.flash.go,.busy::after{animation:none}.shutter span,.btn{transition:none}}
`;

const TEMPLATE = `
<style>${CSS}</style>
<div class="top" id="top" part="top-bar">
  <span class="gps" id="gps" part="gps" role="status" aria-live="polite"><span class="dot" id="dot"></span><span id="gpsText">Location off</span></span>
  <span class="spacer"></span>
  <button class="timer" id="timer" aria-label="Self-timer" aria-expanded="false" aria-controls="dial" hidden>${ICON.timer}<span id="timerText">Off</span></button>
  <button class="icon" id="settings" aria-label="Settings" hidden>${ICON.gear}</button>
</div>
<div class="view" part="viewport">
  <video id="video" playsinline muted autoplay hidden></video>
  <img class="shot" id="shot" alt="Stamped photo" hidden>
  <div class="flash" id="flash"></div>
  <div class="count" id="count" aria-live="assertive" hidden></div>
  <div class="busy" id="busy" hidden><span id="busyText" hidden></span></div>
  <div class="intro" id="intro" part="intro">
    <div class="sample" aria-hidden="true">
      <svg viewBox="0 0 96 96" preserveAspectRatio="xMidYMid slice"><path fill="#dfe4ea" d="M0 0h96v96H0z"/><path fill="#a9cfe0" d="M0 68c26-14 44 10 96-8v36H0z"/><path fill="#c7dfbd" d="M56 8h30v26H56z"/><path stroke="#fff" stroke-width="7" d="M0 46h96M34 0v96"/><path stroke="#fff" stroke-width="3" d="M70 46v50M0 18h34"/><circle cx="48" cy="48" r="29" fill="#2453dc" fill-opacity=".2" stroke="#2453dc" stroke-width="3"/><path fill="#2453dc" stroke="#fff" stroke-width="3" d="M48 57s12-11 12-21a12 12 0 1 0-24 0c0 10 12 21 12 21z"/><circle cx="48" cy="36" r="4.5" fill="#fff"/></svg>
      <div><b>Mumbai, Maharashtra, India</b><span>Apollo Bandar, Colaba 400001</span><span>18.92198°, 72.83465°</span><span>Inside Gateway site</span></div>
    </div>
    <h2 id="introTitle">Photos that show where they were taken</h2>
    <p id="introNote">The address, a small map, the coordinates and the time are printed on each picture and saved in the file. Your browser will ask for the camera and your location.</p>
  </div>
</div>
<div class="panel" part="panel">
  <div class="line">
    <div class="readout" id="live" aria-hidden="true" hidden></div>
    <div class="status" id="toast" part="status" role="alert" hidden></div>
  </div>
  <div class="fence" id="fence" part="fence" role="status" hidden><svg class="radar" id="radar" viewBox="0 0 52 52" aria-hidden="true"></svg><span id="fenceText"></span></div>
  <div class="dial" id="dial" part="timer-dial" hidden>
    <div class="dialhead"><span>Self-timer</span><output id="dialVal">Off</output><button id="dialDone">Done</button></div>
    <div class="dialwrap"><div class="needle"></div>
      <div class="ruler" id="ruler" role="slider" tabindex="0" aria-label="Self-timer in seconds" aria-valuemin="0" aria-valuemax="60" aria-valuenow="0"><div class="track" id="track"></div></div>
    </div>
  </div>
  <div class="details" id="details" part="details" hidden><dl id="facts"></dl></div>
  <div class="introbar" id="introBar"><button class="btn main" id="start" part="start-button">Open camera</button></div>
  <div class="controls" id="camBar" hidden>
    <label class="side l" id="pickWrap" aria-label="Stamp a photo from your gallery" title="Stamp a photo from your gallery">${ICON.image}<input type="file" id="pick" accept="image/jpeg,image/*"></label>
    <button class="shutter" id="shoot" part="shutter" aria-label="Take photo" disabled><span id="shootNum"></span></button>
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
const MAX_TIMER = 60, TICK = 14;

// On a server (Next.js, Nuxt) there is no HTMLElement. Importing must still work there; the camera
// itself starts in the browser.
const Base = globalThis.HTMLElement || class {};

export class GeoTaggerElement extends Base {
  static get observedAttributes() {
    return ['google-maps-key', 'map-type', 'offline', 'timer', 'facing', 'no-upload', 'no-share', 'settings-button',
      'no-branding', 'branding-label', 'branding-footer', 'file-suffix', 'lang', 'stamp-fields', 'stamp-position',
      'stamp-scale', 'date-format', 'clock', 'format', 'quality', 'no-exif',
      'fence-mode', 'fence-dwell', 'max-accuracy', 'coord-format', 'hash'];
  }

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
    this.root.innerHTML = TEMPLATE;
    this.$ = id => this.root.getElementById(id);
    this.tagger = new GeoTagger();
    this.monitor = new GeofenceMonitor(this.tagger.location);
    this.camera = new Camera(this.$('video'));
    this.result = null;
    this.countdown = null;
    this._caption = []; this._places = []; this._fences = []; this._note = ''; this._branding = null; this._options = {};
    this.timerSecs = 0;
    this._bind();
  }

  // ---- properties ----
  get caption() { return this._caption; }
  set caption(v) { this._caption = Array.isArray(v) ? v : []; this._sync(); }
  get places() { return this._places; }
  set places(v) { this._places = Array.isArray(v) ? v : []; this._sync(); }
  get fences() { return this._fences; }
  set fences(v) { this._fences = normalizeFences(v); this._sync(); }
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
    const css = this._stampTheme();
    if (css.badge && !branding.color) branding.color = css.badge;
    const fields = (a('stamp-fields') || '').split(/[\s,]+/).filter(Boolean);
    const time = {};
    if (a('date-format')) time.dateOrder = a('date-format');
    if (a('clock') === '24') time.hour12 = false;
    const style = { ...css.style };
    if (a('stamp-position') === 'top') style.position = 'top';
    if (a('stamp-scale')) style.scale = parseFloat(a('stamp-scale'));
    const coords = (a('coord-format') || '').split(/[\s,]+/).filter(Boolean);
    const q = parseFloat(a('quality'));
    this.tagger.configure({
      language: a('lang') || 'en',
      fields: fields.length ? fields : null,
      time: Object.keys(time).length ? time : undefined,
      stampStyle: Object.keys(style).length ? style : undefined,
      font: css.font || undefined,
      format: a('format') || 'jpeg',
      quality: isFinite(q) ? q : 0.92,
      exif: !this.hasAttribute('no-exif'),
      coordFormat: coords.length ? coords : 'decimal',
      fences: this._fences,
      fenceMode: a('fence-mode') === 'require' ? 'require' : 'record',
      maxAccuracy: parseFloat(a('max-accuracy')) || 0,
      hash: BOOL(a('hash')),
      googleMapsKey: a('google-maps-key') || '',
      mapType: a('map-type') || 'hybrid',
      offline: BOOL(a('offline')),
      fileSuffix: a('file-suffix') || 'geotag',
      caption: this._caption, places: this._places, note: this._note,
      branding: Object.keys(branding).length ? branding : undefined,
      ...this._options
    });
    this.monitor.dwellMs = (parseFloat(a('fence-dwell')) || 0) * 1000;
    this.monitor.setFences(this.tagger.options.fences);
    this._showFence();
    this.$('pickWrap').hidden = this.hasAttribute('no-upload');
    this.$('settings').hidden = !this.hasAttribute('settings-button');
  }

  /** Stamp colours and font from CSS variables on the element, so a page can theme the stamp with CSS. */
  _stampTheme() {
    if (!this.isConnected) return { style: {} };
    const cs = getComputedStyle(this), v = n => cs.getPropertyValue(n).trim();
    const style = {};
    if (v('--gt-stamp-panel')) style.panel = v('--gt-stamp-panel');
    if (v('--gt-stamp-ink')) style.ink = v('--gt-stamp-ink');
    if (v('--gt-stamp-muted')) style.muted = v('--gt-stamp-muted');
    return { style, badge: v('--gt-stamp-badge'), font: v('--gt-stamp-font') };
  }

  connectedCallback() {
    document.addEventListener('visibilitychange', this._onVis);
    this._sync();
    this._setTimer(+this.getAttribute('timer') || 0, false);
    this.camera.facing = this.getAttribute('facing') === 'user' ? 'user' : 'environment';
    this._tick = setInterval(() => this._showGps(), 1000);
    if (navigator.permissions) {
      navigator.permissions.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted' && this.isConnected) this._locate(); }).catch(() => {});
    }
  }

  disconnectedCallback() {
    clearInterval(this._tick); this._cancelCountdown(); this.camera.stop(); this.monitor.stop(); this.location.stop();
    document.removeEventListener('visibilitychange', this._onVis);
  }

  // ---- wiring ----
  _bind() {
    const $ = this.$;
    $('start').addEventListener('click', () => this.start());
    $('shoot').addEventListener('click', () => this._pressShutter());
    $('flip').addEventListener('click', () => this._flip());
    $('timer').addEventListener('click', () => this._toggleDial());
    $('dialDone').addEventListener('click', () => this._toggleDial(false));
    this._buildDial();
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
    ['enter', 'exit', 'dwell'].forEach(t => this.monitor.addEventListener(t, e => this._emit('geotag-fence', e.detail)));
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
    this._showFence();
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

  _showFence() {
    const el = this.$('fence'), p = this.location.last, o = this.tagger.options;
    const show = o.fences && o.fences.length && p && this.camera.active && !this.result;
    el.hidden = !show;
    if (!show) return;
    const k = checkFences(o.fences, p.coords.latitude, p.coords.longitude, p.coords.accuracy);
    const allowed = k.inside || k.distance <= o.fenceTolerance;
    const text = describeFence(k) + (o.fenceMode === 'require' && !allowed ? '. Move inside to take a photo.' : '');
    el.className = 'fence ' + (allowed ? 'ok' : o.fenceMode === 'require' ? 'bad' : 'warn');
    const label = this.$('fenceText');
    if (label.textContent !== text) label.textContent = text; // unchanged text isn't read out again
    this._drawRadar(k, p.coords);
  }

  // A small plan of the fence and where you are from it, north at the top. The fence keeps its size;
  // further away than about twice its radius, you are drawn at the rim.
  _drawRadar(k, c) {
    const svg = this.$('radar'), f = normalizeFences(this.tagger.options.fences).find(x => x.id === k.id && x.name === k.name);
    const round = f && f.radius > 0 && isFinite(f.lat);
    svg.toggleAttribute('hidden', !round);
    if (!round) return;
    const far = distanceMetres(f.lat, f.lon, c.latitude, c.longitude) / f.radius, a = bearingDegrees(f.lat, f.lon, c.latitude, c.longitude) * Math.PI / 180;
    const r = 11, d = Math.min(21, far * r), x = 26 + Math.sin(a) * d, y = 26 - Math.cos(a) * d;
    svg.innerHTML = `<circle class="area" cx="26" cy="26" r="${r}"/>${d > r ? `<path class="path" d="M26 26L${x.toFixed(1)} ${y.toFixed(1)}"/>` : ''}<circle class="you" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5"/>`;
  }

  _updateShutter() { if (!this.countdown) this.$('shoot').disabled = !(this.camera.active && this.location.last); }

  _setTimer(secs, user) {
    const v = Math.round(+secs);
    this.timerSecs = isFinite(v) ? Math.min(MAX_TIMER, Math.max(0, v)) : 0;
    const t = this.timerSecs, label = t ? t + ' s' : 'Off';
    this.$('timerText').textContent = label;
    this.$('timer').classList.toggle('on', !!t);
    this.$('dialVal').textContent = label; this.$('dialVal').classList.toggle('on', !!t);
    this.$('ruler').setAttribute('aria-valuenow', String(t)); this.$('ruler').setAttribute('aria-valuetext', t ? `${t} seconds` : 'Off');
    if (!this.countdown) this.$('shootNum').textContent = t ? String(t) : '';
    this.$('shoot').classList.toggle('timed', !!t);
    this.$('shoot').setAttribute('aria-label', t ? `Take photo in ${t} seconds` : 'Take photo');
    if (user) this._emit('geotag-timerchange', { seconds: t });
  }

  // ---- self-timer dial: a horizontal ruler that snaps to whole seconds ----
  _buildDial() {
    const track = this.$('track'), ruler = this.$('ruler');
    for (let i = 0; i <= MAX_TIMER; i++) {
      const t = document.createElement('span');
      t.className = 'tick' + (i % 5 === 0 ? ' major' : '');
      if (i % 5 === 0) { const b = document.createElement('b'); b.textContent = i ? String(i) : 'Off'; t.appendChild(b); }
      t.addEventListener('click', () => this._dialTo(i, true));
      track.appendChild(t);
    }
    ruler.addEventListener('scroll', () => {
      if (this._dialSetting) return;
      const v = Math.round(ruler.scrollLeft / TICK);
      if (v !== this.timerSecs) {
        this._setTimer(v, true);
        if (navigator.vibrate) try { navigator.vibrate(4); } catch (e) { /* not allowed */ }
      }
    }, { passive: true });
    ruler.addEventListener('keydown', e => {
      const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[e.key];
      if (step) { e.preventDefault(); this._dialTo(this.timerSecs + step, true); }
      else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); this._dialTo(e.key === 'Home' ? 0 : MAX_TIMER, true); }
      else if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); this._toggleDial(false); }
    });
  }

  _dialTo(v, smooth) {
    const ruler = this.$('ruler');
    v = Math.min(MAX_TIMER, Math.max(0, v));
    this._setTimer(v, true);
    this._dialSetting = true;
    ruler.scrollTo({ left: v * TICK, behavior: smooth ? 'smooth' : 'instant' });
    clearTimeout(this._dialT); this._dialT = setTimeout(() => { this._dialSetting = false; }, smooth ? 400 : 50);
  }

  _toggleDial(open = this.$('dial').hidden) {
    const d = this.$('dial');
    d.hidden = !open; this.$('timer').setAttribute('aria-expanded', String(open));
    if (open) {
      const ruler = this.$('ruler'), pad = Math.max(0, ruler.clientWidth / 2 - TICK / 2);
      this.$('track').style.padding = `0 ${pad}px`;
      this._dialTo(this.timerSecs, false);
      ruler.focus({ preventScroll: true });
    }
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
    if (!this.$('dial').hidden) this._toggleDial(false);
    if (this.countdown) { this._cancelCountdown(); return; }
    if (!this.camera.active) return;
    if (!this.timerSecs) { this.capture(); return; }
    let left = this.timerSecs;
    if (this._audio && this._audio.state === 'suspended') this._audio.resume();
    this.$('flip').disabled = true; this.$('timer').disabled = true;
    this.$('shoot').classList.add('counting'); this.$('shoot').setAttribute('aria-label', 'Cancel timer');
    this.$('count').textContent = left; this.$('count').hidden = false; this._beep(false);
    this.location.refresh(); // so a new fix can arrive before the countdown ends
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

  // Watch the location, and the fences with it.
  _locate() { this.location.start(); this.monitor.start(); }

  // ---- public API ----

  /** Open the camera and start watching the location. */
  async start() {
    this._locate();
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
  stop() { this._cancelCountdown(); this.camera.stop(); this.monitor.stop(); this.location.stop(); this._showFence(); }

  /** Take a photo now (ignores the timer). Resolves with the result, or null on failure. */
  async capture() {
    if (!this.camera.active) return null;
    this.$('shoot').disabled = true;
    const when = new Date();
    this._sync();
    const fl = this.$('flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
    try {
      const bmp = await this.camera.grab();
      const result = await this.tagger.stampFrame(bmp, when);
      this._show(result);
      return result;
    } catch (e) {
      this._busy('');
      const refused = e instanceof OutsideFenceError || e instanceof LowAccuracyError;
      this._toast(refused ? e.message + ' The photo wasn\'t stamped.' : e && e.code ? 'No GPS fix yet, so the photo wasn\'t stamped. Try again in a moment.' : 'Something went wrong taking the photo. (' + (e && e.message || e) + ')', true);
      this._emit('geotag-error', { error: e, stage: 'capture' });
      return null;
    } finally { this._updateShutter(); }
  }

  /** Stamp a photo file using the GPS and time saved inside it. */
  async stampFile(file) {
    try {
      this._sync();
      this._busy('Reading the photo…');
      const result = await this.tagger.stampFile(file);
      this._show(result);
      return result;
    } catch (e) {
      this._busy('');
      this._toast(e instanceof NoLocationError
        ? 'This photo has no location saved in it, so it can\'t be stamped. Turn on location tags in your camera app, or take the photo here.'
        : e instanceof OutsideFenceError || e instanceof LowAccuracyError ? e.message + ' The photo wasn\'t stamped.'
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
    this.result = result; this._showFence();
    const img = this.$('shot');
    if (this._url) URL.revokeObjectURL(this._url);
    this._url = URL.createObjectURL(result.blob);
    img.src = this._url; img.hidden = false;
    this.$('video').hidden = true; this.$('intro').hidden = true; this.$('introBar').hidden = true; this.$('live').hidden = true;
    this.$('camBar').hidden = true; this.$('resBar').hidden = false; this.$('timer').hidden = true; this.$('dial').hidden = true;
    const file = new File([result.blob], result.fileName, { type: 'image/jpeg' });
    this.$('share').hidden = this.hasAttribute('no-share') || !(navigator.canShare && navigator.canShare({ files: [file] }));
    const f = result.facts, pl = result.place, dl = this.$('facts');
    dl.textContent = '';
    [['Place', pl.desc && pl.desc.line ? pl.desc.line : 'No address found, so only coordinates are shown'],
      ['Address from', pl.source || (this.tagger.options.offline ? 'Nothing (offline mode)' : 'Nothing')],
      ['Coordinates', `${f.lat.toFixed(6)}, ${f.lon.toFixed(6)}`],
      ...[].concat(this.tagger.options.coordFormat || []).filter(k => k === 'dms' || k === 'plus').map(k => ['', formatCoords(f.lat, f.lon, k)]),
      ['Taken', formatWhen(f.when, f.offset, this.tagger.options.time)],
      ['Accuracy', f.acc ? '±' + Math.round(f.acc) + ' m' : 'Not reported'],
      ...(f.fence ? [['Fence', describeFence(f.fence)]] : []),
      ['Source', f.source],
      ...(result.sha256 ? [['SHA-256', result.sha256]] : [])].forEach(([k, v]) => {
      const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; dl.append(a, b);
    });
    if (!quiet) {
      const note = result.mapNote || (!result.map && !this.tagger.options.offline ? 'The map didn\'t load, so a simple map is shown.' : '');
      const where = result.place && result.place.desc && result.place.desc.title ? ` at ${result.place.desc.title}` : '';
      this._toast(note ? 'Stamped. ' + note : `Stamped${where}. Tap Save to keep it.`, false, note ? 6000 : 3500);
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

if (globalThis.customElements && !customElements.get('geo-tagger')) customElements.define('geo-tagger', GeoTaggerElement);
