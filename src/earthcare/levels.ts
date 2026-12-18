// EARTHCARE · the one badge ladder. Profile, Başarılarım and the EcoPuan home all read it from here.
// A level is reached with the EcoPuan a person has EARNED in total (spending EcoPuan on a thank-you
// code never lowers it). A badge and its level are only a mark of effort: they buy nothing.
import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

export type LevelIcon = ComponentProps<typeof MaterialCommunityIcons>['name'];

export interface EcLevel {
  key: string;
  name: string;
  /** EcoPuan needed to reach it */
  min: number;
  icon: LevelIcon;
  tint: string;
}

export const LEVELS: readonly EcLevel[] = [
  { key: 'sprout', name: 'Yeşil Filiz', min: 0, icon: 'sprout', tint: '#16A34A' },
  { key: 'volunteer', name: 'Çevre Gönüllüsü', min: 100, icon: 'hand-heart', tint: '#1E88B8' },
  { key: 'friend', name: 'Doğa Dostu', min: 250, icon: 'leaf', tint: '#0F766E' },
  { key: 'guardian', name: 'Deniz Koruyucusu', min: 500, icon: 'waves', tint: '#2563EB' },
  { key: 'hero', name: 'Marmaris Kahramanı', min: 1000, icon: 'trophy-award', tint: '#E39A00' },
];

export interface LevelState {
  /** index into LEVELS of the highest level reached */
  index: number;
  current: EcLevel;
  next: EcLevel | null;
  /** 0..1 progress towards the next level (1 at the top) */
  progress: number;
  /** EcoPuan still missing for the next level (0 at the top) */
  remaining: number;
}

/** The level for an amount of earned EcoPuan. Bad input counts as 0. */
export function levelFor(earned: number | null | undefined): LevelState {
  const points = Math.max(0, Math.floor(Number(earned) || 0));
  let index = 0;
  while (index + 1 < LEVELS.length && points >= LEVELS[index + 1].min) index += 1;
  const current = LEVELS[index];
  const next = LEVELS[index + 1] ?? null;
  if (!next) return { index, current, next: null, progress: 1, remaining: 0 };
  return { index, current, next, progress: (points - current.min) / (next.min - current.min), remaining: next.min - points };
}
