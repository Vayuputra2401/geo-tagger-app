import Constants from 'expo-constants';
import { Linking, ScrollView, View } from 'react-native';
import { StampPreview } from '@/components/stamp-preview';
import { Body, Button, ChoiceRow, Group, InputRow, SwitchRow } from '@/components/ui';
import { updateSettings as set, useSettings } from '@/state/settings';
import { useTheme } from '@/theme';

export const PRIVACY_URL = 'https://vayuputra2401.github.io/geo-tagger-app/mobile/store/privacy.html';

export function SettingsScreen() {
  const t = useTheme(), s = useSettings();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 48, gap: 30 }}>
        <StampPreview />
        <Group title="Text on the stamp">
          <InputRow label="Heading" value={s.title} onChangeText={title => set({ title })} placeholder="For example, your company" maxLength={60} />
          <InputRow label="Line under the heading" value={s.line} onChangeText={line => set({ line })} placeholder="For example, the project" maxLength={100} />
          <InputRow label="Note" value={s.note} onChangeText={note => set({ note })} placeholder="Printed under the time" maxLength={140} />
          <SwitchRow label="Show the Terrastamp label" value={s.branding} onChange={branding => set({ branding })} />
        </Group>
        <Group title="Format">
          <ChoiceRow label="Coordinates" value={s.coordFormat} onChange={coordFormat => set({ coordFormat })} options={[['decimal', 'Decimal'], ['dms', 'Degrees'], ['plus', 'Plus Code']]} />
          <ChoiceRow label="Date" value={s.dateOrder} onChange={dateOrder => set({ dateOrder })} options={[['dmy', 'Day first'], ['mdy', 'Month first'], ['ymd', 'Year first']]} />
          <ChoiceRow label="Clock" value={s.hour12 ? 12 : 24} onChange={v => set({ hour12: v === 12 })} options={[[12, '12-hour'], [24, '24-hour']]} />
          <ChoiceRow label="Place on the photo" value={s.position} onChange={position => set({ position })} options={[['bottom', 'Bottom'], ['top', 'Top']]} />
        </Group>
        <Group title="Location" note="Mock locations are always refused.">
          <ChoiceRow label="Wait until GPS is accurate to" value={s.maxAccuracy} onChange={maxAccuracy => set({ maxAccuracy })} options={[[20, '20 m'], [50, '50 m'], [100, '100 m'], [0, 'Any']]} />
          <SwitchRow label="Offline mode" note="Your position is never sent to a map or address service. Addresses come from a list inside the app, which covers India only." value={s.offline} onChange={offline => set({ offline })} />
        </Group>
        <Group title="Saving">
          <SwitchRow label="Also save photos to the gallery" value={s.gallery} onChange={gallery => set({ gallery })} />
        </Group>
        <View style={{ gap: 14 }}>
          <Button label="Privacy policy" onPress={() => Linking.openURL(PRIVACY_URL)} />
          <Body muted size={14}>Terrastamp {Constants.expoConfig?.version}. Map data © OpenStreetMap contributors. Offline addresses from India Post open government data.</Body>
        </View>
      </ScrollView>
    </View>
  );
}
