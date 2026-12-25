import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Linking, ScrollView, View } from 'react-native';
import { Body, Button, Card, Empty, Heading, Label, Metric, Pill, Section } from '@/components/ui';
import { removePhoto, usePhotos } from '@/state/photos';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme';
import { confirmDelete, say } from '@/utils/dialogs';
import { photoUri, share } from '@/utils/files';
import { formatCoords, formatDistance, formatWhen, mapLinks } from '@/utils/terrastamp';

export function PhotoScreen({ id }: { id: string }) {
  const t = useTheme(), s = useSettings();
  const photo = usePhotos().find(p => p.id === id);
  if (!photo) return <Empty kicker="Photo" title="Not " accent="found." text="It may have been deleted." />;
  const { facts, place } = photo, uri = photoUri(photo.fileName);
  const rows: Array<[string, string]> = [
    ['Address', place.desc?.line || 'No address found'],
    ['Position', formatCoords(facts.lat, facts.lon, s.coordFormat)],
    ['Time', formatWhen(facts.when, facts.offset, s)],
    ['File fingerprint (SHA-256)', photo.sha256]
  ];
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 56, gap: 24 }}>
      <Card pop size={8} style={{ backgroundColor: '#0d0c0b' }}>
        <Image source={{ uri }} accessibilityLabel="Stamped photo" contentFit="contain" style={{ width: '100%', aspectRatio: 3 / 4 }} />
      </Card>
      <View style={{ gap: 12 }}>
        <Pill dot="good">No mock location detected</Pill>
        <Heading size={34}>{place.desc?.title || 'No address found'}</Heading>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Metric value={`${Math.round(facts.acc ?? 0)} m`} label="Accuracy" />
          {facts.alt != null ? <Metric value={`${Math.round(facts.alt)} m`} label="Altitude" /> : null}
          {facts.fence ? <Metric value={facts.fence.inside ? 'Inside' : `${formatDistance(facts.fence.distance)} outside`} label={facts.fence.name} /> : null}
        </View>
      </View>
      <View style={{ gap: 10 }}>
        <Button kind="main" label="Share photo" onPress={() => share(uri, 'image/jpeg').catch(e => say('Sharing did not work', String(e?.message || e)))} />
        <Button label="Open in maps" onPress={() => Linking.openURL(mapLinks(facts.lat, facts.lon).google)} />
      </View>
      <Section no="01" title="Details">
        {rows.map(([k, v]) => (
          <View key={k} style={{ paddingHorizontal: 16, paddingVertical: 13, gap: 4 }}>
            <Label>{k}</Label>
            <Body selectable>{v}</Body>
          </View>
        ))}
      </Section>
      <Button kind="danger" label="Delete photo" onPress={() => confirmDelete('Delete this photo?', 'It is removed from Terrastamp. A copy in your gallery stays there.', () => { router.back(); removePhoto(photo); })} />
    </ScrollView>
  );
}
