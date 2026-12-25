import { Image } from 'expo-image';
import { useRef, useState, type ReactNode } from 'react';
import { Linking, PanResponder, Pressable, Text, View, type GestureResponderEvent } from 'react-native';
import { Icon } from '@/components/ui';
import { amber, fonts, hardShadow, ink, useTheme } from '@/theme';
import { MAX_ZOOM, metresToWorld, TILE, TILE_CREDIT, TILE_HEADERS, tilesFor, toWorld, type World } from '@/utils/tiles';

export type Cam = { centre: World; zoom: number };
export type View2D = { size: { width: number; height: number }; scale: number; at: (w: World) => { left: number; top: number } };
const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(1, z));

/**
 * A map to pan and pinch. `cam` is where it looks, or a function that works it out from the size.
 * Children are drawn on top with the positions `view.at` gives. Without onCam the map stands still.
 */
export function Map({ cam: given, onCam, onLocate, offline, children }: {
  cam: Cam | ((width: number, height: number) => Cam); onCam?: (c: Cam) => void; onLocate?: () => void; offline: boolean; children?: (v: View2D) => ReactNode;
}) {
  const t = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const cam = typeof given === 'function' ? given(size.width, size.height) : given;
  const scale = 2 ** cam.zoom * TILE;
  // Tiles only exist for whole zoom steps. In between, the nearest step is drawn larger or smaller.
  const step = Math.min(MAX_ZOOM, Math.max(0, Math.round(cam.zoom))), k = 2 ** (cam.zoom - step);
  const view: View2D = { size, scale, at: w => ({ left: (w.x - cam.centre.x) * scale + size.width / 2, top: (w.y - cam.centre.y) * scale + size.height / 2 }) };
  const button = { width: 46, height: 46, borderRadius: 8, borderWidth: 2, borderColor: t.edge, boxShadow: hardShadow(3, t.edge), alignItems: 'center', justifyContent: 'center', backgroundColor: t.card } as const;

  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: t.dark ? '#1b202b' : '#dfe4ea' }} onLayout={e => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {size.width ? (
        <Gestures cam={cam} scale={scale} onCam={onCam}>
          {offline ? null : tilesFor(cam.centre, step, size.width / k, size.height / k).map(x => (
            <Image key={x.key} source={{ uri: x.url, headers: TILE_HEADERS }} style={{ position: 'absolute', left: x.left * k, top: x.top * k, width: TILE * k + 0.5, height: TILE * k + 0.5 }} />
          ))}
          {/* Quiets the map's own colours so that areas and positions stand out. */}
          <View style={{ position: 'absolute', inset: 0, backgroundColor: t.dark ? 'rgba(12,15,23,.5)' : 'rgba(239,242,246,.3)' }} />
        </Gestures>
      ) : null}
      {size.width ? children?.(view) : null}
      {onCam ? (
        <View style={{ position: 'absolute', right: 15, top: 12, gap: 10 }}>
          {([['Zoom in', '+', 1], ['Zoom out', '−', -1]] as const).map(([label, text, by]) => (
            <Pressable key={text} accessibilityRole="button" accessibilityLabel={label} onPress={() => onCam({ centre: cam.centre, zoom: clampZoom(Math.round(cam.zoom) + by) })} style={button}>
              <Text style={{ fontFamily: fonts.medium, color: t.text, fontSize: 24, lineHeight: 28 }}>{text}</Text>
            </Pressable>
          ))}
          {onLocate ? <Pressable accessibilityRole="button" accessibilityLabel="Go to my position" onPress={onLocate} style={button}><Icon name="locate" color={t.text} size={22} /></Pressable> : null}
        </View>
      ) : null}
      {offline ? null : (
        <Pressable accessibilityRole="link" hitSlop={12} onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}
          style={{ position: 'absolute', left: 0, bottom: 0, backgroundColor: t.bg, paddingHorizontal: 6, paddingVertical: 3 }}>
          <Text style={{ fontFamily: fonts.text, color: t.text, fontSize: 12 }}>{TILE_CREDIT}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** An area, drawn to scale. */
export function AreaCircle({ view, lat, lon, radius, inside }: { view: View2D; lat: number; lon: number; radius: number; inside?: boolean }) {
  const t = useTheme(), r = Math.max(5, metresToWorld(radius, lat) * view.scale), { left, top } = view.at(toWorld(lat, lon));
  return <View style={{ pointerEvents: 'none', position: 'absolute', left: left - r, top: top - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 3, borderColor: t.accent, backgroundColor: inside ? 'rgba(36,83,220,.34)' : 'rgba(36,83,220,.14)' }} />;
}

/** Where you are, with a ring for how sure the phone is. */
export function You({ view, lat, lon, acc, label = 'You are here' }: { view: View2D; lat: number; lon: number; acc: number; label?: string }) {
  const { left, top } = view.at(toWorld(lat, lon)), r = Math.min(2000, metresToWorld(acc, lat) * view.scale);
  return (
    <View accessible accessibilityLabel={label} style={{ pointerEvents: 'none', position: 'absolute', left, top }}>
      {r > 12 ? <View style={{ position: 'absolute', left: -r, top: -r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: 'rgba(246,183,44,.3)' }} /> : null}
      <View style={{ position: 'absolute', left: -10, top: -10, width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: ink, backgroundColor: amber }} />
    </View>
  );
}

function Gestures({ cam, scale, onCam, children }: { cam: Cam; scale: number; onCam?: (c: Cam) => void; children: ReactNode }) {
  'use no memo'; // the gesture reads the newest values through a ref
  const now = useRef({ cam, scale, onCam, start: cam, dx: 0, dy: 0, gap: 0 });
  Object.assign(now.current, { cam, scale, onCam });
  const [pan] = useState(() => {
    const gapOf = (e: GestureResponderEvent) => { const [a, b] = e.nativeEvent.touches ?? []; return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0; };
    const ours = () => !!now.current.onCam;
    return PanResponder.create({
      onStartShouldSetPanResponder: ours,
      onMoveShouldSetPanResponder: ours,
      onPanResponderGrant: e => { Object.assign(now.current, { start: now.current.cam, dx: 0, dy: 0, gap: gapOf(e) }); },
      onPanResponderMove: (e, g) => {
        const s = now.current, gap = gapOf(e);
        // A finger was put down or lifted: carry on from here.
        if (!!gap !== !!s.gap) { Object.assign(s, { start: s.cam, dx: g.dx, dy: g.dy, gap }); return; }
        const zoom = gap ? clampZoom(s.start.zoom + Math.log2(gap / s.gap)) : s.start.zoom, px = 2 ** zoom * TILE;
        s.onCam?.({ zoom, centre: { x: s.start.centre.x - (g.dx - s.dx) / px, y: Math.min(1, Math.max(0, s.start.centre.y - (g.dy - s.dy) / px)) } });
      }
    });
  });
  return <View {...(onCam ? pan.panHandlers : null)} style={{ position: 'absolute', inset: 0 }}>{children}</View>;
}
