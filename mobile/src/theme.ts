import { useColorScheme } from 'react-native';

const light = { bg: '#f4f6f5', card: '#ffffff', text: '#0f1714', muted: '#5b6762', line: '#dfe5e2', accent: '#15803d', onAccent: '#ffffff', danger: '#b42318' };
const dark: typeof light = { bg: '#0b0d10', card: '#171b1f', text: '#f2f5f3', muted: '#a0aca6', line: '#2a3136', accent: '#4ade80', onAccent: '#06240f', danger: '#ff8a7a' };
export type Theme = typeof light;
export const useTheme = () => (useColorScheme() === 'dark' ? dark : light);
