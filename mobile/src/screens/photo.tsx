import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Linking, ScrollView, Text, View } from 'react-native';
import { Button, Empty, Section } from '@/components/ui';
import { removePhoto, usePhotos } from '@/state/photos';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme';
import { confirmDelete, say } from '@/utils/dialogs';
import { photoUri, share } from '@/utils/files';
import { formatCoords, formatDistance, formatWhen, mapLinks } from '@/utils/terrastamp';

export function PhotoScreen({ id }: { id: string }) {
  const t = useTheme(), s = useSettings();
  const photo = usePhotos().find(p => p.id === id);
  if (!photo) return <Empty title="Photo not found" text="It may have been deleted." />;
  const { facts, place } = photo, uri = photoUri(photo.fileName);
  const rows: Array<[string, string]> = [
    ['Address', place.desc?.line || 'No address found'],
    ['Position', formatCoords(facts.lat, facts.lon, s.coordFormat)],
    ['Accuracy', `${Math.round(facts.acc ?? 0)} m`],
    ['Time', formatWhen(facts.when, facts.offset, s)],
    ['Location check', 'No mock location detected when the photo was taken'],
    ...(facts.fence ? [['Area', facts.fence.inside ? `Inside ${facts.fence.name}` : `${formatDistance(facts.fence.distance)} outside ${facts.fence.name}`] as [string, string]] : []),
    ['File fingerprint (SHA-256)', photo.sha256]
  ];
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 12, paddingBottom: 48, gap: 14 }}>
      <Image source={{ uri }} accessibilityLabel="Stamped photo" contentFit="contain" style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 14, backgroundColor: '#000' }} />
      <Button kind="main" label="Share photo" onPress={() => share(uri, 'image/jpeg').catch(e => say('Sharing did not work', String(e?.message || e)))} />
      <Button label="Open in maps" onPress={() => Linking.openURL(mapLinks(facts.lat, facts.lon).google)} />
      <Section>
        {rows.map(([k, v]) => (
          <View key={k} style={{ paddingHorizontal: 16, paddingVertical: 10, gap: 3 }}>
            <Text style={{ color: t.muted, fontSize: 13 }}>{k}</Text>
            <Text selectable style={{ color: t.text, fontSize: 16, lineHeight: 22 }}>{v}</Text>
          </View>
        ))}
      </Section>
      <Button kind="danger" label="Delete photo" onPress={() => confirmDelete('Delete this photo?', 'It is removed from Terrastamp. A copy in your gallery stays there.', () => { router.back(); removePhoto(photo); })} />
    </ScrollView>
  );
}
