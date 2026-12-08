// "My World" — pure rules shared by the screen, the data hook and the tests (no React).
// XP: 100 for every approved contribution plus the XP of every object bought. The database
// mirrors this table (private.world_player_level) and pays real EcoPuan once for every new level.

import type { OwnedItems } from './items';

export interface WorldState {
  approved_contributions: number;
  /** XP from objects bought in the shop */
  item_xp: number;
  /** My World's own currency (never EcoPuan) */
  world_coins: number;
  /** objects bought with World Coins: id -> quantity */
  items: OwnedItems;
  /** EcoPuan a new level pays; 0 while the server does not offer it */
  level_reward_points: number;
}

export const XP_PER_CONTRIBUTION = 100;

/** Approved contributions needed for levels 1..15: two per level at first, slowly more later. */
const LEVEL_AT = [0, 2, 4, 6, 9, 12, 15, 18, 22, 26, 30, 34, 39, 44, 49];
/** every level after the table */
const STEP_AFTER = 6;

export function contributionsForLevel(level: number): number {
  const top = LEVEL_AT.length;
  return level <= top ? LEVEL_AT[Math.max(1, level) - 1] : LEVEL_AT[top - 1] + (level - top) * STEP_AFTER;
}

export const xpForLevel = (level: number): number => contributionsForLevel(level) * XP_PER_CONTRIBUTION;

export interface PlayerLevel {
  level: number;
  xp: number;
  /** XP gained inside the current level, and what the level needs in total */
  into: number;
  span: number;
  progress: number;
  /** XP still missing for the next level */
  toNext: number;
  /** approved contributions that would reach the next level on their own */
  remaining: number;
}

export function playerLevel(contributions: number, itemXp = 0): PlayerLevel {
  const xp = Math.max(0, Math.floor(contributions) || 0) * XP_PER_CONTRIBUTION + Math.max(0, Math.floor(itemXp) || 0);
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level += 1;
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return {
    level,
    xp,
    into: xp - from,
    span: to - from,
    progress: (xp - from) / (to - from),
    toNext: to - xp,
    remaining: Math.ceil((to - xp) / XP_PER_CONTRIBUTION),
  };
}

// --- how the island grows -----------------------------------------------------------------

export const STAGES = [
  { level: 1, key: 's1', name: 'Green Start', text: 'A small, quiet island. Make it yours.' },
  { level: 5, key: 's5', name: 'Eco Island', text: 'More land to build on, and neighbours in the sky.' },
  { level: 10, key: 's10', name: 'Nature Valley', text: 'A wide valley with room for a whole forest.' },
  { level: 15, key: 's15', name: 'Green Planet', text: 'Your world has become a planet of its own.' },
] as const;

export function stageIndex(level: number): number {
  let i = 0;
  while (i + 1 < STAGES.length && level >= STAGES[i + 1].level) i += 1;
  return i;
}

/** 0 at level 1, 1 from level 17 on; the first levels make the biggest steps. */
const grown = (level: number): number => Math.sqrt(Math.min(16, Math.max(0, level - 1)) / 16);

/** Size of the island compared with level 1; it stops growing at level 17. */
export function worldGrowth(level: number): number {
  return 1 + 0.9 * grown(level);
}

/** Width of a level-1 island as a share of the screen. Objects are sized from it, so they never change. */
export const START_SHARE = 0.58;

/** Small floating rocks that appear around the island. */
export function isletCount(level: number): number {
  return level >= 10 ? 3 : level >= 5 ? 2 : level >= 3 ? 1 : 0;
}

export const hasOrbit = (level: number): boolean => level >= 15;

export function worldFromTotal(total: number, extra: Partial<WorldState> = {}): WorldState {
  return { approved_contributions: Math.max(0, total), item_xp: 0, world_coins: 0, items: {}, level_reward_points: 0, ...extra };
}
