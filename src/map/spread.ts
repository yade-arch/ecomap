// Reports at (almost) the same spot hide each other on the map. The pins are never moved:
// each is drawn at its saved coordinates, and tapping one lists everything at that spot.
import { distanceMeters } from '@/lib/geo';

/** Pins closer than this count as "the same spot". */
export const SAME_SPOT_M = 12;

export function sameSpot<T extends { latitude: number; longitude: number }>(items: T[], at: T): T[] {
  return items.filter((item) => distanceMeters(item, at) <= SAME_SPOT_M);
}
