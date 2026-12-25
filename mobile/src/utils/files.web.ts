// Browser preview only. The app ships for iOS and Android.
import { kv } from './kv';

export const photoUri = (name: string) => 'data:image/jpeg;base64,' + kv.get('file:' + name);
export function savePhoto(name: string, base64: string) { kv.set('file:' + name, base64); return photoUri(name); }
export function deletePhoto(name: string) { kv.remove('file:' + name); }
export function discard(_uri: string) {}
export async function saveToGallery(_uri: string) { return true; }
function download(name: string, href: string) {
  const a = document.createElement('a'); a.href = href; a.download = name; a.click();
}
export async function share(uri: string, _mimeType: string) { download('photo.jpg', uri); }
export async function shareText(name: string, text: string, mimeType: string) {
  download(name, URL.createObjectURL(new Blob([text], { type: mimeType })));
}
export async function fetchTile(_key: string, url: string): Promise<string> {
  const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
  return btoa(Array.from(buf, b => String.fromCharCode(b)).join(''));
}
