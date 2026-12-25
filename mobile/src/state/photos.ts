import type { Facts, Place } from '@/utils/terrastamp';
import { deletePhoto } from '@/utils/files';
import { kv } from '@/utils/kv';
import { createStore } from './store';

/** The same shape as a terrastamp result, so its export functions accept it as it is. */
export type Photo = {
  id: string; takenAt: number; fileName: string; sha256: string;
  facts: Facts; place: Pick<Place, 'desc' | 'source'>;
};

const KEY = 'photo:';

function load(): Photo[] {
  const list: Photo[] = [];
  for (const k of kv.keys()) {
    if (!k.startsWith(KEY)) continue;
    try { list.push(JSON.parse(kv.get(k)!)); } catch { /* skip a damaged record */ }
  }
  return list.sort((a, b) => b.takenAt - a.takenAt);
}

const store = createStore(load());
export const usePhotos = store.use;
export function addPhoto(p: Photo) { kv.set(KEY + p.id, JSON.stringify(p)); store.set([p, ...store.get()]); }
export function removePhoto(p: Photo) {
  deletePhoto(p.fileName);
  kv.remove(KEY + p.id);
  store.set(store.get().filter(x => x.id !== p.id));
}
