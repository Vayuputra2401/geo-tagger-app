import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useForegroundPermissions } from 'expo-location';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Body, Box, Button, Heading, Icon, Rows } from '@/components/ui';
import { RefusedError, useCapture } from '@/hooks/use-capture';
import { useVerifiedLocation } from '@/hooks/use-verified-location';
import { usePhotos } from '@/state/photos';
import { useSettings } from '@/state/settings';
import { amber, cobalt, fonts, hardShadow, ink, paper, TAB_BAR, useTheme } from '@/theme';
import { whereIs } from '@/utils/areas';
import { say } from '@/utils/dialogs';
import { photoUri, share } from '@/utils/files';
import { checkFences, formatCoords } from '@/utils/terrastamp';

function useAppActive() {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => { const s = AppState.addEventListener('change', v => setActive(v === 'active')); return () => s.remove(); }, []);
  return active;
}

export function CameraScreen() {
  const t = useTheme(), insets = useSafeAreaInsets();
  const [camera, askCamera] = useCameraPermissions();
  const [location, askLocation] = useForegroundPermissions();
  if (!camera || !location) return <View style={{ flex: 1, backgroundColor: t.bg }} />;
  if (camera.granted && location.granted) return <LiveCamera />;

  const blocked = (!camera.granted && !camera.canAskAgain) || (!location.granted && !location.canAskAgain);
  const ask = async () => { if (!camera.granted && !(await askCamera()).granted) return; if (!location.granted) await askLocation(); };
  const needs = [
    ['Camera', 'Takes the photo.', camera.granted],
    ['Precise location', 'Printed on the photo with the address and time. Used only while the app is open.', location.granted]
  ] as const;
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, justifyContent: 'flex-end', padding: 20, paddingTop: insets.top + 20, paddingBottom: insets.bottom + TAB_BAR + 20, gap: 20 }}>
      <Heading size={44}>Photos that show where they were taken</Heading>
      <Box><Rows>
        {needs.map(([name, why, on]) => (
          <View key={name} style={{ flexDirection: 'row', gap: 12, padding: 14 }}>
            <View style={{ flex: 1, gap: 2 }}><Body medium>{name}</Body><Body muted size={15}>{why}</Body></View>
            {on ? <Body medium size={15} style={{ color: t.ok }}>Allowed</Body> : null}
          </View>
        ))}
      </Rows></Box>
      {blocked ? <Body muted>Access was turned off. Turn both on in your phone’s settings.</Body> : null}
      <Button kind="main" label={blocked ? 'Open settings' : 'Continue'} onPress={blocked ? () => Linking.openSettings() : ask} />
    </View>
  );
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
  // The photo just taken. It is looked up in the list, so it disappears when it is deleted.
  const [doneId, setDoneId] = useState<string | null>(null);
  const photos = usePhotos(), done = photos.find(p => p.id === doneId), last = photos[0];

  const fix = status.fix;
  const fence = fix ? checkFences(settings.fences, fix.lat, fix.lon, fix.acc) : null;
  const outside = settings.fenceMode === 'require' && status.ok && !fence?.inside;
  // The nearest area, to say which way it is.
  const area = fence ? settings.fences.find(f => f.id === fence.id) : undefined;
  const where = area && status.ok ? whereIs(area, status.fix) : null;
  const enabled = ready && status.ok && !outside && !step;

  async function shoot() {
    if (!camera.current) return;
    setDoneId(null);
    try {
      const { photo, galleryMissed } = await capture(camera.current);
      if (process.env.EXPO_OS === 'ios') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDoneId(photo.id);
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

  // The card makes way after a while. The photo stays one tap away, in the corner.
  useEffect(() => { if (!doneId) return; const timer = setTimeout(() => setDoneId(null), 10_000); return () => clearTimeout(timer); }, [doneId]);

  const press = () => { if (left) setLeft(0); else if (delay) setLeft(delay); else shoot(); };
  const bad = !status.ok && status.reason !== 'waiting' && status.reason !== 'vague' && status.reason !== 'stale';

  return (
    <View style={{ flex: 1, backgroundColor: ink }}>
      {live ? (
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing={facing} flash={flash} onCameraReady={() => setReady(true)}
          onMountError={e => say('The camera did not start', e.message)} />
      ) : null}

      <View style={{ paddingTop: insets.top + 10, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View accessibilityLiveRegion="polite" style={[styles.panel, { flex: 1, gap: 4 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: bad || outside ? '#ff8177' : status.ok ? '#6fcf9b' : amber }} />
            <Text style={[styles.text, { fontFamily: fonts.medium }]}>{bad ? 'Photo blocked' : outside ? 'Outside your areas' : status.ok ? `Position checked, ±${Math.round(status.fix.acc)} m` : 'Checking your position'}</Text>
          </View>
          <Text style={[styles.text, { color: '#b9c1cf' }]}>
            {!status.ok ? status.message : area && where ? `${area.name}: ${where.inside ? 'you are inside' : where.text}` : outside ? 'You have no areas yet, so no photo can be taken.' : formatCoords(status.fix.lat, status.fix.lon, settings.coordFormat)}
          </Text>
          {outside ? (
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.navigate('/areas')} style={{ minHeight: 32, justifyContent: 'center' }}>
              <Text style={[styles.text, { fontFamily: fonts.medium, color: '#8ea9ff' }]}>{area ? 'Show on the map' : 'Add an area'}</Text>
            </Pressable>
          ) : null}
        </View>
        <View style={{ gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Flash ${flash}`} onPress={() => setFlash(flash === 'on' ? 'off' : 'on')} style={[styles.round, flash === 'on' && { backgroundColor: paper }]}>
            <Icon name={flash === 'on' ? 'flash' : 'flashOff'} color={flash === 'on' ? ink : paper} size={22} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={delay ? `Timer ${delay} seconds` : 'Timer off'} onPress={() => setDelay(delay === 0 ? 3 : delay === 3 ? 10 : 0)} style={[styles.round, !!delay && { backgroundColor: paper }]}>
            {delay ? <Text style={{ fontFamily: fonts.medium, fontSize: 16, color: ink }}>{delay} s</Text> : <Icon name="timer" color={paper} size={22} />}
          </Pressable>
        </View>
      </View>

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        {left ? <Text accessibilityLiveRegion="assertive" style={{ fontFamily: fonts.display, color: paper, fontSize: 190, lineHeight: 210, textShadowColor: ink, textShadowRadius: 1, textShadowOffset: { width: 5, height: 5 } }}>{left}</Text> : null}
      </View>

      {step || done ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 16 }}>
          <View style={[styles.panel, { flexDirection: 'row', alignItems: 'center', gap: 12, marginRight: 5, boxShadow: hardShadow(5, step ? paper : cobalt) }]}>
            {step ? <><ActivityIndicator color={paper} /><Text style={styles.text}>{step}</Text></> : done ? (
              <>
                <Pressable accessibilityRole="button" accessibilityLabel="View photo" onPress={() => router.push(`/photo/${done.id}`)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Image source={{ uri: photoUri(done.fileName) }} style={{ width: 56, height: 56, borderRadius: 6 }} contentFit="cover" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.text, { color: '#b9c1cf' }]}>Photo saved</Text>
                    <Text numberOfLines={1} style={{ fontFamily: fonts.display, fontSize: 21, lineHeight: 26, color: paper }}>{done.place.desc?.title || 'No address found'}</Text>
                  </View>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => share(photoUri(done.fileName), 'image/jpeg').catch(e => say('Sharing did not work', String(e?.message || e)))}
                  style={{ minHeight: 46, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 8, borderWidth: 2, borderColor: paper, backgroundColor: cobalt }}>
                  <Text style={[styles.text, { fontFamily: fonts.medium }]}>Share</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={{ paddingBottom: insets.bottom + TAB_BAR + 18, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          {last ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Open the last photo" onPress={() => router.push(`/photo/${last.id}`)} style={{ width: 54, height: 54, borderRadius: 8, borderWidth: 2, borderColor: paper, overflow: 'hidden' }}>
              <Image source={{ uri: photoUri(last.fileName) }} style={{ flex: 1 }} contentFit="cover" />
            </Pressable>
          ) : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={left ? 'Cancel timer' : 'Take photo'} disabled={!enabled && !left} onPress={press}
          style={({ pressed }) => [styles.shutter, { opacity: enabled || left ? 1 : 0.45, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
          <View style={left ? { width: 30, height: 30, borderRadius: 5, backgroundColor: ink } : { width: 62, height: 62, borderRadius: 31, borderWidth: 3, borderColor: ink, backgroundColor: paper }} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'flex-end' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Switch camera" onPress={() => { setReady(false); setFacing(facing === 'back' ? 'front' : 'back'); }} style={[styles.round, { width: 54, height: 54, borderRadius: 27 }]}>
            <Icon name="flip" color={paper} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { backgroundColor: ink, borderRadius: 10, borderWidth: 2, borderColor: paper, paddingHorizontal: 12, paddingVertical: 10 },
  text: { fontFamily: fonts.text, color: paper, fontSize: 15, lineHeight: 21, flexShrink: 1, fontVariant: ['tabular-nums'] },
  round: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: paper, alignItems: 'center', justifyContent: 'center', backgroundColor: ink },
  shutter: { width: 78, height: 78, borderRadius: 39, backgroundColor: paper, alignItems: 'center', justifyContent: 'center' }
});
