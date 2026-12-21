// Phone push: the texts match the in-app list, and the Expo answers are counted correctly.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

import { buildTexts, LANGUAGES, OUT } from '../scripts/gen-push-texts.mjs';
import { checkReceipts, sendMessages } from '../supabase/functions/push-notify/expo.ts';
import { bodyText, buildMessage } from '../supabase/functions/push-notify/render.ts';
import { notificationText } from '../src/earthcare/notification-text.ts';

const samples = [
  ['new_report', { reporter: 'Ayşe', place: 'Marmaris', kind: 'garbage' }],
  ['new_report', { kind: 'nonsense' }],
  ['report_status', { code: 'EC-1', muni_status: 'resolved' }],
  ['report_supported', {}],
  ['report_assigned', { code: 'EC-2' }],
  ['report_cleaned', {}],
  ['cleanup_joined', { user_id: 'x' }],
  ['cleanup_submitted', {}],
  ['reward_redeemed', { code: 'ABC' }],
  ['system', { kind: 'world_reward', level: 3, points: 40 }],
  ['mystery_drop', { label: '2x', title: 'Sahil' }],
  ['points_adjusted', { delta: 5, reason: 'r' }],
  ['something_new', {}],
];

test('the generated push texts are up to date', async () => {
  assert.equal(fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n'), await buildTexts());
});

test('a push says the same as the in-app list, in every language', async () => {
  for (const language of LANGUAGES) {
    const dictionary = (await import(`../src/i18n/locales/${language}.ts`))[language];
    const t = (key, params = {}) => (dictionary[key] ?? key).replace(/\{(\w+)\}/g, (all, name) => params[name] ?? all);
    for (const [type, data] of samples) assert.equal(bodyText({ type, data }, language), notificationText({ type, data }, t), `${language} ${type}`);
  }
});

test('the message has a title, a body, high priority and the deep link data', () => {
  const m = buildMessage({ id: 'n1', user_id: 'u', type: 'new_report', report_id: 'r1', data: { reporter: 'A' } }, 'tok', 'tr');
  assert.ok(m.title && m.body);
  assert.deepEqual([m.priority, m.sound, m.channelId], ['high', 'default', 'alerts']);
  assert.deepEqual(m.data, { url: '/report/r1', notificationId: 'n1', reportId: 'r1', type: 'new_report' });
});

const answer = (status, data) => async () => new Response(JSON.stringify({ data }), { status });

test('send counts successes, failures and codes, and marks dead tokens', async () => {
  const out = await sendMessages([{ to: 'a' }, { to: 'b' }, { to: 'c' }], {
    fetch: answer(200, [
      { status: 'ok', id: 't1' },
      { status: 'error', details: { error: 'DeviceNotRegistered' } },
      { status: 'error', details: { error: 'InvalidCredentials' } },
    ]),
  });
  assert.deepEqual([out.success, out.failed, out.dead], [1, 2, ['b']]);
  assert.deepEqual(out.errors, { DeviceNotRegistered: 1, InvalidCredentials: 1 });
  assert.deepEqual(out.tickets, [{ ticket_id: 't1', token: 'a' }]);
});

test('a server error is retried once and then counted, not thrown', async () => {
  let calls = 0;
  const out = await sendMessages([{ to: 'a' }], { retryMs: 0, fetch: async () => (calls++, new Response('no', { status: 503 })) });
  assert.deepEqual([calls, out.failed, out.errors], [2, 1, { HTTP_503: 1 }]);
});

test('receipts remove tokens Google or Apple rejected, and keep the ones not ready', async () => {
  const out = await checkReceipts(
    [{ ticket_id: 't1', token: 'a' }, { ticket_id: 't2', token: 'b' }],
    { fetch: answer(200, { t1: { status: 'error', details: { error: 'DeviceNotRegistered' } } }) },
  );
  assert.deepEqual([out.dead, out.checked], [['a'], ['t1']]);
});
