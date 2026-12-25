'use dom';
// Runs terrastamp's own stamp drawing in a small hidden web view, because it needs a browser canvas.
// It gets everything as data and never uses the network, the camera or the location itself.

import { useEffect } from 'react';
import { encodeImage, renderStamp } from 'terrastamp';
import type { StampJob, StampOutput } from './types';

type Props = {
  job: StampJob | null;
  onDone: (id: string, out: StampOutput) => Promise<void>;
  onReady: () => Promise<void>;
  dom?: import('expo/dom').DOMProps;
};

async function picture(type: string, base64: string) {
  const im = new Image();
  im.src = `data:${type};base64,${base64}`;
  await im.decode();
  return im;
}

async function drawMap({ size, credit, tiles }: StampJob['map']) {
  if (!tiles.length) return null;
  const c = document.createElement('canvas'); c.width = size; c.height = size;
  const g = c.getContext('2d')!;
  for (const t of tiles) g.drawImage(await picture('image/png', t.data), t.left, t.top);
  return Object.assign(c, { source: 'tiles', attribution: credit, drawsPin: false });
}

async function stamp({ photo, facts, place, map, options: o }: StampJob): Promise<StampOutput> {
  const [bitmap, tiles] = await Promise.all([picture('image/jpeg', photo), drawMap(map).catch(() => null)]);
  const canvas = renderStamp(bitmap, facts, place, tiles, {
    caption: [{ text: o.title, style: 'title' }, { text: o.line, style: 'body' }],
    note: o.note, coordFormat: o.coordFormat, time: { hour12: o.hour12, dateOrder: o.dateOrder }, style: { position: o.position },
    branding: { show: o.branding, label: 'Terrastamp', footer: 'Captured with Terrastamp', color: '#2453dc' }
  });
  const { blob } = await encodeImage(canvas, facts, place, { quality: 0.92, software: 'Terrastamp' });
  const url = await new Promise<string>((res, rej) => {
    const r = new FileReader(); r.onload = () => res(r.result as string); r.onerror = () => rej(r.error); r.readAsDataURL(blob);
  });
  return { base64: url.slice(url.indexOf(',') + 1) };
}

export default function StamperDom({ job, onDone, onReady }: Props) {
  const id = job?.id;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { onReady(); }, []);
  useEffect(() => {
    if (!job) return;
    stamp(job).catch(e => ({ error: String(e?.message || e) })).then(out => onDone(job.id, out));
    // Once per job: the props are new objects every time they cross the bridge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return null;
}
