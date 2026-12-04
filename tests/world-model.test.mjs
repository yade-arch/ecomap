// Usage: npm run test:world   (Node's built-in test runner; imports the TypeScript model directly)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  elementsFor,
  levelFor,
  levelTitle,
  lookFor,
  mix,
  nextLevelInfo,
  nextLevelText,
  stageName,
  thingInfo,
  worldFromTotal,
} from '../src/earthcare/world/model.ts';

test('level thresholds: 0-2 / 3-6 / 7-14 / 15+', () => {
  for (const [total, level] of [[0, 1], [2, 1], [3, 2], [6, 2], [7, 3], [14, 3], [15, 4], [120, 4]]) {
    assert.equal(levelFor(total), level, `${total} contributions -> level ${level}`);
  }
  assert.equal(levelTitle(2), 'Seviye 2 — İyileşen Dünya');
  assert.equal(levelTitle(3), 'Seviye 3 — Dengeli Dünya');
  assert.equal(levelTitle(4), 'Seviye 4 — Sağlıklı Ekosistem');
});

test('contributions left to the next level', () => {
  assert.deepEqual(nextLevelInfo(0), { next: 2, from: 0, to: 3, remaining: 3, progress: 0 });
  assert.equal(nextLevelInfo(5).remaining, 2);
  assert.equal(nextLevelInfo(14).remaining, 1);
  assert.equal(nextLevelInfo(15), null);
  assert.equal(nextLevelText(3), 'Seviye 3 için 4 onaylı katkı kaldı');
  assert.match(nextLevelText(20), /En üst seviyedesin/);
});

test('unlocked elements match the server list (cumulative)', () => {
  assert.deepEqual(elementsFor(1), ['sea', 'shore', 'pines', 'clouds']);
  assert.ok(elementsFor(2).includes('seagrass') && !elementsFor(2).includes('fish'));
  assert.ok(elementsFor(3).includes('fish') && elementsFor(3).includes('seagulls'));
  assert.ok(['sea_turtle', 'sailboat', 'sun_rays'].every((e) => elementsFor(4).includes(e)));
  assert.deepEqual(worldFromTotal(8).unlocked_elements, elementsFor(3));
  assert.equal(worldFromTotal(-4).approved_contributions, 0, 'never negative');
});

test('level 1: murky, littered, no sea life', () => {
  const l = lookFor(1);
  assert.equal(l.clarity, 0);
  assert.equal(l.litter, 1);
  assert.equal(l.seagrass, 0);
  assert.equal(l.fish, 0);
  assert.equal(l.turtle, false);
});

test('level 2: most litter gone, seagrass sprouting', () => {
  const l = lookFor(2);
  assert.ok(l.litter > 0 && l.litter < 0.5);
  assert.ok(l.clarity > lookFor(1).clarity);
  assert.ok(l.seagrass > 0);
  assert.equal(l.turtle, false);
});

test('level 3: no litter, fish and gulls, turquoise', () => {
  const l = lookFor(3);
  assert.equal(l.litter, 0);
  assert.ok(l.fish > lookFor(2).fish && l.gulls > 1);
  assert.ok(l.clarity >= 0.8);
  assert.equal(l.sailboat, false);
});

test('level 4: healthy ecosystem with turtle, sailboat and sun rays', () => {
  const l = lookFor(4);
  assert.equal(l.clarity, 1);
  assert.ok(l.turtle && l.sailboat && l.sunRays);
  assert.ok(l.pines > lookFor(3).pines && l.fish > lookFor(3).fish);
});

test('everything grows monotonically with the level', () => {
  for (const key of ['clarity', 'pines', 'greenery', 'seagrass', 'fish', 'sky']) {
    for (let lv = 1; lv < 4; lv++) assert.ok(lookFor(lv + 1)[key] >= lookFor(lv)[key], `${key} at level ${lv + 1}`);
  }
  for (let lv = 1; lv < 4; lv++) assert.ok(lookFor(lv + 1).litter <= lookFor(lv).litter);
});

test('tap cards have a title, a role and a level-aware status', () => {
  for (const t of ['fish', 'seagrass', 'pine', 'turtle', 'litter', 'sea', 'shore', 'rock', 'gull', 'lighthouse', 'sailboat', 'rowboat']) {
    const info = thingInfo(t, 2);
    assert.ok(info.title && info.role && info.status, t);
  }
  assert.notEqual(thingInfo('sea', 1).status, thingInfo('sea', 4).status);
});

test('colour mix', () => {
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(mix('#102030', '#102030', 0.3), '#102030');
});

test('shop catalogue in the app matches the database migration exactly', async () => {
  const { CATALOG, ownedCount, shopErrorText } = await import('../src/earthcare/world/items.ts');
  const fs = await import('node:fs');
  const sql = fs.readFileSync(new URL('../supabase/migrations/20261202090000_world_coins_shop.sql', import.meta.url), 'utf8');
  const rows = [...sql.matchAll(/\('(\w+)', '(sea|coast|decor)', '([^']+)', '([^']+)', (\d+), (\d+), \d+\)/g)].map((m) => ({
    id: m[1], category: m[2], name: m[3], description: m[4], price: Number(m[5]), max: Number(m[6]),
  }));
  assert.equal(rows.length, CATALOG.length, 'same number of items');
  for (const row of rows) {
    const item = CATALOG.find((c) => c.id === row.id);
    assert.ok(item, `${row.id} exists in the app`);
    assert.deepEqual({ category: item.category, name: item.name, description: item.description, price: item.price, max: item.max }, { category: row.category, name: row.name, description: row.description, price: row.price, max: row.max }, row.id);
  }
  assert.equal(ownedCount({ fish_school: 9 }, 'fish_school'), 3, 'never draws more than the limit');
  assert.equal(ownedCount({}, 'dolphins'), 0);
  assert.match(shopErrorText('insufficient_world_coins'), /World Coins/);
});

test('five visual stages: level 4 with 6+ items is the developed ecosystem', () => {
  assert.equal(stageName(1, 20), 'Kirli Dünya');
  assert.equal(stageName(4, 5), 'Sağlıklı Ekosistem');
  assert.equal(stageName(4, 6), 'Gelişmiş Ekosistem');
});
