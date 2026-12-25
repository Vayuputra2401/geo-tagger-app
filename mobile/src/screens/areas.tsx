import { useForegroundPermissions } from 'expo-location';
import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AreaCircle, Map, You, type Cam } from '@/components/map';
import { Body, Button, Heading, Icon, Rows, SwitchRow } from '@/components/ui';
import { useVerifiedLocation } from '@/hooks/use-verified-location';
import { updateSettings, useSettings } from '@/state/settings';
import { fonts, TAB_BAR, useTheme } from '@/theme';
import { whereIs } from '@/utils/areas';
import { formatDistance } from '@/utils/terrastamp';
import { fit, metresToWorld, toWorld } from '@/utils/tiles';

export function AreasScreen() {
  const t = useTheme(), insets = useSafeAreaInsets(), { fences, fenceMode, maxAccuracy, offline } = useSettings();
  const [permission] = useForegroundPermissions();
  const status = useVerifiedLocation(useIsFocused() && !!permission?.granted, maxAccuracy), here = status.fix;
  const [moved, setMoved] = useState<Cam | null>(null);

  // Show every area whole. With none yet, show where you are.
  const home = (w: number, h: number): Cam => {
    const corners = fences.flatMap(f => { const c = toWorld(f.lat, f.lon), r = metresToWorld(f.radius, f.lat); return [{ x: c.x - r, y: c.y - r }, { x: c.x + r, y: c.y + r }]; });
    if (corners.length) return fit(corners, w, h, 40);
    return here ? { centre: toWorld(here.lat, here.lon), zoom: 16 } : { centre: { x: 0.5, y: 0.42 }, zoom: 1.5 };
  };
  const add = () => router.push('/area/new');

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ flex: 1, minHeight: 200, borderTopWidth: 2, borderColor: t.edge }}>
        <Map cam={moved ?? home} onCam={setMoved} offline={offline} onLocate={here ? () => setMoved({ centre: toWorld(here.lat, here.lon), zoom: 16 }) : undefined}>
          {v => (
            <>
              {fences.map(f => <AreaCircle key={f.id} view={v} {...f} inside={status.ok && whereIs(f, status.fix).inside} />)}
              {here ? <You view={v} {...here} /> : null}
              {fences.map(f => {
                const { left, top } = v.at(toWorld(f.lat, f.lon)), up = metresToWorld(f.radius, f.lat) * v.scale;
                return (
                  <View key={f.id} style={{ pointerEvents: 'box-none', position: 'absolute', left: left - 90, top: top - up - 17, width: 180, alignItems: 'center' }}>
                    <Pressable importantForAccessibility="no" aria-hidden tabIndex={-1} hitSlop={8} onPress={() => router.push(`/area/${f.id}`)} style={{ borderWidth: 2, borderColor: t.edge, borderRadius: 6, backgroundColor: t.card, paddingHorizontal: 8, paddingVertical: 4 }}>
                      <Text numberOfLines={1} style={{ fontFamily: fonts.medium, fontSize: 14, color: t.text }}>{f.name}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </>
          )}
        </Map>
      </View>
      <View style={{ maxHeight: '58%', borderTopWidth: 2, borderColor: t.edge, backgroundColor: t.card, paddingBottom: TAB_BAR ? insets.bottom + TAB_BAR : 0 }}>
        {fences.length ? (
          <>
            <ScrollView style={{ flexGrow: 0 }}>
              <Rows>
                {fences.map(f => {
                  const where = status.ok ? whereIs(f, status.fix) : null;
                  return (
                    <Pressable key={f.id} accessibilityRole="button" onPress={() => router.push(`/area/${f.id}`)}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: pressed ? t.bg : 'transparent' })}>
                      <View style={{ flex: 1 }}>
                        <Heading accessibilityRole="text" size={23} numberOfLines={1}>{f.name}</Heading>
                        <Body size={15} muted={!where?.inside} medium={where?.inside} style={where?.inside ? { color: t.ok } : null}>{where ? where.text : status.ok ? '' : status.message}</Body>
                      </View>
                      <Body muted size={15}>{formatDistance(f.radius)}</Body>
                      <Icon name="next" color={t.muted} size={20} />
                    </Pressable>
                  );
                })}
              </Rows>
            </ScrollView>
            <View style={{ borderTopWidth: 1, borderColor: t.line }}>
              <SwitchRow label="Only take photos inside an area" value={fenceMode === 'require'} onChange={on => updateSettings({ fenceMode: on ? 'require' : 'record' })} />
            </View>
          </>
        ) : (
          <View style={{ padding: 16, paddingBottom: 4, gap: 6 }}>
            <Heading size={28}>Mark the places you work</Heading>
            <Body muted>Each stamp then says whether the photo was taken inside or outside. You can also stop photos from being taken anywhere else.</Body>
          </View>
        )}
        <View style={{ padding: 16, paddingTop: fences.length ? 4 : 12 }}><Button kind="main" label="Add area" onPress={add} /></View>
      </View>
    </View>
  );
}
