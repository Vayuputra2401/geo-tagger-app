import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Children, type ReactNode } from 'react';
import { Pressable, Switch, Text, TextInput, View, type TextInputProps, type TextProps, type ViewStyle } from 'react-native';
import { ember, fonts, hardShadow, herb, ink, paper, useTheme } from '@/theme';

type IconName = Exclude<SymbolViewProps['name'], string>;
const ICONS = {
  flip: { ios: 'arrow.triangle.2.circlepath.camera', android: 'cameraswitch', web: 'cameraswitch' },
  flash: { ios: 'bolt.fill', android: 'flash_on', web: 'flash_on' },
  flashOff: { ios: 'bolt.slash.fill', android: 'flash_off', web: 'flash_off' },
  timer: { ios: 'timer', android: 'timer', web: 'timer' }
} satisfies Record<string, IconName>;

export const Icon = ({ name, color, size = 24 }: { name: keyof typeof ICONS; color: string; size?: number }) => (
  <SymbolView name={ICONS[name]} tintColor={color} size={size} style={{ width: size, height: size }} />
);

/** Serif heading. `accent` is added in ember italics. */
export function Heading({ children, accent, size = 30, style, ...rest }: TextProps & { accent?: string; size?: number }) {
  const t = useTheme();
  return (
    <Text accessibilityRole="header" {...rest} style={[{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.12, letterSpacing: -0.01 * size, color: t.text }, style]}>
      {children}{accent ? <Text style={{ fontFamily: fonts.displayItalic, color: t.emberText }}>{accent}</Text> : null}
    </Text>
  );
}

export function Body({ muted, size = 16, style, ...rest }: TextProps & { muted?: boolean; size?: number }) {
  const t = useTheme();
  return <Text {...rest} style={[{ fontFamily: fonts.text, fontSize: size, lineHeight: size * 1.5, color: muted ? t.muted : t.text }, style]} />;
}

/** Small spaced capitals in the mono font. */
export function Label({ style, ...rest }: TextProps) {
  const t = useTheme();
  return <Text {...rest} style={[{ fontFamily: fonts.monoMedium, fontSize: 12, lineHeight: 17, letterSpacing: 1.4, textTransform: 'uppercase', color: t.muted }, style]} />;
}

/** Outlined card with a hard offset shadow. */
export function Card({ children, pop, size = 6, style }: { children: ReactNode; pop?: boolean; size?: number; style?: ViewStyle }) {
  const t = useTheme();
  return (
    <View style={{ borderRadius: 10, marginRight: size, marginBottom: size, borderWidth: 2, borderColor: t.edge, backgroundColor: t.card, boxShadow: hardShadow(size, pop ? ember : t.edge) }}>
      <View style={[{ borderRadius: 8, overflow: 'hidden' }, style]}>{children}</View>
    </View>
  );
}

const DOTS = { good: herb, warn: '#c98a2b', bad: ember };
/** Rounded status label with a coloured dot. */
export function Pill({ children, dot, onInk }: { children: ReactNode; dot: keyof typeof DOTS; onInk?: boolean }) {
  const t = useTheme(), color = onInk ? paper : t.text;
  return (
    <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: onInk ? '#a0968b' : t.edge, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 5 }}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: DOTS[dot] }} />
      <Label style={{ color, fontSize: 11, letterSpacing: 1.2, flexShrink: 1 }}>{children}</Label>
    </View>
  );
}

/** A number or short value in serif over a small label. */
export function Metric({ value, label }: { value: string; label: string }) {
  const t = useTheme();
  return (
    <View accessible style={{ borderWidth: 1.5, borderColor: t.edge, borderRadius: 6, backgroundColor: t.inset, paddingHorizontal: 11, paddingVertical: 8, gap: 2 }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: t.text }}>{value}</Text>
      <Label style={{ fontSize: 11, letterSpacing: 1 }}>{label}</Label>
    </View>
  );
}

/** Rows in a card, split by dashed lines. */
export function Rows({ children }: { children: ReactNode }) {
  const t = useTheme();
  return Children.toArray(children).map((child, i) => (
    <View key={i}>
      {i ? <View style={{ marginHorizontal: 16, borderTopWidth: 1, borderStyle: 'dashed', borderColor: t.dark ? '#4a443d' : '#bfb2a0' }} /> : null}
      {child}
    </View>
  ));
}

export function Section({ no, title, footer, pop, children }: { no: string; title: string; footer?: string; pop?: boolean; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: 12 }}>
      <Label accessibilityRole="header"><Text style={{ color: t.emberText }}>{no}</Text>{'  '}{title}</Label>
      <Card pop={pop}><Rows>{children}</Rows></Card>
      {footer ? <Body muted size={14}>{footer}</Body> : null}
    </View>
  );
}

const row = { minHeight: 56, paddingHorizontal: 16, paddingVertical: 12 } as const;

export function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <View style={[row, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
      <Body style={{ flex: 1 }}>{label}</Body>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: ember, false: t.dark ? '#4a443d' : '#bfb2a0' }} thumbColor="#ffffff" ios_backgroundColor={t.dark ? '#4a443d' : '#bfb2a0'}
        {...(process.env.EXPO_OS === 'web' ? { activeThumbColor: '#ffffff' } : null)} />
    </View>
  );
}

export function InputRow({ label, ...props }: { label: string } & TextInputProps) {
  const t = useTheme();
  return (
    <View style={[row, { gap: 4 }]}>
      <Label>{label}</Label>
      <TextInput accessibilityLabel={label} placeholderTextColor={t.muted} selectionColor={ember} {...props} style={{ fontFamily: fonts.text, color: t.text, fontSize: 17, minHeight: 36, paddingVertical: 4 }} />
    </View>
  );
}

export function ChoiceRow<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void;
}) {
  const t = useTheme();
  return (
    <View style={[row, { gap: 10 }]}>
      <Body>{label}</Body>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map(([v, text]) => {
          const on = v === value;
          return (
            <Pressable key={String(v)} accessibilityRole="radio" aria-checked={on} onPress={() => onChange(v)}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 15, borderRadius: 22, borderWidth: 1.5, borderColor: on ? t.edge : t.dark ? '#5c554c' : '#a89a87', backgroundColor: on ? ember : 'transparent' }}>
              <Text style={{ fontFamily: fonts.medium, fontSize: 15, color: on ? ink : t.text }}>{text}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Outlined button on a hard shadow. It sinks onto the shadow while pressed. */
export function Button({ label, onPress, kind = 'plain', disabled }: { label: string; onPress: () => void; kind?: 'main' | 'plain' | 'danger'; disabled?: boolean }) {
  const t = useTheme(), main = kind === 'main';
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48, paddingHorizontal: 18, marginRight: 4, marginBottom: 4, alignItems: 'center', justifyContent: 'center',
        borderRadius: 6, borderWidth: 2, borderColor: t.edge, backgroundColor: main ? ember : t.card, opacity: disabled ? 0.4 : 1,
        boxShadow: hardShadow(pressed || disabled ? 0 : 4, t.edge), transform: [{ translateX: pressed ? 4 : 0 }, { translateY: pressed ? 4 : 0 }]
      })}>
      <Text style={{ fontFamily: fonts.medium, fontSize: 16, color: main ? ink : kind === 'danger' ? t.danger : t.text }}>{label}</Text>
    </Pressable>
  );
}

export function Empty({ kicker, title, accent, text, children }: { kicker: string; title: string; accent?: string; text: string; children?: ReactNode }) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
      <Card pop size={8} style={{ padding: 22, gap: 14 }}>
        <Label>{kicker}</Label>
        <Heading size={38} accent={accent}>{title}</Heading>
        <Body muted>{text}</Body>
        {children}
      </Card>
    </View>
  );
}

/** Screen title in the style of the portfolio's wordmark. */
export const wordmark = (title: string) => function Wordmark() {
  return <Heading size={28}>{title}<Text style={{ color: ember }}>.</Text></Heading>;
};
