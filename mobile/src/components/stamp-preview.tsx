import { Text, View } from 'react-native';
import { Body, Box } from '@/components/ui';
import { usePhotos } from '@/state/photos';
import { useSettings } from '@/state/settings';
import { amber, cobalt, fonts, ink, paper } from '@/theme';
import { deviceOffset, exifStamp, formatCoords, formatWhen, parseWhen } from '@/utils/terrastamp';

/** What the stamp says with the current settings, using the last photo's place or an example. */
export function StampPreview() {
  const s = useSettings(), last = usePhotos()[0], now = exifStamp(new Date());
  const facts = last?.facts ?? { lat: 18.921984, lon: 72.834654, acc: 6, when: now, offset: deviceOffset(parseWhen(now)!) };
  const place = last?.place.desc ?? { title: 'Mumbai, Maharashtra, India', line: 'Apollo Bandar, Colaba, Mumbai, Maharashtra 400001, India' };
  const line = { fontFamily: fonts.text, fontSize: 12, lineHeight: 17, color: paper } as const;
  return (
    <View style={{ gap: 8 }}>
      <Box style={{ height: 220, justifyContent: s.position === 'top' ? 'flex-start' : 'flex-end', padding: 10, backgroundColor: '#7f8a9c' }}>
        <View accessible style={{ flexDirection: 'row', borderRadius: 6, backgroundColor: 'rgba(12,15,23,.86)', overflow: 'hidden' }}>
          <View style={{ width: 76, backgroundColor: '#dfe4ea', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: cobalt, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: ink, backgroundColor: amber }} />
            </View>
          </View>
          <View style={{ flex: 1, padding: 10 }}>
            {s.title ? <Text style={[line, { fontFamily: fonts.medium, fontSize: 13 }]}>{s.title}</Text> : null}
            {s.line ? <Text style={line}>{s.line}</Text> : null}
            <Text style={[line, { fontFamily: fonts.medium, fontSize: 16, lineHeight: 22 }]}>{place.title}</Text>
            <Text numberOfLines={2} style={line}>{place.line}</Text>
            <Text style={line}>{formatCoords(facts.lat, facts.lon, s.coordFormat)} ±{Math.round(facts.acc ?? 0)} m</Text>
            <Text style={line}>{formatWhen(facts.when, facts.offset, s)}</Text>
            {s.note ? <Text style={line}>{s.note}</Text> : null}
            {s.branding ? <Text style={[line, { color: '#b9c1cf' }]}>Captured with Terrastamp</Text> : null}
          </View>
        </View>
      </Box>
      <Body muted size={14}>{last ? 'Preview with your last photo’s details' : 'Preview with example details'}</Body>
    </View>
  );
}
