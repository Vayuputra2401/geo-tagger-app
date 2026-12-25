import { useColorScheme } from 'react-native';

// The same design as Pathikreet's GitHub profile and portfolio:
// - Two surfaces, paper and ink, and one accent, ember. Text on ember is always ink.
// - Cards have a 2 px outline and a hard offset shadow. No blur, gradients or glass.
// - Instrument Serif for headings, Geist for text, Geist Mono in spaced capitals for labels.
export const ink = '#0d0c0b', paper = '#ede6da', ember = '#e8572a', herb = '#3f8a63';

const light = {
  dark: false, bg: '#f3eee6', card: '#fbf8f2', inset: '#ffffff', line: '#d8cdbd', edge: '#1a1714',
  text: '#1a1714', muted: '#6b6259', emberText: '#b13e17', danger: '#a3231a'
};
const dark: typeof light = {
  dark: true, bg: '#0d0c0b', card: '#161412', inset: '#0d0c0b', line: '#2c2824', edge: '#ede6da',
  text: '#ede6da', muted: '#a0968b', emberText: '#ff7a4d', danger: '#ff8a7a'
};
export type Theme = typeof light;
export const useTheme = () => (useColorScheme() === 'dark' ? dark : light);

/** Each weight is its own font file, so never combine these with fontWeight. */
export const fonts = {
  display: 'InstrumentSerif', displayItalic: 'InstrumentSerifItalic', text: 'Geist', medium: 'GeistMedium', mono: 'GeistMono', monoMedium: 'GeistMonoMedium'
};

export const hardShadow = (size: number, color: string) => `${size}px ${size}px 0px ${color}`;
