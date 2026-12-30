// EcoPuan tab = its own stack (home -> Katkı Sağla / Ödüller / Puan Geçmişi),
// so the main bottom bar (Harita · Sıralama · EcoPuan · Profil) stays visible on every EARTHCARE screen.
import { Stack } from 'expo-router';

import { useAppearance } from '@/ui/mode';
import { colors } from '@/ui/theme';
import { themedLayout } from '@/ui/themed-screen';

export default function EcoPuanStack() {
  'use no memo'; // reads the colours again after an appearance change
  useAppearance();
  return <Stack screenLayout={themedLayout()} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.surface } }} />;
}
