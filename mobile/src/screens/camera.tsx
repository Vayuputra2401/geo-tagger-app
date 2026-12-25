import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useForegroundPermissions } from 'expo-location';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Empty, Icon } from '@/components/ui';
import { RefusedError, useCapture } from '@/hooks/use-capture';
import { useVerifiedLocation } from '@/hooks/use-verified-location';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme';
import { say } from '@/utils/dialogs';
import { checkFences, formatCoords, formatDistance } from '@/utils/terrastamp';

function useAppActive() {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => { const s = AppState.addEventListener('change', v => setActive(v === 'active')); return () => s.remove(); }, []);
  return active;
}

export function CameraScreen() {
  const t = useTheme();
  const [camera, askCamera] = useCameraPermissions();
  const [location, askLocation] = useForegroundPermissions();
  if (!camera || !location) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  if (!camera.granted || !location.granted) {
    const blocked = (!camera.granted && !camera.canAskAgain) || (!location.granted && !location.canAskAgain);
    const ask = async () => { if (!camera.granted && !(await askCamera()).granted) return; if (!location.granted) await askLocation(); };
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Empty title="Camera and location" text={blocked
          ? 'Terrastamp needs the camera to take photos and your precise location to stamp them. Turn both on in your phone’s settings.'
          : 'Terrastamp takes photos and prints your position, address and the time on them. It uses your location only while the app is open.'}>
          <Button kind="main" label={blocked ? 'Open settings' : 'Continue'} onPress={blocked ? () => Linking.openSettings() : ask} />
        </Empty>
      </View>
    );
  }
  return <LiveCamera />;
}

function LiveCamera() {
  const settings = useSettings(), insets = useSafeAreaInsets();
  const live = useAppActive() && useIsFocused();
  const status = useVerifiedLocation(live, settings.maxAccuracy);
  const { capture, step } = useCapture();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [flash, setFlash] = useState<'off' | 'on'>('off');
  const [delay, setDelay] = useState(0);
  const [left, setLeft] = useState(0);

  const fix = status.fix;
  const fence = fix ? checkFences(settings.fences, fix.lat, fix.lon, fix.acc) : null;
  const outside = settings.fenceMode === 'require' && status.ok && !fence?.inside;
  const enabled = ready && status.ok && !outside && !step;

  async function shoot() {
    if (!camera.current) return;
    try {
      const { photo, galleryMissed } = await capture(camera.current);
      if (process.env.EXPO_OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push(`/photo/${photo.id}`);
      if (galleryMissed) say('Saved in Terrastamp only', 'The photo could not be added to your gallery. Allow photo access in your phone’s settings to save there too.');
    } catch (e) {
      say(e instanceof RefusedError ? 'Photo not taken' : 'Something went wrong', e instanceof Error ? e.message : String(e));
    }
  }

  // Count down, then take the photo.
  useEffect(() => {
    if (!left) return;
    const timer = setTimeout(() => { setLeft(left - 1); if (left === 1) shoot(); }, 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);
  useEffect(() => { if (!live) { setLeft(0); setReady(false); } }, [live]);

  const press = () => { if (left) setLeft(0); else if (delay) setLeft(delay); else shoot(); };
  const bad = !status.ok && status.reason !== 'waiting' && status.reason !== 'vague' && status.reason !== 'stale';

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {live ? (
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} flash={flash} onCameraReady={() => setReady(true)}
          onMountError={e => say('The camera did not start', e.message)} />
      ) : null}

      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 12 }}>
        <View accessibilityLiveRegion="polite" style={[styles.panel, bad && { backgroundColor: 'rgba(127,29,29,.92)' }]}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            {status.ok ? <Icon name="shield" color="#4ade80" size={20} /> : bad ? <Icon name="warning" color="#fff" size={20} /> : <ActivityIndicator color="#fff" size="small" />}
            <Text style={[styles.text, { flex: 1, fontWeight: '600' }]}>{status.ok ? `Position checked, accurate to ${Math.round(status.fix.acc)} m` : status.message}</Text>
          </View>
          {status.ok ? <Text style={[styles.text, styles.numbers]}>{formatCoords(status.fix.lat, status.fix.lon, settings.coordFormat)}</Text> : null}
          {status.ok && fence ? <Text style={styles.text}>{fence.inside ? `Inside ${fence.name}` : `${formatDistance(fence.distance)} outside ${fence.name}`}</Text> : null}
          {outside ? <Text style={[styles.text, { color: '#fde68a' }]}>{fence ? 'Photos are only allowed inside your areas.' : 'Add an area first, or allow photos anywhere in Areas.'}</Text> : null}
        </View>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        {left ? <Text style={{ color: '#fff', fontSize: 120, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{left}</Text> : null}
        {step ? <View style={[styles.panel, { flexDirection: 'row', alignItems: 'center' }]}><ActivityIndicator color="#fff" /><Text style={styles.text}>{step}</Text></View> : null}
      </View>

      <View style={{ paddingBottom: insets.bottom + (process.env.EXPO_OS === 'ios' ? 60 : 20), paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' }}>
        <View style={styles.side}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Flash ${flash}`} onPress={() => setFlash(flash === 'on' ? 'off' : 'on')} style={styles.round}>
            <Icon name={flash === 'on' ? 'flash' : 'flashOff'} color="#fff" />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={delay ? `Timer ${delay} seconds` : 'Timer off'} onPress={() => setDelay(delay === 0 ? 3 : delay === 3 ? 10 : 0)} style={styles.round}>
            {delay ? <Text style={[styles.text, { fontWeight: '700' }]}>{delay}s</Text> : <Icon name="timer" color="#fff" />}
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={left ? 'Cancel timer' : 'Take photo'} disabled={!enabled && !left} onPress={press}
          style={({ pressed }) => [styles.shutter, { opacity: enabled || left ? 1 : 0.35, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
          <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#22c55e' }} />
        </Pressable>
        <View style={[styles.side, { justifyContent: 'flex-end' }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Switch camera" onPress={() => { setReady(false); setFacing(facing === 'back' ? 'front' : 'back'); }} style={styles.round}>
            <Icon name="flip" color="#fff" />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: 'rgba(0,0,0,.62)', borderRadius: 14, borderCurve: 'continuous', padding: 12, gap: 6 },
  text: { color: '#fff', fontSize: 15, lineHeight: 20 },
  numbers: { fontVariant: ['tabular-nums'] },
  side: { flex: 1, flexDirection: 'row', gap: 10 },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,.5)' },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' }
});
