import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Map, type Cam } from '@/components/map';
import { Body, Box, Button, Choice, Empty, Heading, PressRow, Rows, Sheet } from '@/components/ui';
import { usePhotos, type Photo } from '@/state/photos';
import { useSettings } from '@/state/settings';
import { hardShadow, TAB_BAR, useTheme } from '@/theme';
import { say } from '@/utils/dialogs';
import { photoUri, shareText } from '@/utils/files';
import { toCSV, toGeoJSON, toGPX, toKML } from '@/utils/terrastamp';
import { fit, toWorld } from '@/utils/tiles';

type Exportable = Parameters<typeof toCSV>[0];
const FORMATS = [
  ['Spreadsheet', 'csv', 'text/csv', (p: Exportable) => toCSV(p)],
  ['Google Earth', 'kml', 'application/vnd.google-earth.kml+xml', (p: Exportable) => toKML(p)],
  ['GPS software', 'gpx', 'application/gpx+xml', (p: Exportable) => toGPX(p)],
  ['Mapping software', 'geojson', 'application/geo+json', (p: Exportable) => JSON.stringify(toGeoJSON(p), null, 2)]
] as const;

type Row = { key: string; day: string } | { key: string; pair: Photo[] };

/** Two photos to a row, under the day they were taken. */
function byDay(photos: Photo[]): Row[] {
  const rows: Row[] = [];
  let day = '';
  for (const p of photos) {
    const d = new Date(p.takenAt).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    if (d !== day) { day = d; rows.push({ key: 'day ' + p.id, day: d }); }
    const last = rows[rows.length - 1];
    if ('pair' in last && last.pair.length < 2) last.pair.push(p); else rows.push({ key: p.id, pair: [p] });
  }
  return rows;
}
const open = (p: Photo) => router.push(`/photo/${p.id}`);

export function PhotosScreen() {
  const t = useTheme(), photos = usePhotos(), { offline } = useSettings();
  const [shown, setShown] = useState<'grid' | 'map'>('grid');
  const [exporting, setExporting] = useState(false);
  const rows = useMemo(() => byDay(photos), [photos]);

  if (!photos.length) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Empty title="No photos yet" text="Every photo you take is kept here with its position and time, ready to share or export.">
          <Button kind="main" label="Open the camera" onPress={() => router.navigate('/')} />
        </Empty>
      </View>
    );
  }

  async function send([, ext, type, make]: (typeof FORMATS)[number]) {
    setExporting(false);
    try { await shareText(`terrastamp-photos.${ext}`, make(photos as unknown as Exportable), type); }
    catch (e) { say('The export did not work', e instanceof Error ? e.message : String(e)); }
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 }}>
        <View style={{ flex: 1, justifyContent: 'center' }}><Choice label="Show photos as" value={shown} onChange={setShown} options={[['grid', 'Photos'], ['map', 'Map']]} /></View>
        <Button label="Export" onPress={() => setExporting(true)} />
      </View>
      {shown === 'map' ? <PhotoMap photos={photos} offline={offline} /> : (
        <FlatList data={rows} keyExtractor={r => r.key} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40, gap: 14 }}
          renderItem={({ item }) => 'day' in item
            ? <Body medium size={18} accessibilityRole="header" style={{ paddingTop: 8 }}>{item.day}</Body>
            : <View style={{ flexDirection: 'row', gap: 12 }}>{item.pair.map(p => <Tile key={p.id} photo={p} />)}{item.pair.length < 2 ? <View style={{ flex: 1 }} /> : null}</View>} />
      )}
      <Sheet title="Export positions and times" open={exporting} onClose={() => setExporting(false)}>
        <Box><Rows>{FORMATS.map(f => <PressRow key={f[1]} label={f[0]} note={`A .${f[1]} file`} onPress={() => send(f)} />)}</Rows></Box>
      </Sheet>
    </View>
  );
}

function Tile({ photo: p }: { photo: Photo }) {
  const { hour12 } = useSettings(), { fence } = p.facts;
  const time = new Date(p.takenAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12 });
  return (
    <Pressable accessibilityRole="button" onPress={() => open(p)} style={({ pressed }) => ({ flex: 1, gap: 6, opacity: pressed ? 0.7 : 1 })}>
      <Box shadow={4}><Image source={{ uri: photoUri(p.fileName) }} style={{ width: '100%', aspectRatio: 1 }} contentFit="cover" recyclingKey={p.id} /></Box>
      <View>
        <Heading accessibilityRole="text" size={20} numberOfLines={2}>{p.place.desc?.title || 'No address found'}</Heading>
        <Body muted size={14} numberOfLines={1}>{time}{fence ? `, ${fence.inside ? 'inside' : 'outside'} ${fence.name}` : ''}</Body>
      </View>
    </Pressable>
  );
}

/** Each photo as a small picture where it was taken. */
function PhotoMap({ photos, offline }: { photos: Photo[]; offline: boolean }) {
  const t = useTheme(), [moved, setMoved] = useState<Cam | null>(null);
  const points = photos.map(p => ({ photo: p, at: toWorld(p.facts.lat, p.facts.lon) }));
  return (
    <View style={{ flex: 1, borderTopWidth: 2, borderColor: t.edge, paddingBottom: TAB_BAR ? TAB_BAR + 30 : 0 }}>
      <Map cam={moved ?? ((w, h) => fit(points.map(p => p.at), w, h, 60))} onCam={setMoved} offline={offline}>
        {v => [...points].reverse().map(({ photo, at }) => {
          const { left, top } = v.at(at);
          if (left < -30 || top < -30 || left > v.size.width + 30 || top > v.size.height + 60) return null;
          return (
            <Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={`Photo at ${photo.place.desc?.title || 'this position'}`} onPress={() => open(photo)}
              style={{ position: 'absolute', left: left - 26, top: top - 62, width: 52, alignItems: 'center' }}>
              <View style={{ width: 52, height: 52, borderRadius: 8, borderWidth: 2, borderColor: t.edge, backgroundColor: t.card, overflow: 'hidden', boxShadow: hardShadow(3, t.edge) }}>
                <Image source={{ uri: photoUri(photo.fileName) }} style={{ flex: 1 }} contentFit="cover" />
              </View>
              <View style={{ width: 3, height: 10, backgroundColor: t.edge }} />
            </Pressable>
          );
        })}
      </Map>
    </View>
  );
}
