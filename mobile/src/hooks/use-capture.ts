import type { CameraView } from 'expo-camera';
import { randomUUID } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { useState } from 'react';
import { useStamper } from '@/components/stamper';
import type { StampJob } from '@/components/stamper/types';
import { verifyNow } from '@/hooks/use-verified-location';
import { addPhoto, type Photo } from '@/state/photos';
import { getSettings } from '@/state/settings';
import { findAddress } from '@/utils/address';
import { discard, fetchTile, savePhoto, saveToGallery } from '@/utils/files';
import { sha256 } from '@/utils/sha256';
import { checkFences, deviceOffset, exifStamp, formatDistance, gpsFromFix, parseWhen, type Facts } from '@/utils/terrastamp';
import { TILE_CREDIT, tilesFor, toWorld } from '@/utils/tiles';

/** The photo was refused by a rule. The message says why. */
export class RefusedError extends Error {}

const LONGEST = 4000; // px; phones run out of canvas memory above about 16 megapixels
const MAP = 512;

async function mapTiles(lat: number, lon: number): Promise<StampJob['map']> {
  const wanted = tilesFor(toWorld(lat, lon), 17, MAP, MAP);
  const none = { size: MAP, credit: TILE_CREDIT, tiles: [] };
  const all = Promise.all(wanted.map(async t => ({ data: await fetchTile(t.key, t.url), left: t.left, top: t.top })));
  return Promise.race([
    all.then(tiles => ({ ...none, tiles })),
    new Promise<StampJob['map']>(r => setTimeout(() => r(none), 9000))
  ]).catch(() => none);
}

/** Turn the picture upright and shrink very large ones. */
async function prepare(uri: string, width: number, height: number) {
  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > LONGEST) ctx.resize(width >= height ? { width: LONGEST } : { height: LONGEST });
  const out = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.95, base64: true });
  if (process.env.EXPO_OS !== 'web') discard(out.uri);
  return (out.base64 ?? '').replace(/^data:[^,]*,/, '');
}

export function useCapture() {
  const stamp = useStamper();
  const [step, setStep] = useState<string | null>(null);

  async function capture(camera: CameraView): Promise<{ photo: Photo; galleryMissed: boolean }> {
    const s = getSettings(), taken = new Date();
    try {
      setStep('Checking your position…');
      // The position is asked for again together with the picture, so a check made earlier is never enough.
      const [shot, status] = await Promise.all([camera.takePictureAsync({ quality: 1, exif: false }), verifyNow(s.maxAccuracy)]);
      if (!status.ok) { discard(shot.uri); throw new RefusedError(status.message); }
      const { fix } = status;

      const fence = checkFences(s.fences, fix.lat, fix.lon, fix.acc);
      if (s.fenceMode === 'require' && !fence?.inside) {
        discard(shot.uri);
        throw new RefusedError(fence
          ? `You are ${formatDistance(fence.distance)} outside ${fence.name}. Photos are only allowed inside your areas.`
          : 'Photos are only allowed inside your areas, but you have not added one yet.');
      }

      const when = exifStamp(taken);
      const facts: Facts = {
        lat: fix.lat, lon: fix.lon, alt: fix.alt, acc: fix.acc, when, offset: deviceOffset(parseWhen(when)!),
        source: 'Device GPS and clock at the moment of capture', ...(fence ? { fence } : {})
      };
      setStep('Finding the address…');
      const [place, map, picture] = await Promise.all([
        findAddress(fix.lat, fix.lon, fix.acc, s.offline),
        s.offline ? { size: MAP, credit: '', tiles: [] } : mapTiles(fix.lat, fix.lon),
        prepare(shot.uri, shot.width, shot.height)
      ]);
      discard(shot.uri);

      setStep('Adding the stamp…');
      const id = randomUUID(), { title, line, note, coordFormat, hour12, dateOrder, position, branding } = s;
      const base64 = await stamp({
        id, photo: picture, place, map,
        facts: { ...facts, raw: { gps: gpsFromFix(fix.lat, fix.lon, fix.alt, fix.acc, new Date(fix.time)) } },
        options: { title, line, note, coordFormat, hour12, dateOrder, position, branding }
      });
      const fileName = `${when.replace(/:/g, '').replace(' ', '_')}_${id.slice(0, 4)}_terrastamp.jpg`;
      const hash = await sha256(base64);
      const uri = savePhoto(fileName, base64);
      const photo: Photo = { id, takenAt: taken.getTime(), fileName, sha256: hash, facts, place: { desc: place.desc, source: place.source } };
      addPhoto(photo);
      // The photo is already safe in the app, so a gallery problem must not look like a lost photo.
      const saved = !s.gallery || await saveToGallery(uri).catch(() => false);
      return { photo, galleryMissed: !saved };
    } finally { setStep(null); }
  }

  return { capture, step };
}
