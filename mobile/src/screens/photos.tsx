import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActionSheetIOS, FlatList, Pressable, Text, View } from 'react-native';
import { PhotoMap } from '@/components/photo-map';
import { Button, Empty } from '@/components/ui';
import { usePhotos, type Photo } from '@/state/photos';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme';
import { say } from '@/utils/dialogs';
import { photoUri, shareText } from '@/utils/files';
import { formatWhen, toCSV, toGeoJSON, toGPX, toKML } from '@/utils/terrastamp';

type Exportable = Parameters<typeof toCSV>[0];
const FORMATS = [
  ['CSV (spreadsheet)', 'csv', 'text/csv', (p: Exportable) => toCSV(p)],
  ['KML (Google Earth)', 'kml', 'application/vnd.google-earth.kml+xml', (p: Exportable) => toKML(p)],
  ['GPX', 'gpx', 'application/gpx+xml', (p: Exportable) => toGPX(p)],
  ['GeoJSON', 'geojson', 'application/geo+json', (p: Exportable) => JSON.stringify(toGeoJSON(p), null, 2)]
] as const;

export function PhotosScreen() {
  const t = useTheme(), photos = usePhotos(), { offline, hour12, dateOrder } = useSettings();
  const [map, setMap] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const open = (p: Photo) => router.push(`/photo/${p.id}`);

  if (!photos.length) {
    return <View style={{ flex: 1, backgroundColor: t.bg }}><Empty title="No photos yet" text="Photos you take with the Terrastamp camera appear here, with their position and time." /></View>;
  }

  async function send([, ext, type, make]: (typeof FORMATS)[number]) {
    setChoosing(false);
    try { await shareText(`terrastamp-photos.${ext}`, make(photos as unknown as Exportable), type); }
    catch (e) { say('The export did not work', e instanceof Error ? e.message : String(e)); }
  }
  function choose() {
    if (process.env.EXPO_OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ title: 'Export positions and times', options: [...FORMATS.map(f => f[0]), 'Cancel'], cancelButtonIndex: FORMATS.length },
        i => { if (FORMATS[i]) send(FORMATS[i]); });
    } else setChoosing(!choosing);
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ flexDirection: 'row', gap: 10, padding: 12 }}>
        <View style={{ flex: 1 }}><Button label={map ? 'Show list' : 'Show map'} onPress={() => setMap(!map)} /></View>
        <View style={{ flex: 1 }}><Button label="Export" onPress={choose} /></View>
      </View>
      {choosing ? <View style={{ gap: 8, paddingHorizontal: 12, paddingBottom: 12 }}>{FORMATS.map(f => <Button key={f[1]} label={f[0]} onPress={() => send(f)} />)}</View> : null}
      {map ? (offline
        ? <Empty title="The map is off" text="Offline mode is on, so the app does not download maps. You can change this in Settings." />
        : <PhotoMap photos={photos} onOpen={open} />)
        : (
          <FlatList data={photos} keyExtractor={p => p.id} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 32, gap: 10 }}
            renderItem={({ item: p }) => (
              <Pressable accessibilityRole="button" onPress={() => open(p)} style={{ flexDirection: 'row', gap: 12, padding: 10, backgroundColor: t.card, borderRadius: 14, borderCurve: 'continuous' }}>
                <Image source={{ uri: photoUri(p.fileName) }} style={{ width: 76, height: 76, borderRadius: 8 }} contentFit="cover" recyclingKey={p.id} />
                <View style={{ flex: 1, gap: 3, justifyContent: 'center' }}>
                  <Text numberOfLines={2} style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{p.place.desc?.title || 'No address found'}</Text>
                  <Text style={{ color: t.muted, fontSize: 14 }}>{formatWhen(p.facts.when, p.facts.offset, { hour12, dateOrder })}</Text>
                  {p.facts.fence ? <Text style={{ color: t.muted, fontSize: 14 }}>{p.facts.fence.inside ? 'Inside' : 'Outside'} {p.facts.fence.name}</Text> : null}
                </View>
              </Pressable>
            )} />
        )}
    </View>
  );
}
