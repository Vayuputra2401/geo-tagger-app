import { useLocalSearchParams } from 'expo-router';
import { AreaScreen } from '@/screens/area';

export default function AreaRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AreaScreen id={id} />;
}
