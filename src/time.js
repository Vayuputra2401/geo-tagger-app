// Date and time helpers for EXIF-style timestamps. Pure functions.

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pad = n => String(n).padStart(2, '0');

/** Parse "YYYY:MM:DD HH:MM[:SS]" into parts, or null. */
export function parseWhen(s) {
  const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(s || '');
  return m ? { y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5], s: +(m[6] || 0) } : null;
}

/** The device's UTC offset ("+05:30") at the given local time parts. */
export function deviceOffset(t) {
  const o = -new Date(t.y, t.mo - 1, t.d, t.h, t.mi).getTimezoneOffset(), sg = o < 0 ? '-' : '+', a = Math.abs(o);
  return sg + pad(Math.floor(a / 60)) + ':' + pad(a % 60);
}

/** A Date as an EXIF local timestamp, "YYYY:MM:DD HH:MM:SS". */
export function exifStamp(dt) {
  return `${dt.getFullYear()}:${pad(dt.getMonth() + 1)}:${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
}

/**
 * Human-readable time for the stamp: "Monday, 21/12/2026 3:04 PM GMT +05:30".
 * opts.hour12 (default true) and opts.dateOrder ('dmy' default, 'mdy' or 'ymd').
 */
export function formatWhen(when, offset, opts = {}) {
  const t = parseWhen(when); if (!t) return '';
  const day = DAYS[new Date(Date.UTC(t.y, t.mo - 1, t.d)).getUTCDay()];
  const order = opts.dateOrder || 'dmy';
  const date = order === 'mdy' ? `${pad(t.mo)}/${pad(t.d)}/${t.y}` : order === 'ymd' ? `${t.y}-${pad(t.mo)}-${pad(t.d)}` : `${pad(t.d)}/${pad(t.mo)}/${t.y}`;
  const clock = opts.hour12 === false ? `${pad(t.h)}:${pad(t.mi)}` : `${t.h % 12 || 12}:${pad(t.mi)} ${t.h < 12 ? 'AM' : 'PM'}`;
  return `${day}, ${date} ${clock} GMT ${offset || deviceOffset(t)}`;
}

/** File name for a stamped photo, "20261221_150405_geotag.jpg". */
export function fileNameFor(when, suffix = 'geotag') {
  const t = parseWhen(when);
  return t ? `${t.y}${pad(t.mo)}${pad(t.d)}_${pad(t.h)}${pad(t.mi)}${pad(t.s)}_${suffix}.jpg` : `${suffix}.jpg`;
}
