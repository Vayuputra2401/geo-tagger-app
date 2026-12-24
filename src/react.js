'use client';
// React wrapper for <geo-tagger>. Needs React 17 or later (peer dependency) and a bundler.
//
//   import { GeoTagger } from 'terrastamp/react';
//   <GeoTagger offline timer={3} caption={[{ text: 'Site 4', style: 'title' }]}
//              onStamped={r => upload(r.blob, r.fileName)} style={{ height: '100vh' }} />
//
// Any attribute of the element can be passed as a prop in camelCase (googleMapsKey, stampFields, ...).
// Object props (caption, places, fences, note, branding, options) are set as element properties.

import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import './element.js';

const EVENTS = {
  onStamped: 'geotag-stamped', onDownload: 'geotag-download', onError: 'geotag-error',
  onSettings: 'geotag-settings', onTimerChange: 'geotag-timerchange', onFence: 'geotag-fence'
};
const PROPS = ['caption', 'places', 'fences', 'note', 'branding', 'options'];
const BOOLS = new Set(['offline', 'noUpload', 'noShare', 'settingsButton', 'noBranding', 'noExif', 'hash']);
const kebab = s => s.replace(/[A-Z]/g, c => '-' + c.toLowerCase());

export const GeoTagger = forwardRef(function GeoTagger(props, ref) {
  const el = useRef(null);
  const handlers = useRef({});
  useImperativeHandle(ref, () => el.current, []);

  // object-valued properties
  const objs = PROPS.map(name => props[name]);
  useEffect(() => {
    PROPS.forEach((name, i) => { if (el.current && objs[i] !== undefined) el.current[name] = objs[i]; });
  }, objs);

  // events: keep the latest handler without re-adding listeners
  Object.keys(EVENTS).forEach(k => { handlers.current[k] = props[k]; });
  useEffect(() => {
    const node = el.current; if (!node) return undefined;
    const subs = Object.entries(EVENTS).map(([k, type]) => {
      const fn = e => { const h = handlers.current[k]; if (h) h(e.detail, e); };
      node.addEventListener(type, fn);
      return () => node.removeEventListener(type, fn);
    });
    return () => subs.forEach(off => off());
  }, []);

  const attrs = { ref: el };
  for (const [k, v] of Object.entries(props)) {
    if (k in EVENTS || PROPS.includes(k) || v === undefined || v === null || v === false) continue;
    if (k === 'className' || k === 'style' || k === 'id') { attrs[k] = v; continue; }
    if (k === 'children') continue;
    attrs[kebab(k)] = BOOLS.has(k) ? '' : String(v);
  }
  return createElement('geo-tagger', attrs);
});

export default GeoTagger;
