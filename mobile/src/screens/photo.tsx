import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { AreaCircle, Map, You } from '@/components/map';
import { Body, Box, Button, Empty, Group, Heading } from '@/components/ui';
import { removePhoto, usePhotos } from '@/state/photos';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme';
import { confirmDelete, say } from '@/utils/dialogs';
import { photoUri, share } from '@/utils/files';
import { formatCoords, formatDistance, formatWhen, mapLinks } from '@/utils/terrastamp';
import { toWorld } from '@/utils/tiles';

export function PhotoScreen({ id }: { id: string }) {
  const t = useTheme(), s = useSettings();
  const photo = usePhotos().find(p => p.id === id);
  const [shape, setShape] = useState(3 / 4);
  if (!photo) return <Empty title="This photo is gone" text="It may have been deleted." />;
  const { facts, place } = photo, uri = photoUri(photo.fileName), { fence } = facts;
  const area = fence ? s.fences.find(f => f.id === fence.id) : undefined;
  const rows: Array<[string, string]> = [
    ['Address', place.desc?.line || 'No address found'],
    ['Position', `${formatCoords(facts.lat, facts.lon, s.coordFormat)}, accurate to ${Math.round(facts.acc ?? 0)} m`],
    ...(facts.alt != null ? [['Altitude', `${Math.round(facts.alt)} m`] as [string, string]] : []),
    ...(fence ? [['Area', fence.inside ? `Inside ${fence.name}` : `${formatDistance(fence.distance)} outside ${fence.name}`] as [string, string]] : []),
    ['Location check', 'The phone reported no mock location'],
    ['File fingerprint (SHA-256)', photo.sha256]
  ];
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 56, gap: 20 }}>
      <Box shadow={6}>
        <Image source={{ uri }} accessibilityLabel="Stamped photo" contentFit="cover" onLoad={e => { if (e.source.height) setShape(e.source.width / e.source.height); }} style={{ width: '100%', aspectRatio: shape }} />
      </Box>
      <View style={{ gap: 4 }}>
        <Heading size={34}>{place.desc?.title || 'No address found'}</Heading>
        <Body muted>{formatWhen(facts.when, facts.offset, s)}</Body>
      </View>
      <Button kind="main" label="Share photo" onPress={() => share(uri, 'image/jpeg').catch(e => say('Sharing did not work', String(e?.message || e)))} />
      <Box>
        <View style={{ height: 190 }}>
          <Map offline={s.offline} cam={{ centre: toWorld(facts.lat, facts.lon), zoom: 16 }}>
            {v => <>{area ? <AreaCircle view={v} {...area} inside={fence?.inside} /> : null}<You view={v} lat={facts.lat} lon={facts.lon} acc={0} label="The photo was taken here" /></>}
          </Map>
        </View>
      </Box>
      <Button label="Open in maps" onPress={() => Linking.openURL(mapLinks(facts.lat, facts.lon).google)} />
      <Group title="Recorded with this photo">
        {rows.map(([k, v]) => (
          <View key={k} style={{ paddingHorizontal: 14, paddingVertical: 11, gap: 1 }}>
            <Body muted size={14}>{k}</Body>
            <Body selectable>{v}</Body>
          </View>
        ))}
      </Group>
      <Button kind="danger" label="Delete photo" onPress={() => confirmDelete('Delete this photo?', 'It is removed from Terrastamp. A copy in your gallery stays there.', () => { router.back(); removePhoto(photo); })} />
    </ScrollView>
  );
}
