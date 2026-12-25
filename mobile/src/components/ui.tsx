import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ReactNode } from 'react';
import { Pressable, Switch, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '@/theme';

type IconName = Exclude<SymbolViewProps['name'], string>;
const ICONS = {
  flip: { ios: 'arrow.triangle.2.circlepath.camera', android: 'cameraswitch', web: 'cameraswitch' },
  flash: { ios: 'bolt.fill', android: 'flash_on', web: 'flash_on' },
  flashOff: { ios: 'bolt.slash.fill', android: 'flash_off', web: 'flash_off' },
  timer: { ios: 'timer', android: 'timer', web: 'timer' },
  shield: { ios: 'checkmark.shield.fill', android: 'verified_user', web: 'verified_user' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }
} satisfies Record<string, IconName>;

export const Icon = ({ name, color, size = 24 }: { name: keyof typeof ICONS; color: string; size?: number }) => (
  <SymbolView name={ICONS[name]} tintColor={color} size={size} style={{ width: size, height: size }} />
);

export function Section({ title, footer, children }: { title?: string; footer?: string; children: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {title ? <Text accessibilityRole="header" style={{ color: t.muted, fontSize: 14, fontWeight: '600', paddingHorizontal: 4 }}>{title}</Text> : null}
      <View style={{ backgroundColor: t.card, borderRadius: 14, borderCurve: 'continuous', overflow: 'hidden' }}>{children}</View>
      {footer ? <Text style={{ color: t.muted, fontSize: 13, lineHeight: 18, paddingHorizontal: 4 }}>{footer}</Text> : null}
    </View>
  );
}

const row = { minHeight: 52, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 } as const;

export function SwitchRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const t = useTheme();
  return (
    <View style={row}>
      <Text style={{ color: t.text, fontSize: 16, flex: 1 }}>{label}</Text>
      <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: '#22c55e' }} />
    </View>
  );
}

export function InputRow({ label, ...props }: { label: string } & TextInputProps) {
  const t = useTheme();
  return (
    <View style={[row, { flexDirection: 'column', alignItems: 'stretch', gap: 2 }]}>
      <Text style={{ color: t.muted, fontSize: 13 }}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={t.muted} {...props} style={{ color: t.text, fontSize: 16, paddingVertical: 4 }} />
    </View>
  );
}

export function ChoiceRow<T extends string | number>({ label, value, options, onChange }: {
  label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void;
}) {
  const t = useTheme();
  return (
    <View style={[row, { flexDirection: 'column', alignItems: 'stretch' }]}>
      <Text style={{ color: t.text, fontSize: 16 }}>{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map(([v, text]) => (
          <Pressable
            key={String(v)} accessibilityRole="radio" aria-checked={v === value} onPress={() => onChange(v)}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: v === value ? t.accent : t.line, backgroundColor: v === value ? t.accent : 'transparent' }}>
            <Text style={{ color: v === value ? t.onAccent : t.text, fontSize: 15 }}>{text}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Button({ label, onPress, kind = 'plain', disabled }: { label: string; onPress: () => void; kind?: 'main' | 'plain' | 'danger'; disabled?: boolean }) {
  const t = useTheme();
  const color = kind === 'main' ? t.onAccent : kind === 'danger' ? t.danger : t.accent;
  return (
    <Pressable
      accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 50, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderCurve: 'continuous',
        backgroundColor: kind === 'main' ? t.accent : t.card, opacity: disabled ? 0.45 : pressed ? 0.7 : 1
      })}>
      <Text style={{ color, fontSize: 16, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 }}>
      <Text style={{ color: t.text, fontSize: 20, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
      <Text style={{ color: t.muted, fontSize: 16, lineHeight: 23, textAlign: 'center', maxWidth: 340 }}>{text}</Text>
      {children}
    </View>
  );
}
