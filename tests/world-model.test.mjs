// Usage: npm run test:world   (Node's built-in test runner; imports the TypeScript model directly)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

// the app imports './items' without an extension
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('./') && !/\.\w+$/.test(specifier) && context.parentURL?.endsWith('.ts')) return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});

const { contributionsForLevel, START_SHARE, isletCount,playerLevel, stageIndex, STAGES, worldFromTotal, worldGrowth } = await import('../src/earthcare/world/model.ts');
const { CATALOG, ownedCount, shopErrorText } = await import('../src/earthcare/world/items.ts');
const { clampToGrass, depthScale, freeSpot, GRASS, onGrass, readPlaced, spareCount, visiblePlaced } = await import('../src/earthcare/world/garden.ts');

test('levels: neither instant nor endless (2 contributions at first, 6 later)', () => {
  assert.deepEqual(playerLevel(0), { level: 1, xp: 0, into: 0, span: 200, progress: 0, toNext: 200, remaining: 2 });
  assert.equal(playerLevel(-3).level, 1);
  for (const [total, level] of [[1, 1], [2, 2], [4, 3], [8, 4], [9, 5], [26, 10], [48, 14], [49, 15], [54, 15], [55, 16]]) {
    assert.equal(playerLevel(total).level, level, `${total} contributions -> Lv ${level}`);
  }
  for (let lv = 2; lv < 40; lv++) {
    const step = contributionsForLevel(lv + 1) - contributionsForLevel(lv);
    assert.ok(step >= 2 && step <= 6, `Lv ${lv}: ${step} contributions to the next`);
  }
  assert.equal(playerLevel(3).progress, 0.5);
  assert.equal(playerLevel(3).remaining, 1);
  // objects bought give XP too: 1 contribution + 3 trees (90 XP) = 190 XP, one more tree is level 2
  assert.deepEqual([playerLevel(1, 90).level, playerLevel(1, 120).level, playerLevel(1, 120).into], [1, 2, 20]);
  assert.equal(playerLevel(0, 4900).level, playerLevel(49).level);
});

test('the island grows with the level', () => {
  assert.equal(worldGrowth(1), 1);
  assert.ok(worldGrowth(2) > 1.15, 'the first new level is plain to see');
  for (let lv = 1; lv < 17; lv++) assert.ok(worldGrowth(lv + 1) > worldGrowth(lv), `bigger at level ${lv + 1}`);
  assert.equal(worldGrowth(40), worldGrowth(17), 'stops growing');
  assert.ok(START_SHARE * worldGrowth(40) <= 1.15, 'the biggest island stays in sight');
  assert.deepEqual([1, 3, 5, 10, 30].map(isletCount), [0, 1, 2, 3, 3]);
  assert.deepEqual([1, 4, 5, 10, 15, 22].map(stageIndex), [0, 0, 1, 2, 3, 3]);
  assert.deepEqual(STAGES.map((s) => s.level), [1, 5, 10, 15]);
});

test('a new world is empty', () => {
  assert.deepEqual(worldFromTotal(0), { approved_contributions: 0, item_xp: 0, world_coins: 0, items: {}, level_reward_points: 0 });
  assert.equal(worldFromTotal(-4).approved_contributions, 0, 'never negative');
});

test('shop catalogue in the app matches the database migration exactly', () => {
  const sql = fs.readFileSync(new URL('../supabase/migrations/20261204110000_world_garden_shop.sql', import.meta.url), 'utf8');
  const rows = [...sql.matchAll(/\('(\w+)', '(coast|decor)', '([^']+)', '([^']+)', (\d+), (\d+), \d+\)/g)].map((m) => ({
    id: m[1], category: m[2], name: m[3], description: m[4], price: Number(m[5]), max: Number(m[6]),
  }));
  assert.equal(rows.length, CATALOG.length, 'same number of items');
  for (const row of rows) {
    const item = CATALOG.find((c) => c.id === row.id);
    assert.ok(item, `${row.id} exists in the app`);
    assert.deepEqual({ category: item.category, name: item.name, description: item.description, price: item.price, max: item.max }, { category: row.category, name: row.name, description: row.description, price: row.price, max: row.max }, row.id);
  }
  const active = sql.match(/where id not in \(([^)]+)\)/)[1].match(/\w+/g).sort();
  assert.deepEqual(active, CATALOG.map((c) => c.id).sort(), 'everything else is switched off');
});

test('objects are cheap: a tree costs 5 World Coins', () => {
  assert.equal(CATALOG.find((c) => c.id === 'pine_grove').price, 5);
  // the XP an object gives: the same rule as the database migration (30, or 40 from 20 coins on)
  assert.ok(CATALOG.every((c) => c.xp === (c.price >= 20 ? 40 : 30)), 'object XP');
  assert.ok(CATALOG.every((c) => c.price <= 40));
  assert.equal(ownedCount({ garden_pond: 99 }, 'garden_pond'), 10, 'never more than the limit');
  assert.equal(ownedCount({}, 'pine_grove'), 0);
  assert.match(shopErrorText('insufficient_world_coins'), /World Coins/);
});

test('objects can be placed anywhere on the lawn, and nowhere else', () => {
  assert.ok(onGrass({ u: 0.5, v: 0.35 }));
  assert.ok(onGrass({ u: 0.15, v: 0.34 }) && onGrass({ u: 0.85, v: 0.34 }), 'both sides');
  assert.ok(!onGrass({ u: 0.5, v: 0.02 }) && !onGrass({ u: 0.5, v: 0.8 }), 'not in the sky, not on the rock');
  const pulled = clampToGrass({ u: 0.5, v: 0.9 });
  assert.ok(pulled.v < 0.6 && Math.abs(pulled.u - 0.5) < 0.15);
  assert.deepEqual(clampToGrass({ u: 0.4, v: 0.3 }), { u: 0.4, v: 0.3 });
  assert.ok(GRASS.every((p) => p.u > 0 && p.u < 1 && p.v > 0 && p.v < 1));
  assert.ok(depthScale(0.55) > depthScale(0.12), 'closer is bigger');
});

test('the next free spot is on the lawn and away from its neighbours', () => {
  const placed = [];
  for (let i = 0; i < 12; i++) {
    const spot = freeSpot(placed);
    assert.ok(onGrass(spot), `spot ${i}`);
    for (const p of placed) assert.ok(Math.hypot(p.u - spot.u, p.v - spot.v) > 0.04, `spot ${i} is not on top of another`);
    placed.push(spot);
  }
});

test('stored placements are cleaned up and limited to what is owned', () => {
  const placed = readPlaced([
    { key: 'a', id: 'pine_grove', u: 0.4, v: 0.3 },
    { key: 'a', id: 'pine_grove', u: 0.6, v: 0.3 },
    { key: 'b', id: 'fish_school', u: 0.5, v: 0.3 },
    { key: 'c', id: 'toString', u: 0.5, v: 0.3 },
    { key: 'd', id: 'garden_bench', u: 5, v: 5 },
    null,
  ]);
  assert.deepEqual(placed.map((p) => p.id), ['pine_grove', 'pine_grove', 'garden_bench']);
  assert.equal(new Set(placed.map((p) => p.key)).size, 3, 'unique keys');
  assert.ok(placed[2].u < 1 && placed[2].v < 1, 'pulled back onto the island');
  assert.equal(visiblePlaced(placed, { pine_grove: 1 }).length, 1);
  assert.equal(spareCount(placed.slice(0, 1), { pine_grove: 3 }, 'pine_grove'), 2);
  assert.deepEqual(readPlaced('nonsense'), []);
});
