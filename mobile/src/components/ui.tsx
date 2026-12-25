import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Children, type ReactNode } from 'react';
import { Modal, Pressable, Switch, Text, TextInput, View, type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cobalt, fonts, hardShadow, useTheme } from '@/theme';

type IconName = Exclude<SymbolViewProps['name'], string>;
const ICONS = {
  flip: { ios: 'arrow.triangle.2.circlepath.camera', android: 'cameraswitch', web: 'cameraswitch' },
  flash: { ios: 'bolt.fill', android: 'flash_on', web: 'flash_on' },
  flashOff: { ios: 'bolt.slash.fill', android: 'flash_off', web: 'flash_off' },
  timer: { ios: 'timer', android: 'timer', web: 'timer' },
  locate: { ios: 'location.fill', android: 'my_location', web: 'my_location' },
  next: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }
} satisfies Record<string, IconName>;

export const Icon = ({ name, color, size = 24 }: { name: keyof typeof ICONS; color: string; size?: number }) => (
  <SymbolView name={ICONS[name]} tintColor={color} size={size} style={{ width: size, height: size }} />
);

/** Serif, for screen headings and for the names of places and areas. */
export function Heading({ size = 32, style, ...rest }: TextProps & { size?: number }) {
  const t = useTheme();
  return <Text accessibilityRole="header" {...rest} style={[{ fontFamily: fonts.display, fontSize: size, lineHeight: Math.round(size * 1.14), color: t.text }, style]} />;
}

export function Body({ muted, medium, size = 16, style, ...rest }: TextProps & { muted?: boolean; medium?: boolean; size?: number }) {
  const t = useTheme();
  return <Text {...rest} style={[{ fontFamily: medium ? fonts.medium : fonts.text, fontSize: size, lineHeight: Math.round(size * 1.45), fontVariant: ['tabular-nums'], color: muted ? t.muted : t.text }, style]} />;
}

/** Outlined box. Give it a shadow only when it can be pressed or floats over something. */
export function Box({ children, shadow = 0, style }: { children: ReactNode; shadow?: number; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <View style={{ borderRadius: 10, marginRight: shadow, marginBottom: shadow, borderWidth: 2, borderColor: t.edge, backgroundColor: t.card, ...(shadow ? { boxShadow: hardShadow(shadow, t.edge) } : null) }}>
      <View style={[{ borderRadius: 8, overflow: 'hidden' }, style]}>{children}</View>
    </View>
  );
}

/** Rows split by thin lines. */
export function Rows({ children }: { children: ReactNode }) {
  const t = useTheme();
  return Children.toArray(children).map((child, i) => <View key={i} style={i ? { borderTopWidth: 1, borderColor: t.line } : null}>{child}</View>);
}

export function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Body medium size={18} accessibilityRole="header">{title}</Body>
      <Box><Rows>{children}</Rows></Box>
      {note ? <Body muted size={14}>{note}</Body> : null}
    </View>
  );
}

const row = { minHeight: 56, paddingHorizontal: 16, paddingVertical: 12 } as const;

export function SwitchRow({ label, note, value, onChange }: { label: string; note?: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme(), off = t.dark ? '#4a5264' : '#b4bbc7';
  return (
    <View style={[row, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
      <View style={{ flex: 1 }}>
        <Body>{label}</Body>
        {note ? <Body muted size={14}>{note}</Body> : null}
      </View>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: cobalt, false: off }} thumbColor="#fcfdff" ios_backgroundColor={off}
        {...(process.env.EXPO_OS === 'web' ? { activeThumbColor: '#fcfdff' } : null)} />
    </View>
  );
}

export function InputRow({ label, ...props }: { label: string } & TextInputProps) {
  const t = useTheme();
  return (
    <View style={[row, { gap: 2 }]}>
      <Body muted size={14}>{label}</Body>
      <TextInput accessibilityLabel={label} placeholderTextColor={t.muted} selectionColor={t.accent} {...props} style={{ fontFamily: fonts.text, color: t.text, fontSize: 17, minHeight: 34, paddingVertical: 4, paddingHorizontal: 0 }} />
    </View>
  );
}

/** Joined cells. The chosen one is filled with ink. */
export function Choice<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void;
}) {
  const t = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', borderWidth: 2, borderColor: t.edge, borderRadius: 8, overflow: 'hidden', backgroundColor: t.card }}>
      {options.map(([v, text], i) => {
        const on = v === value;
        return (
          <Pressable key={String(v)} accessibilityRole="radio" aria-checked={on} onPress={() => onChange(v)}
            style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderLeftWidth: i ? 2 : 0, borderColor: t.edge, backgroundColor: on ? t.edge : 'transparent' }}>
            <Text style={{ fontFamily: fonts.medium, fontSize: 15, textAlign: 'center', color: on ? t.bg : t.text }}>{text}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const ChoiceRow = <T extends string | number>(props: Parameters<typeof Choice<T>>[0]) => (
  <View style={[row, { gap: 8 }]}><Body>{props.label}</Body><Choice {...props} /></View>
);

/** Outlined button on a hard shadow. It sinks onto the shadow while pressed. */
export function Button({ label, onPress, kind = 'plain', disabled }: { label: string; onPress: () => void; kind?: 'main' | 'plain' | 'danger'; disabled?: boolean }) {
  const t = useTheme(), main = kind === 'main';
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 50, paddingHorizontal: 18, marginRight: 4, marginBottom: 4, alignItems: 'center', justifyContent: 'center',
        borderRadius: 8, borderWidth: 2, borderColor: t.edge, backgroundColor: main ? cobalt : t.card, opacity: disabled ? 0.4 : 1,
        boxShadow: hardShadow(pressed || disabled ? 0 : 4, t.edge), transform: [{ translateX: pressed ? 4 : 0 }, { translateY: pressed ? 4 : 0 }]
      })}>
      <Text style={{ fontFamily: fonts.medium, fontSize: 16, color: main ? '#fcfdff' : kind === 'danger' ? t.danger : t.text }}>{label}</Text>
    </Pressable>
  );
}

/** A row that does something when pressed. */
export function PressRow({ label, note, onPress }: { label: string; note?: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [row, { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? t.line : 'transparent' }]}>
      <View style={{ flex: 1 }}>
        <Body medium>{label}</Body>
        {note ? <Body muted size={14}>{note}</Body> : null}
      </View>
      <Icon name="next" color={t.muted} size={20} />
    </Pressable>
  );
}

/** A screen with nothing in it yet: what is missing, and what to do. */
export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 12 }}>
      <Heading size={40}>{title}</Heading>
      <Body muted size={17}>{text}</Body>
      {children ? <View style={{ paddingTop: 8 }}>{children}</View> : null}
    </View>
  );
}

/** Choices that slide up from the bottom. */
export function Sheet({ title, open, onClose, children }: { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const t = useTheme(), insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1 }} />
      <View accessibilityViewIsModal style={{ backgroundColor: t.bg, borderTopWidth: 2, borderLeftWidth: 2, borderRightWidth: 2, borderColor: t.edge, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 18, paddingBottom: insets.bottom + 18, gap: 14 }}>
        <Heading size={28}>{title}</Heading>
        {children}
        <Button label="Cancel" onPress={onClose} />
      </View>
    </Modal>
  );
}
