import { useColorScheme } from 'react-native';

// The shapes come from the owner's GitHub profile and portfolio: 2 px outlines, hard offset shadows,
// Instrument Serif for names and Geist for everything else. The colours come from wayfinding signs:
// cobalt is an area or an action, amber is you, and nothing else is coloured.
export const ink = '#0c0f17', paper = '#eff2f6', cobalt = '#2453dc', amber = '#f6b72c';

const light = {
  dark: false, bg: '#eff2f6', card: '#fcfdff', line: '#ccd2db', edge: '#10141d',
  text: '#10141d', muted: '#555c69', accent: '#2453dc', danger: '#b3261e', ok: '#1f7a4d'
};
const dark: typeof light = {
  dark: true, bg: '#0c0f17', card: '#171b25', line: '#333a48', edge: '#e6eaf1',
  text: '#eff2f6', muted: '#a2aab8', accent: '#8ea9ff', danger: '#ff9187', ok: '#6fcf9b'
};
export type Theme = typeof light;
export const useTheme = () => (useColorScheme() === 'dark' ? dark : light);

/** Each weight is its own font file, so never combine these with fontWeight. */
export const fonts = { display: 'InstrumentSerif', text: 'Geist', medium: 'GeistMedium' };

export const hardShadow = (size: number, color: string) => `${size}px ${size}px 0px ${color}`;

/** iOS draws its tab bar over the screen. Leave this much room above the safe area. */
export const TAB_BAR = process.env.EXPO_OS === 'ios' ? 52 : 0;
