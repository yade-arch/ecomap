// Light / dark appearance. The choice is read once, synchronously, before any colour token is
// built, so every StyleSheet in the app picks the right palette. Changing it therefore reloads the
// app's JavaScript (web page reload, in-app reload on the phone) so every screen is rebuilt at once.
import { reloadAppAsync } from 'expo';
import 'expo-sqlite/localStorage/install';
import { Appearance, Platform } from 'react-native';

export type AppearanceMode = 'system' | 'light' | 'dark';
const KEY = 'ecomap.appearance';
// set just before the reload, so the app comes back to the profile screen instead of the map
const RETURN_KEY = 'ecomap.appearance.return';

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

function takeReturnFlag(): boolean {
  try {
    const flag = localStorage.getItem(RETURN_KEY) === '1';
    localStorage.removeItem(RETURN_KEY);
    return flag;
  } catch {
    return false;
  }
}

/** True once, on the first screen after a theme change reloaded the app. */
export let returnToProfile = takeReturnFlag();
export function clearReturnToProfile() {
  returnToProfile = false;
}

/** Saves the choice and reloads the app so it applies everywhere; rejects if the reload failed. */
export async function setAppearanceMode(mode: AppearanceMode): Promise<void> {
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // ignore
  }
  if (Platform.OS === 'web') {
    // the address stays the same, so the current screen comes back by itself
    window.location.reload();
    return;
  }
  try {
    localStorage.setItem(RETURN_KEY, '1');
  } catch {
    // ignore
  }
  await reloadAppAsync('appearance changed');
}

/** Card / sheet surface (white in light mode). */
export const paper = isDark ? '#16231E' : '#FFFFFF';
/** Translucent card surface. */
export const glassBg = (alpha: number) => (isDark ? `rgba(22, 35, 30, ${alpha})` : `rgba(255, 255, 255, ${alpha})`);
