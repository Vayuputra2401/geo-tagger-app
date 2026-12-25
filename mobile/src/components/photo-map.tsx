import { Image } from 'expo-image';
import { useMemo, useRef, useState } from 'react';
import { Linking, PanResponder, Pressable, Text, View } from 'react-native';
import type { Photo } from '@/state/photos';
import { ember, fonts, hardShadow, ink, useTheme } from '@/theme';
import { fit, MAX_ZOOM, TILE, TILE_CREDIT, TILE_HEADERS, tilesFor, toWorld, type World } from '@/utils/tiles';

type Camera = { centre: World; zoom: number };

export function PhotoMap({ photos, onOpen }: { photos: Photo[]; onOpen: (p: Photo) => void }) {
  const t = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [moved, setMoved] = useState<Camera | null>(null);
  const points = useMemo(() => photos.map(p => ({ photo: p, at: toWorld(p.facts.lat, p.facts.lon) })), [photos]);
  const home = useMemo(() => fit(points.map(p => p.at), size.width, size.height), [points, size]);
  const cam = moved ?? home;
  const scale = 2 ** cam.zoom * TILE;

  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: t.line }} onLayout={e => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}>
      {size.width ? (
        <Pan cam={cam} scale={scale} onMove={centre => setMoved({ centre, zoom: cam.zoom })}>
          {tilesFor(cam.centre, cam.zoom, size.width, size.height).map(x => (
            <Image key={x.key} source={{ uri: x.url, headers: TILE_HEADERS }} style={{ position: 'absolute', left: x.left, top: x.top, width: TILE, height: TILE }} />
          ))}
        </Pan>
      ) : null}
      {points.map(({ photo, at }) => {
        const left = (at.x - cam.centre.x) * scale + size.width / 2, top = (at.y - cam.centre.y) * scale + size.height / 2;
        if (left < -22 || top < -22 || left > size.width + 22 || top > size.height + 22) return null;
        return (
          <Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={`Photo at ${photo.place.desc?.title || 'this position'}`} onPress={() => onOpen(photo)}
            style={{ position: 'absolute', left: left - 22, top: top - 22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: ember, borderWidth: 2, borderColor: ink, boxShadow: hardShadow(2, ink) }} />
          </Pressable>
        );
      })}
      <View style={{ position: 'absolute', right: 12, top: 12, gap: 10 }}>
        {([['Zoom in', '+', 1], ['Zoom out', '−', -1]] as const).map(([label, text, by]) => (
          <Pressable key={text} accessibilityRole="button" accessibilityLabel={label}
            onPress={() => setMoved({ centre: cam.centre, zoom: Math.min(MAX_ZOOM, Math.max(1, cam.zoom + by)) })}
            style={{ width: 44, height: 44, borderRadius: 6, borderWidth: 2, borderColor: t.edge, boxShadow: hardShadow(3, t.edge), alignItems: 'center', justifyContent: 'center', backgroundColor: t.card }}>
            <Text style={{ fontFamily: fonts.medium, color: t.text, fontSize: 24, lineHeight: 28 }}>{text}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="link" onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright')}
        style={{ position: 'absolute', left: 0, top: 0, backgroundColor: '#f8f4ed', padding: 6 }}>
        <Text style={{ fontFamily: fonts.text, color: '#1a1714', fontSize: 11 }}>{TILE_CREDIT}</Text>
      </Pressable>
    </View>
  );
}

function Pan({ cam, scale, onMove, children }: { cam: Camera; scale: number; onMove: (c: World) => void; children: React.ReactNode }) {
  'use no memo'; // the gesture reads the newest values through a ref
  const now = useRef({ cam, scale, onMove, start: cam.centre });
  Object.assign(now.current, { cam, scale, onMove });
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { now.current.start = now.current.cam.centre; },
    onPanResponderMove: (_, g) => {
      const { start, scale: s } = now.current;
      now.current.onMove({ x: start.x - g.dx / s, y: Math.min(1, Math.max(0, start.y - g.dy / s)) });
    }
  }));
  return <View {...pan.panHandlers} style={{ position: 'absolute', inset: 0 }}>{children}</View>;
}
