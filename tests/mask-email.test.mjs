// The profile screen shows the e-mail masked.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { maskEmail } from '../src/lib/mask-email.ts';

test('keeps the first 3 characters and the domain', () => {
  assert.equal(maskEmail('abcdefgh@gmail.com'), 'abc*****@gmail.com');
  assert.equal(maskEmail('abcd@gmail.com'), 'abc*****@gmail.com');
  assert.equal(maskEmail('abc@gmail.com'), 'ab*****@gmail.com');
  assert.equal(maskEmail('a@gmail.com'), '*****@gmail.com');
  assert.equal(maskEmail(undefined), '—');
});
