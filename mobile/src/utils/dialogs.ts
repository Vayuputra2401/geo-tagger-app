import { Alert } from 'react-native';

const web = process.env.EXPO_OS === 'web'; // Alert does nothing in the browser preview

export const say = (title: string, message: string) => (web ? window.alert(`${title}\n${message}`) : Alert.alert(title, message));

export function confirmDelete(title: string, message: string, onYes: () => void) {
  if (web) { if (window.confirm(`${title}\n${message}`)) onYes(); return; }
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: onYes }]);
}
