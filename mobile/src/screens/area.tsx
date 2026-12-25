import { randomUUID } from 'expo-crypto';
import { useForegroundPermissions } from 'expo-location';
import { router, Stack, useIsFocused } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AreaCircle, Map, You, type Cam } from '@/components/map';
import { Slider } from '@/components/slider';
import { Body, Button, Heading } from '@/components/ui';
import { useVerifiedLocation } from '@/hooks/use-verified-location';
import { updateSettings, useSettings } from '@/state/settings';
import { fonts, useTheme } from '@/theme';
import { whereIs } from '@/utils/areas';
import { confirmDelete } from '@/utils/dialogs';
import { formatDistance } from '@/utils/terrastamp';
import { fromWorld, toWorld, zoomFor } from '@/utils/tiles';

const RADII = [25, 30, 40, 50, 60, 75, 100, 125, 150, 200, 250, 300, 400, 500, 600, 750, 1000, 1500, 2000, 3000, 5000];

/** Place an area: move the map under the pin, set its size, give it a name. Areas never change a photo's position. */
export function AreaScreen({ id }: { id: string }) {
  const t = useTheme(), insets = useSafeAreaInsets(), { fences, maxAccuracy, offline } = useSettings();
  const old = fences.find(f => f.id === id);
  const [permission] = useForegroundPermissions();
  const status = useVerifiedLocation(useIsFocused() && !!permission?.granted, maxAccuracy), here = status.fix;
  const [name, setName] = useState(old?.name ?? '');
  const [radius, setRadius] = useState(old?.radius ?? 100);
  const [moved, setMoved] = useState<Cam | null>(null);
  const [unnamed, setUnnamed] = useState(false);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [start, setStart] = useState(old ? { lat: old.lat, lon: old.lon } : null);
  // A new area starts where you are, and stays there even if you walk on.
  if (!start && status.ok) setStart({ lat: status.fix.lat, lon: status.fix.lon });

  const centre = moved ? fromWorld(moved.centre) : start;
  const cam = moved ?? ((w: number, h: number): Cam => (start ? { centre: toWorld(start.lat, start.lon), zoom: zoomFor(radius, start.lat, w, h) } : { centre: { x: 0.5, y: 0.42 }, zoom: 1.5 }));
  const [view, setView] = useState({ width: 0, height: 0 });

  function resize(r: number) {
    setRadius(r);
    if (moved && centre) setMoved({ centre: moved.centre, zoom: zoomFor(r, centre.lat, view.width, view.height) });
  }
  function save() {
    if (!name.trim()) { setUnnamed(true); input.current?.focus(); return; }
    if (!centre) return;
    const area = { id: old?.id ?? randomUUID(), name: name.trim(), lat: +centre.lat.toFixed(6), lon: +centre.lon.toFixed(6), radius };
    updateSettings({ fences: old ? fences.map(f => (f.id === old.id ? area : f)) : [...fences, area] });
    router.back();
  }

  const where = centre && status.ok ? whereIs({ ...centre, radius }, status.fix) : null;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Stack.Screen options={{ title: old ? 'Edit area' : 'New area' }} />
      {/* The name is above the map so that the keyboard never covers it. */}
      <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 6 }}>
        <TextInput ref={input} accessibilityLabel="Name" value={name} onChangeText={v => { setName(v); setUnnamed(false); }} placeholder="Name this area" placeholderTextColor={t.muted} maxLength={40} returnKeyType="done"
          style={{ fontFamily: fonts.text, fontSize: 17, color: t.text, minHeight: 50, paddingHorizontal: 14, borderWidth: 2, borderColor: unnamed ? t.danger : t.edge, borderRadius: 8, backgroundColor: t.card }} />
        {unnamed ? <Body size={14} accessibilityLiveRegion="polite" style={{ color: t.danger }}>Give the area a name. It is printed on the stamp.</Body> : null}
      </View>
      <View style={{ flex: 1, borderTopWidth: 2, borderBottomWidth: 2, borderColor: t.edge }} onLayout={e => setView({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height - 4 })}>
        <Map cam={cam} offline={offline} onCam={c => { Keyboard.dismiss(); setMoved(c); }}
          onLocate={here ? () => setMoved({ centre: toWorld(here.lat, here.lon), zoom: zoomFor(radius, here.lat, view.width, view.height) }) : undefined}>
          {v => (
            <>
              {centre ? <AreaCircle view={v} {...centre} radius={radius} /> : null}
              {here ? <You view={v} {...here} /> : null}
              {centre ? (
                <View style={{ pointerEvents: 'none', position: 'absolute', left: v.size.width / 2 - 14, top: v.size.height / 2 - 14, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
                  <View style={{ position: 'absolute', width: 28, height: 3, backgroundColor: t.accent }} />
                  <View style={{ position: 'absolute', width: 3, height: 28, backgroundColor: t.accent }} />
                </View>
              ) : null}
            </>
          )}
        </Map>
      </View>
      <View style={{ padding: 16, paddingBottom: insets.bottom + 16, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <Heading accessibilityRole="text" size={36} accessibilityLabel={`Radius ${formatDistance(radius)}`}>{formatDistance(radius)}</Heading>
          <Body muted size={15} style={{ flex: 1 }}>{where ? `from the centre. ${where.text}.` : start ? 'from the centre' : 'Finding your position. You can also move the map.'}</Body>
        </View>
        <Slider label="Radius" values={RADII} value={radius} format={formatDistance} onChange={resize} />
        <View style={{ flexDirection: 'row', gap: 12, paddingTop: 6 }}>
          {old ? (
            <Button kind="danger" label="Delete" onPress={() => confirmDelete(`Delete ${old.name}?`, 'Photos you already took keep their stamp.', () => {
              updateSettings({ fences: fences.filter(f => f.id !== old.id) });
              router.back();
            })} />
          ) : null}
          <View style={{ flex: 1 }}><Button kind="main" label="Save area" disabled={!centre} onPress={save} /></View>
        </View>
      </View>
    </View>
  );
}
