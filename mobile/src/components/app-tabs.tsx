import { NativeTabs } from 'expo-router/native-tabs';
import { ember, fonts, useTheme } from '@/theme';

export function AppTabs() {
  const t = useTheme();
  return (
    <NativeTabs
      backgroundColor={t.bg} indicatorColor={ember} rippleColor={t.line} tintColor={t.emberText}
      iconColor={{ default: t.muted, selected: process.env.EXPO_OS === 'android' ? '#0d0c0b' : t.emberText }}
      labelStyle={{ default: { color: t.muted, fontFamily: fonts.medium }, selected: { color: t.text, fontFamily: fonts.medium } }}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Camera</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="camera.fill" md="photo_camera" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="photos">
        <NativeTabs.Trigger.Label>Photos</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="photo.on.rectangle" md="photo_library" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="areas">
        <NativeTabs.Trigger.Label>Areas</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="mappin.and.ellipse" md="share_location" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="gearshape.fill" md="settings" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
