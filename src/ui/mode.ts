// Light / dark appearance, switched while the app keeps running (no reload).
// Colours and StyleSheets are built with themed(): on a switch each one is rebuilt in place, then the
// open screens are drawn again (ThemedScreen). Navigation, sign-in and providers stay as they are.
import 'expo-sqlite/localStorage/install';
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';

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

const darkFor = (mode: AppearanceMode) => mode === 'dark' || (mode === 'system' && Appearance.getColorScheme() === 'dark');
const paperFor = (dark: boolean) => (dark ? '#16231E' : '#FFFFFF');

let current = readMode();
// Live values: read them while drawing or inside themed(), never copy them into a module constant.
export let isDark = darkFor(current);
/** Card / sheet surface (white in light mode). */
export let paper = paperFor(isDark);
/** Translucent card surface. */
export const glassBg = (alpha: number) => (isDark ? `rgba(22, 35, 30, ${alpha})` : `rgba(255, 255, 255, ${alpha})`);

// In creation order, so a token is always rebuilt before the styles that use it.
const rebuilds: (() => void)[] = [];

/** An object that depends on the appearance. It keeps its identity; its contents follow the mode. */
export function themed<T extends object>(build: () => T): T {
  const value = { ...build() };
  rebuilds.push(() => Object.assign(value, build()));
  return value;
}

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Applies the choice at once and remembers it for the next start. */
export function setAppearanceMode(mode: AppearanceMode): void {
  if (mode === current) return;
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // not saved: it still applies until the app is closed
  }
  current = mode;
  isDark = darkFor(mode);
  paper = paperFor(isDark);
  rebuilds.forEach((rebuild) => rebuild());
  listeners.forEach((listener) => listener());
}

export function useAppearance(): AppearanceMode {
  return useSyncExternalStore(subscribe, () => current, () => current);
}
