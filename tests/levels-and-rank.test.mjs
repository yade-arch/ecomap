// Usage: npm run test:world   (also runs this file)
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('./') && !/\.\w+$/.test(specifier) && context.parentURL?.endsWith('.ts')) return next(`${specifier}.ts`, context);
    return next(specifier, context);
  },
});

const { createReportFlow } = await import('../src/lib/report-flow.ts');
const { LEVELS, levelFor } = await import('../src/earthcare/levels.ts');
const { compareRank, placeOf, sortByRank } = await import('../src/lib/leaderboard.ts');

test('badge ladder: the five levels and their thresholds', () => {
  assert.deepEqual(
    LEVELS.map((l) => [l.name, l.min]),
    [['Yeşil Filiz', 0], ['Çevre Gönüllüsü', 100], ['Doğa Dostu', 250], ['Deniz Koruyucusu', 500], ['Marmaris Kahramanı', 1000]],
  );
});

test('levelFor picks the highest level reached', () => {
  assert.equal(levelFor(0).current.name, 'Yeşil Filiz');
  assert.equal(levelFor(99).current.name, 'Yeşil Filiz');
  assert.equal(levelFor(100).current.name, 'Çevre Gönüllüsü');
  assert.equal(levelFor(249).current.name, 'Çevre Gönüllüsü');
  assert.equal(levelFor(250).current.name, 'Doğa Dostu');
  assert.equal(levelFor(500).current.name, 'Deniz Koruyucusu');
  assert.equal(levelFor(999).current.name, 'Deniz Koruyucusu');
  assert.equal(levelFor(1000).current.name, 'Marmaris Kahramanı');
  assert.equal(levelFor(50000).next, null);
});

test('levelFor: progress and what is missing', () => {
  const s = levelFor(175);
  assert.equal(s.next.name, 'Doğa Dostu');
  assert.equal(s.remaining, 75);
  assert.equal(s.progress, 0.5);
  assert.equal(levelFor(1000).remaining, 0);
  assert.equal(levelFor(1000).progress, 1);
});

test('levelFor survives bad input', () => {
  for (const bad of [null, undefined, NaN, -5, 'x']) assert.equal(levelFor(bad).index, 0);
});

const e = (id, points, contributions, created) => ({ id, total_points: points, reports_count: contributions, cleans_count: 0, created_at: created });

test('rank: points, then contributions, then older account, then id', () => {
  const list = sortByRank([
    e('d', 30, 1, '2026-12-03T00:00:00Z'),
    e('c', 50, 1, '2026-12-02T00:00:00Z'),
    e('b', 50, 3, '2026-12-05T00:00:00Z'),
    e('a', 50, 3, '2026-12-01T00:00:00Z'),
    e('z', 50, 3, '2026-12-01T00:00:00Z'),
  ]);
  assert.deepEqual(list.map((x) => x.id), ['a', 'z', 'b', 'c', 'd']);
});

test('rank: the card and the list use the same place, even on a tie', () => {
  const list = sortByRank([e('me', 20, 1, '2026-12-02T00:00:00Z'), e('other', 20, 1, '2026-12-01T00:00:00Z'), e('top', 50, 2, '2026-12-03T00:00:00Z')]);
  assert.equal(placeOf(list, 'me'), 3);
  assert.equal(placeOf(list, 'other'), 2);
  assert.equal(placeOf(list, 'nobody'), null);
  assert.equal(placeOf(list, null), null);
  assert.equal(list.findIndex((x) => x.id === 'me') + 1, placeOf(list, 'me'));
});

test('rank: compareRank is a consistent order', () => {
  const a = e('a', 10, 1, '2026-12-01T00:00:00Z');
  const b = e('b', 10, 1, '2026-12-01T00:00:00Z');
  assert.equal(compareRank(a, a), 0);
  assert.equal(Math.sign(compareRank(a, b)), -Math.sign(compareRank(b, a)));
});

// a stand-in for the server: something is already open at this spot, and the AI is unavailable
const server = ({ force, severity }) => (!force ? 'duplicate' : severity ? 'pending_review' : 'needs_severity');

test('report anyway: the consent survives the severity question (no loop)', () => {
  const flow = createReportFlow();
  const send = (severity) => server({ force: flow.allowDuplicateLocation, severity });
  assert.equal(send(null), 'duplicate');
  flow.allowDuplicate();
  assert.equal(send(null), 'needs_severity');
  assert.equal(send('low'), 'pending_review');
  flow.reset();
  assert.equal(send(null), 'duplicate', 'the next report is warned again');
});

test('report anyway: a second tap while sending is ignored', () => {
  const flow = createReportFlow();
  assert.equal(flow.begin(), true);
  assert.equal(flow.begin(), false);
  flow.reset();
  assert.equal(flow.begin(), false, 'cancelling does not open a second send');
  flow.end();
  assert.equal(flow.begin(), true);
});
