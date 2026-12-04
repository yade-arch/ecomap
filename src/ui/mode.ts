// Light / dark appearance. The choice is read once, synchronously, before any colour token is
// built, so every StyleSheet in the app picks the right palette. Changing it reloads the app
// (web) or applies on the next start (phone).
import 'expo-sqlite/localStorage/install';
import { Appearance, Platform } from 'react-native';

export type AppearanceMode = 'system' | 'light' | 'dark';
const KEY = 'ecomap.appearance';

function readMode(): AppearanceMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
  } catch {
    // storage unavailable
  }
  return 'light';
}

export const appearanceMode: AppearanceMode = readMode();
export const isDark = appearanceMode === 'dark' || (appearanceMode === 'system' && Appearance.getColorScheme() === 'dark');

/** Saves the choice; returns true when it took effect now (web reload), false when it needs a restart. */
export function setAppearanceMode(mode: AppearanceMode): boolean {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // ignore
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.location.reload();
    return true;
  }
  return false;
}

/** Card / sheet surface (white in light mode). */
export const paper = isDark ? '#16231E' : '#FFFFFF';
/** Translucent card surface. */
export const glassBg = (alpha: number) => (isDark ? `rgba(22, 35, 30, ${alpha})` : `rgba(255, 255, 255, ${alpha})`);
