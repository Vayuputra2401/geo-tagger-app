import type { CircleFence, CoordFormat } from '@/utils/terrastamp';
import { kv } from '@/utils/kv';
import { createStore } from './store';

export type Settings = {
  title: string; line: string; note: string;
  coordFormat: CoordFormat;
  hour12: boolean;
  dateOrder: 'dmy' | 'mdy' | 'ymd';
  position: 'bottom' | 'top';
  branding: boolean;
  gallery: boolean;
  offline: boolean;
  /** Metres; 0 for no limit. */
  maxAccuracy: number;
  fenceMode: 'record' | 'require';
  fences: Array<CircleFence & { id: string; name: string }>;
};

const DEFAULTS: Settings = {
  title: '', line: '', note: '', coordFormat: 'decimal', hour12: true, dateOrder: 'dmy', position: 'bottom',
  branding: true, gallery: true, offline: false, maxAccuracy: 100, fenceMode: 'record', fences: []
};

function load(): Settings {
  try { return { ...DEFAULTS, ...JSON.parse(kv.get('settings') || '{}') }; } catch { return DEFAULTS; }
}

const store = createStore(load());
export const useSettings = store.use;
export const getSettings = store.get;
export function updateSettings(patch: Partial<Settings>) {
  const next = { ...store.get(), ...patch };
  kv.set('settings', JSON.stringify(next));
  store.set(next);
}
