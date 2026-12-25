import { useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { cobalt, hardShadow, useTheme } from '@/theme';

/** Drag along a list of values. Screen readers step through it. */
export function Slider({ label, values, value, format, onChange }: { label: string; values: number[]; value: number; format: (v: number) => string; onChange: (v: number) => void }) {
  'use no memo'; // the gesture reads the newest values through a ref
  const t = useTheme();
  const [width, setWidth] = useState(0);
  const at = values.reduce((best, v, i) => (Math.abs(v - value) < Math.abs(values[best] - value) ? i : best), 0);
  const last = values.length - 1, KNOB = 30, room = Math.max(1, width - KNOB);
  const pick = (i: number) => { const v = values[Math.max(0, Math.min(last, i))]; if (v !== value) onChange(v); };
  const now = useRef({ pick, room, start: 0, last });
  Object.assign(now.current, { pick, room, last });
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: e => { const s = now.current; s.start = e.nativeEvent.locationX - KNOB / 2; s.pick(Math.round(s.start / s.room * s.last)); },
    onPanResponderMove: (_, g) => { const s = now.current; s.pick(Math.round((s.start + g.dx) / s.room * s.last)); }
  }));
  const left = at / last * room;
  return (
    <View {...pan.panHandlers} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min: values[0], max: values[last], now: value, text: format(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => pick(at + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
      onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ height: 48, justifyContent: 'center' }}>
      {/* The touch position is measured from the view under the finger, so the drawing must not take touches. */}
      <View style={{ pointerEvents: 'none' }}>
        <View style={{ height: 8, borderRadius: 4, borderWidth: 2, borderColor: t.edge, backgroundColor: t.card, overflow: 'hidden' }}>
          <View style={{ width: left + KNOB / 2, height: 8, backgroundColor: cobalt }} />
        </View>
        <View style={{ position: 'absolute', top: 4 - KNOB / 2, left, width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 2, borderColor: t.edge, backgroundColor: t.card, boxShadow: hardShadow(2, t.edge) }} />
      </View>
    </View>
  );
}
