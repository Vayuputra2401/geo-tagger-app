import { Directory, File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { TILE_HEADERS } from './tiles';

const dir = (parent: Directory, name: string) => {
  const d = new Directory(parent, name);
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
};
const photos = () => dir(Paths.document, 'photos');

// Only the file name is stored: the app's folder can move when the app is updated.
export const photoUri = (name: string) => new File(Paths.document, 'photos', name).uri;

export function savePhoto(name: string, base64: string): string {
  const file = new File(photos(), name);
  file.write(base64, { encoding: 'base64' });
  return file.uri;
}

export function deletePhoto(name: string) {
  const file = new File(photos(), name);
  if (file.exists) file.delete();
}

export function discard(uri: string) {
  try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* the system clears its cache itself */ }
}

/** Add a copy to the phone's gallery. Resolves false when the person said no. */
export async function saveToGallery(uri: string): Promise<boolean> {
  const { granted } = await requestPermissionsAsync(true, []);
  if (!granted) return false;
  await Asset.create(uri);
  return true;
}

export const share = (uri: string, mimeType: string) => Sharing.shareAsync(uri, { mimeType });

export async function shareText(name: string, text: string, mimeType: string) {
  const file = new File(dir(Paths.cache, 'exports'), name);
  if (file.exists) file.delete();
  file.write(text);
  await share(file.uri, mimeType);
}

const WEEK = 7 * 24 * 3600 * 1000; // the tile server asks apps to keep tiles for at least this long

/** One map tile as base64 PNG, kept on the phone so that a place is only downloaded once. */
export async function fetchTile(key: string, url: string): Promise<string> {
  const file = new File(dir(Paths.cache, 'tiles'), key.replace(/\//g, '-') + '.png');
  if (!file.exists || Date.now() - (file.modificationTime ?? 0) > WEEK) {
    await File.downloadFileAsync(url, file, { headers: TILE_HEADERS, idempotent: true });
  }
  return file.base64();
}
