import { randomUUID } from 'expo-crypto';
import { useForegroundPermissions } from 'expo-location';
import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Body, Button, ChoiceRow, Heading, InputRow, Section } from '@/components/ui';
import { useVerifiedLocation } from '@/hooks/use-verified-location';
import { updateSettings, useSettings } from '@/state/settings';
import { useTheme } from '@/theme';
import { confirmDelete } from '@/utils/dialogs';
import { checkFences, formatDistance } from '@/utils/terrastamp';

export function AreasScreen() {
  const t = useTheme(), { fences, fenceMode, maxAccuracy } = useSettings();
  const [permission, ask] = useForegroundPermissions();
  const granted = !!permission?.granted;
  const status = useVerifiedLocation(useIsFocused() && granted, maxAccuracy);
  const [name, setName] = useState('');
  const [radius, setRadius] = useState(100);

  function add() {
    if (!status.ok) return;
    updateSettings({ fences: [...fences, { id: randomUUID(), name: name.trim(), lat: status.fix.lat, lon: status.fix.lon, radius }] });
    setName('');
  }

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
      style={{ backgroundColor: t.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 34 }}>
      <Heading size={34} accent="the photo counts.">Say where </Heading>
      <Section no="01" title="The rule" footer="Each stamp says whether the photo was taken inside or outside the nearest area. Areas never change the position on a photo.">
        <ChoiceRow label="Photos outside your areas" value={fenceMode} onChange={v => updateSettings({ fenceMode: v })} options={[['record', 'Allow'], ['require', 'Refuse']]} />
      </Section>
      <Section no="02" title="Add an area where you are now" pop footer={!granted ? 'Location access is off.' : status.ok ? `Position checked, accurate to ${Math.round(status.fix.acc)} m.` : status.message}>
        <InputRow label="Name" value={name} onChangeText={setName} placeholder="For example, Warehouse" maxLength={40} returnKeyType="done" />
        <ChoiceRow label="Distance from the centre" value={radius} onChange={setRadius} options={[[50, '50 m'], [100, '100 m'], [250, '250 m'], [500, '500 m'], [1000, '1 km']]} />
        <View style={{ padding: 16 }}>
          {granted ? <Button kind="main" label="Add area" disabled={!status.ok || !name.trim()} onPress={add} /> : <Button kind="main" label="Continue" onPress={ask} />}
        </View>
      </Section>
      {fences.length ? (
        <Section no="03" title="Your areas">
          {fences.map(f => {
            const c = status.ok ? checkFences([f], status.fix.lat, status.fix.lon, status.fix.acc) : null;
            return (
              <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Heading accessibilityRole="text" size={24}>{f.name}</Heading>
                  <Body muted size={14}>{formatDistance(f.radius)} around the centre{c ? (c.inside ? ', you are inside' : `, ${formatDistance(c.distance)} away`) : ''}</Body>
                </View>
                <Button kind="danger" label="Delete" onPress={() => confirmDelete(`Delete ${f.name}?`, 'Photos you already took keep their stamp.', () => updateSettings({ fences: fences.filter(x => x.id !== f.id) }))} />
              </View>
            );
          })}
        </Section>
      ) : null}
    </ScrollView>
  );
}
